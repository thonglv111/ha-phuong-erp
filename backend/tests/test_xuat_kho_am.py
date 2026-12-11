"""Xuất kho âm (Sao Việt Nhật) — docs/superpowers/plans/2026-12-11-xuat-kho-am.md.

Kho chưa nhập tồn vẫn xuất được giấy và vật tư. Phần xuất quá tồn là DÒNG phiếu xuất đã ghi sổ mà
`lot_id` trống; hàng về sau tự gắn lô vào. Cờ `xuat_kho_am` tắt thì mọi thứ y như cũ.
"""
from __future__ import annotations

import pytest

from app.config import get_settings
from app.db import SessionLocal
from app.models.stock_lot import StockLot
from app.models.stock_request import StockRequest, StockRequestLine
from app.models.stock_voucher import StockVoucher, StockVoucherLine
from app.models.vat_lieu_kho import VatTuInAn
from app.models.vat_tu_giu_cho import VatTuGiuCho
from app.phan_he import tat
from tests.test_kho_de_nghi import _approved_request, _login, _nhap, _setup
from tests.test_kho_lo_giay import _de_nghi, _don_vi, _dong, _giay


# --- Cờ bật ------------------------------------------------------------------

def test_co_xuat_kho_am_mac_dinh_tat(monkeypatch):
    monkeypatch.setattr(get_settings(), "phan_he_bat", "")
    monkeypatch.setattr(get_settings(), "xuat_kho_am", False)
    assert tat("xuat_kho_am") is True


def test_co_xuat_kho_am_bat_bang_env_rieng(monkeypatch):
    monkeypatch.setattr(get_settings(), "phan_he_bat", "")
    monkeypatch.setattr(get_settings(), "xuat_kho_am", True)
    assert tat("xuat_kho_am") is False


# --- Đồ nghề ----------------------------------------------------------------

@pytest.fixture
def bat_am(monkeypatch):
    monkeypatch.setattr(get_settings(), "xuat_kho_am", True)


@pytest.fixture
def tat_am(monkeypatch):
    monkeypatch.setattr(get_settings(), "phan_he_bat", "")
    monkeypatch.setattr(get_settings(), "xuat_kho_am", False)


def _lap(client, kho_id, req, lines, *, mong=201):
    """Lập phiếu cho dòng đầu của yêu cầu; mỗi phần tử `lines` là phần thêm của một dòng phiếu."""
    r = client.post("/api/kho/phieu", headers=_login(client, "t_thukho"), json={
        "request_id": req["id"], "kho_id": kho_id,
        "lines": [{"request_line_id": req["lines"][0]["id"], **ln} for ln in lines],
    })
    assert r.status_code == mong, r.text
    return r.json()


def _ghi_so(client, vid, *, cho_am=False):
    return client.post(f"/api/kho/phieu/{vid}/ghi-so", headers=_login(client, "t_thukho"),
                       params={"cho_am": "true"} if cho_am else {})


def _lo_cua(mat):
    with SessionLocal() as db:
        return [(lo.id, float(lo.sl_con_lai)) for lo in db.query(StockLot).filter(
            StockLot.hang_loai == mat[0], StockLot.hang_id == mat[1]).order_by(StockLot.id)]


def _dong_phieu(vid):
    """`[(lot_id, so_luong, sl_goc)]` đọc thẳng DB — API gộp các dòng lô lẻ thành một."""
    with SessionLocal() as db:
        return [(ln.lot_id, float(ln.so_luong), float(ln.sl_goc)) for ln in db.query(StockVoucherLine)
                .filter(StockVoucherLine.voucher_id == vid).order_by(StockVoucherLine.id)]


def _yc(client, kho_id, mat, qty):
    return _approved_request(client, kho_id=kho_id, loai="XUAT", mat_id=mat, qty=qty)


def _xuat_am(client, kho_id, mat, qty) -> int:
    """Xuất `qty` không chọn lô, đồng ý xuất âm. Trả id phiếu đã ghi sổ."""
    v = _lap(client, kho_id, _yc(client, kho_id, mat, qty), [{"so_luong": qty}])
    r = _ghi_so(client, v["id"], cho_am=True)
    assert r.status_code == 200, r.text
    return v["id"]


# --- Lập phiếu và ghi sổ xuất âm ---------------------------------------------

