"""Rà phân quyền 24/12/2026, phần chỉ In Hà Phương — phần chung hai bản ở `test_phan_quyen_24_12.py`."""
from __future__ import annotations

import pytest

from app.config import settings
from app.db import SessionLocal
from app.models.customer import Customer
from app.models.giao_hang_hp import PhuongThucGiaoHp, XeGiaoHang
from app.models.order import SOURCE_THUONG_MAI, Order
from tests.test_phan_quyen_24_12 import _chi, _h, _nguoi

GH = "/api/giao-hang-hp"
O_CHON = (f"{GH}/nguoi-giao", f"{GH}/don-vi-van-chuyen", "/api/xe-giao-hang")


@pytest.fixture
def hp(monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "thuong_mai,giao_hang_hp")


def _hai_don(nguoi_id: int | None = None) -> tuple[int, int]:
    """(đơn thương mại, đơn sản xuất), mỗi đơn đã có một lần giao thuê vận chuyển."""
    with SessionLocal() as db:
        kh = Customer(code="KH-GH", name="Khách giao")
        db.add(kh)
        db.flush()
        ds = [Order(order_no="DH-GH1", customer_id=kh.id, source_type=SOURCE_THUONG_MAI),
              Order(order_no="DH-GH2", customer_id=kh.id)]
        db.add_all(ds)
        db.flush()
        for d in ds:
            db.add(PhuongThucGiaoHp(order_id=d.id, loai="dich_vu", tien_cuoc=50_000))
        db.commit()
        return ds[0].id, ds[1].id


# --- 7: cách giao ở đơn thương mại -----------------------------------------------------------------
def test_don_thuong_mai_chon_duoc_cach_giao(client, hp):
    with SessionLocal() as db:
        db.add(XeGiaoHang(ma="29C-1", ten="Xe tải"))
        db.commit()
    tm = _h(_nguoi("gh-tm", {"don_ban_thuong_mai": {"can_read": True, "can_update": True}}))
    assert [client.get(u, headers=tm).status_code for u in O_CHON] == [200] * 3
    r = client.post(f"{GH}/don-vi-van-chuyen", headers=tm, json={"ten": "Hãng thử"})
    assert r.status_code == 201, r.text
    assert client.delete(f"{GH}/don-vi-van-chuyen/{r.json()['id']}", headers=tm).status_code == 204

    # Chỉ Xem thì chọn được danh sách, không thêm được đơn vị; không có đơn nào thì đóng hết.
    xem = _chi("gh-tm-xem", "don_ban_thuong_mai")
    assert [client.get(u, headers=xem).status_code for u in O_CHON] == [200] * 3
    assert client.post(f"{GH}/don-vi-van-chuyen", headers=xem, json={"ten": "Hãng khác"}).status_code == 403
    ngoai = _chi("gh-ngoai", "khach_hang")
    assert [client.get(u, headers=ngoai).status_code for u in O_CHON] == [403] * 3

    # Đơn sản xuất: thêm đơn vị vận chuyển nằm ở hộp Xuất hàng, nên theo ô Xuất hàng chứ không theo ô Thao tác.
    ban = _h(_nguoi("gh-sx-ban", {"don_hang_ban": {"can_read": True, "can_update": True}}))
    assert [client.get(u, headers=ban).status_code for u in O_CHON] == [200] * 3
    assert client.post(f"{GH}/don-vi-van-chuyen", headers=ban, json={"ten": "Hãng ba"}).status_code == 403
    xuat = _h(_nguoi("gh-sx-xuat", {"don_hang_ban": {"can_read": True, "can_request": True}}))
    assert [client.get(u, headers=xuat).status_code for u in O_CHON] == [200] * 3
    assert client.post(f"{GH}/don-vi-van-chuyen", headers=xuat, json={"ten": "Hãng ba"}).status_code == 201


def test_xem_cach_giao_theo_loai_don(client, hp):
    d_tm, d_sx = _hai_don()
    tm, sx = _chi("cg-tm", "don_ban_thuong_mai"), _chi("cg-sx", "don_hang_ban")
    du = _chi("cg-du", "don_ban_thuong_mai", "don_hang_ban", "phieu_chi")

    def don(h):
        return [client.get(f"{GH}/don/{i}", headers=h).status_code for i in (d_tm, d_sx)]

    def cot(h):
        return client.get(f"{GH}/moi-nhat?order_ids={d_tm},{d_sx}", headers=h).json()["items"]

    assert (don(tm), don(sx), don(du)) == ([200, 403], [403, 200], [200, 200])
    assert (set(cot(tm)), set(cot(sx)), set(cot(du))) == ({str(d_tm)}, {str(d_sx)}, {str(d_tm), str(d_sx)})
    # Tiền cước vẫn chỉ người có Xem của Phiếu chi thấy.
    assert cot(tm)[str(d_tm)]["tien_cuoc"] is None and cot(du)[str(d_tm)]["tien_cuoc"] == 50_000


# --- 14: dòng Đơn mua hàng của Kế toán ----------------------------------------------------------------
def test_tat_duyet_don_mua_thi_ma_tran_khong_bay_dong(client, monkeypatch):
    h = _h(_nguoi("dm", {"phong_ban": {"can_read": True}, "ke_toan": {"can_read": True},
                         "phieu_chi": {"can_read": True}}))

    def dong():
        r = client.get("/api/rbac/modules", headers=h)
        assert r.status_code == 200, r.text
        return {m["key"] for m in r.json()}

    assert "ke_toan" in dong()
    monkeypatch.setattr(settings, "phan_he_tat", "duyet_don_mua")
    assert "ke_toan" not in dong() and "phieu_chi" in dong()
    # Link mã đơn ở Phiếu chi vẫn mở được đơn mua, nhờ ô Xem của Phiếu chi (ô Kế toán cũ không còn mở đơn).
    # Qua được cổng quyền nên mã không có thì 404, không phải 403.
    assert client.get("/api/purchase-requests/theo-ma/DMH-KHONG-CO", headers=h).status_code == 404


# --- 17: Thuê gia công --------------------------------------------------------------------------------
def test_tat_thue_gia_cong_thi_duong_doc_tra_404(client, monkeypatch):
    h = _chi("tgc", "san_xuat", "phieu_chi")
    P = "/api/thue-gia-cong"
    tra = (f"{P}/cho-tra-tien", f"{P}/cho-tra-tien/dem")
    lenh = (f"{P}/lenh/999999", f"{P}/bai-ghep/999999")
    assert [client.get(u, headers=h).status_code for u in tra] == [200, 200]
    assert all("Không tìm thấy" in client.get(u, headers=h).json()["detail"] for u in lenh)
    monkeypatch.setattr(settings, "phan_he_tat", "thue_gia_cong")
    for u in (*tra, *lenh):
        r = client.get(u, headers=h)
        assert r.status_code == 404 and "Phân hệ này không dùng" in r.json()["detail"], u
    monkeypatch.setattr(settings, "phan_he_tat", "")
    assert [client.get(u, headers=h).status_code for u in tra] == [200, 200]