def test_kho_30_xuat_100_hoi_truoc_roi_moi_am(client, bat_am):
    kho_id, mat = _setup(client)
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=30, gia=10_000)
    ((lot_id, _),) = _lo_cua(mat)
    req = _yc(client, kho_id, mat, 100)
    v = _lap(client, kho_id, req, [{"so_luong": 100, "lot_id": lot_id}])

    r = _ghi_so(client, v["id"])
    assert r.status_code == 409, r.text
    assert r.json()["detail"] == "Vật tư GY-KHO-1: kho thiếu 70 tờ, xuất sẽ âm."
    # Câu hỏi không để lại gì trong DB.
    assert _lo_cua(mat) == [(lot_id, 30.0)]
    assert _dong_phieu(v["id"]) == [(lot_id, 100.0, 100.0)]
    with SessionLocal() as db:
        assert db.get(StockVoucher, v["id"]).trang_thai == "draft"
        assert float(db.get(StockRequestLine, req["lines"][0]["id"]).sl_da_ung) == 0

    r = _ghi_so(client, v["id"], cho_am=True)
    assert r.status_code == 200, r.text
    assert r.json()["trang_thai"] == "posted"
    assert _dong_phieu(v["id"]) == [(lot_id, 30.0, 30.0), (None, 70.0, 70.0)]
    assert _lo_cua(mat) == [(lot_id, 0.0)]
    with SessionLocal() as db:
        assert db.get(StockRequest, req["id"]).trang_thai == "done"


def test_ma_chua_nhap_bao_gio_xuat_duoc(client, bat_am):
    kho_id, mat = _setup(client)
    v = _lap(client, kho_id, _yc(client, kho_id, mat, 40), [{"so_luong": 40}])
    assert _ghi_so(client, v["id"]).status_code == 409
    assert _ghi_so(client, v["id"], cho_am=True).status_code == 200
    assert _dong_phieu(v["id"]) == [(None, 40.0, 40.0)]


def test_dong_khong_lo_lay_lo_dang_co_truoc_roi_moi_am(client, bat_am):
    """Nháp lập lúc kho trống, tới lúc ghi sổ hàng đã về: lấy lô, chỉ phần còn thiếu mới âm."""
    kho_id, mat = _setup(client)
    v = _lap(client, kho_id, _yc(client, kho_id, mat, 100), [{"so_luong": 100}])
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=100, gia=10_000)
    ((lot_id, _),) = _lo_cua(mat)
    # Hàng về đủ thì không còn gì phải hỏi. (Lượt nhập ở trên không bù vì phiếu này còn nháp.)
    r = _ghi_so(client, v["id"])
    assert r.status_code == 200, r.text
    assert _dong_phieu(v["id"]) == [(lot_id, 100.0, 100.0)]
    assert _lo_cua(mat) == [(lot_id, 0.0)]


def test_nhap_cu_ton_da_giam_thi_hoi_khong_am_ngam_khong_ket_phieu(client, bat_am):
    """Điều dễ sai 1: lúc lập còn 100, lúc ghi sổ còn 30."""
    kho_id, mat = _setup(client)
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=100, gia=10_000)
    ((lot_id, _),) = _lo_cua(mat)
    cu = _lap(client, kho_id, _yc(client, kho_id, mat, 100), [{"so_luong": 100, "lot_id": lot_id}])
    chen = _lap(client, kho_id, _yc(client, kho_id, mat, 70), [{"so_luong": 70, "lot_id": lot_id}])
    assert _ghi_so(client, chen["id"]).status_code == 200

    r = _ghi_so(client, cu["id"])
    assert r.status_code == 409 and "kho thiếu 70 tờ" in r.json()["detail"]
    assert _lo_cua(mat) == [(lot_id, 30.0)]
    assert _ghi_so(client, cu["id"], cho_am=True).status_code == 200
    assert _dong_phieu(cu["id"]) == [(lot_id, 30.0, 30.0), (None, 70.0, 70.0)]


def test_hai_dong_cung_mot_lo_chi_tru_dung_so_lo_co(client, bat_am):
    kho_id, mat = _setup(client)
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=50, gia=10_000)
    ((lot_id, _),) = _lo_cua(mat)
    v = _lap(client, kho_id, _yc(client, kho_id, mat, 80),
             [{"so_luong": 40, "lot_id": lot_id}, {"so_luong": 40, "lot_id": lot_id}])
    assert _ghi_so(client, v["id"], cho_am=True).status_code == 200
    assert _lo_cua(mat) == [(lot_id, 0.0)]
    assert _dong_phieu(v["id"]) == [(lot_id, 40.0, 40.0), (lot_id, 10.0, 10.0), (None, 30.0, 30.0)]


def test_thanh_pham_van_chan_nhu_cu(client, bat_am, monkeypatch):
    # Chỉ bỏ luật "thành phẩm chỉ ra từ Kho thành phẩm" để thử đúng cửa xuất âm.
    monkeypatch.setattr("app.services.kho_thanh_pham.id_kho_thanh_pham", lambda db: None)
    kho_id, mat = _setup(client)
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=5, gia=10_000)
    ((lot_id, _),) = _lo_cua(mat)
    req = _yc(client, kho_id, mat, 10)
    with SessionLocal() as db:
        db.get(VatTuInAn, mat[1]).la_thanh_pham = True
        db.commit()
    v = _lap(client, kho_id, req, [{"so_luong": 10, "lot_id": lot_id}])
    loi = _ghi_so(client, v["id"], cho_am=True)
    assert loi.status_code == 400 and "chỉ còn 5 — không đủ để xuất" in loi.json()["detail"]
    khong_lo = _lap(client, kho_id, req, [{"so_luong": 10}], mong=400)
    assert "Phiếu xuất phải chọn lô" in khong_lo["detail"]


def test_dieu_chuyen_van_phai_chon_lo(client, bat_am):
    kho_id, mat = _setup(client)
    req = _yc(client, kho_id, mat, 10)
    with SessionLocal() as db:
        db.get(StockRequest, req["id"]).dieu_chuyen = True
        db.commit()
    loi = _lap(client, kho_id, req, [{"so_luong": 10}], mong=400)
    assert "Phiếu xuất phải chọn lô" in loi["detail"]


def test_co_tat_thi_y_nhu_cu(client, tat_am):
    kho_id, mat = _setup(client)
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=5, gia=10_000)
    ((lot_id, _),) = _lo_cua(mat)
    req = _yc(client, kho_id, mat, 10)
    loi = _lap(client, kho_id, req, [{"so_luong": 10}], mong=400)
    assert loi["detail"] == "Phiếu xuất phải chọn lô — giá vốn tính đích danh theo lô."
    v = _lap(client, kho_id, req, [{"so_luong": 10, "lot_id": lot_id}])
    r = _ghi_so(client, v["id"], cho_am=True)      # gửi cờ cũng không qua
    assert r.status_code == 400
    assert r.json()["detail"] == "Vật tư GY-KHO-1 chỉ còn 5 — không đủ để xuất. Kho không cho xuất âm."


def test_lan_phan_lenh_khac_giu_thi_hoi_roi_qua(client, bat_am):
    kho_id, mat = _setup(client)
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=100, gia=10_000)
    ((lot_id, _),) = _lo_cua(mat)
    with SessionLocal() as db:
        db.add(VatTuGiuCho(hang_loai=mat[0], hang_id=mat[1], don_vi_goc="to", lsx_id=999,
                           so_luong=80, nguon="kho"))
        db.commit()
    v = _lap(client, kho_id, _yc(client, kho_id, mat, 30),
             [{"so_luong": 30, "lot_id": lot_id, "ly_do": None}])
    r = _ghi_so(client, v["id"])
    assert r.status_code == 409, r.text
    assert r.json()["detail"] == "Vật tư GY-KHO-1: lấn 10 tờ lệnh khác đang giữ."
    assert _lo_cua(mat) == [(lot_id, 100.0)]
    assert _ghi_so(client, v["id"], cho_am=True).status_code == 200
    assert _lo_cua(mat) == [(lot_id, 70.0)]


def test_giay_thieu_kho_phai_ghi_kho_moi_xuat_qua_ton(client, bat_am):
    kho_id, _ = _setup(client)
    _don_vi()
    g = _giay()
    r = _de_nghi(client, kho_id, "XUAT", [_dong(g, dvt="kg", sl=50)])
    assert r.status_code == 201, r.text
    req = r.json()
    loi = _lap(client, kho_id, req, [{"so_luong": 50}], mong=400)
    assert loi["detail"] == "Giấy C-300 chưa có khổ, ghi khổ rồi mới xuất quá tồn được."
    v = _lap(client, kho_id, req, [{"so_luong": 50, "kho_rong": 1000}])
    r = _ghi_so(client, v["id"])
    assert r.status_code == 409
    assert r.json()["detail"] == "Giấy C-300, khổ 1000 mm: kho thiếu 50 kg, xuất sẽ âm."
    assert _ghi_so(client, v["id"], cho_am=True).status_code == 200
    with SessionLocal() as db:
        (ln,) = db.query(StockVoucherLine).filter(StockVoucherLine.voucher_id == v["id"]).all()
        assert (ln.lot_id, ln.don_vi_goc, ln.kho_rong, ln.kho_dai) == (None, "kg", 1000, 0)


def test_tach_dong_khong_lam_doi_tong_so_luong():
    """Điều dễ sai 2 (phần làm tròn): phần sau = tổng − phần trước; không phần nào về 0."""
    from app.services.stock_voucher_service import chia_so_luong

    assert chia_so_luong(100, 100, 60) == (60.0, 40.0)
    a, b = chia_so_luong(1, 500, 333.3333)          # 1 ram = 500 tờ
    assert (a, b) == (0.67, 0.33) and round(a + b, 2) == 1
    assert chia_so_luong(0.5, 250, 0.1) == (0.01, 0.49)
    assert chia_so_luong(0.5, 250, 249.9) == (0.49, 0.01)
    assert chia_so_luong(0.01, 5, 2) is None        # dòng gốc ≤ 0,01 thì không tách
