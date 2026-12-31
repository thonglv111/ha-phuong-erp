"""Kho gọn, chỉ In Hà Phương (cờ `kho_gon`, docs/design-chuyen-kho-6-kho-ha-phuong.md): mỗi việc một lần bấm.

- Hai kho thành phẩm: phiếu giao tự lấy kho đang có hàng, hai kho cùng có thì phải chọn; người lập giữ kho
  thì bấm là xuất kho luôn.
- Chuyển kho: kho đi trừ, kho đến cộng ngay; người giữ kho đi hay kho đến đều bấm được.
- Bước cuối bấm Nhập kho là hàng vào kho luôn, kho theo ô khai ở máy.
- Cờ tắt (Sao Việt Nhật): không đổi gì.
"""
from __future__ import annotations

from datetime import date

import pytest

from app.config import settings
from app.db import SessionLocal
from app.models.customer import Customer
from app.models.kho_hang import KhoHang
from app.models.may_thiet_bi import MayThietBi
from app.models.order import Order
from app.models.stock_lot import StockLot
from app.models.stock_request import StockRequest
from app.models.stock_voucher import StockVoucher
from app.repositories.kho_hang_repo import KhoHangRepository
from app.routers import phieu_giao_hang as router_phieu
from app.services import quan_ly_kho
from app.services.kho_thanh_pham import id_kho_thanh_pham
from app.services.san_xuat import kho
from app.services.thanh_pham_khai_bao import cum_ban, thanh_pham_cua_cum
from tests.phieu_giao_hang.test_g2_lap_xac_nhan import GOC, _don, _hang_don, _khach, _than, _xac_nhan
from tests.test_dieu_chuyen_hai_buoc import _chuan_bi, _chuyen, _ton
from tests.test_giao_hang_api import _admin
from tests.test_kho_de_nghi import _login, _setup
from tests.test_nhat_ky_kho_tai_san_khoa_ky import _h, _id_user
from tests.test_san_xuat_kcs import (  # noqa: F401
    _cv_kcs, _ghi_tot, admin, customer, db, lsx_svc, orders,
)
from tests.test_san_xuat_xuong import _nguoi
from tests.test_xuat_hang_don_ban import _gan_ho_so_admin

CO = "kho_gon,dieu_chuyen_hai_buoc,chuyen_kho_tp,san_xuat_tai_xuong"


@pytest.fixture
def gon(monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", CO)
    monkeypatch.setattr(settings, "phan_he_tat", "giao_hang,kcs")


@pytest.fixture
def h(client, gon):
    _gan_ho_so_admin()
    return _admin(client)


def _kho_cua_hang() -> int:
    with SessionLocal() as s:
        k = KhoHang(ma="TP-CH", ten="Thành phẩm cửa hàng", chua_thanh_pham=True)
        s.add(k)
        s.commit()
        return k.id


def _kho_xuong() -> int:
    with SessionLocal() as s:
        return id_kho_thanh_pham(s)


def _tp(order_id: int) -> tuple[str, int]:
    with SessionLocal() as s:
        o = s.get(Order, order_id)
        return "vat_tu", thanh_pham_cua_cum(s, o, cum_ban(o)[0]).id


def _doi_kho_lo(mat, kho_id: int) -> None:
    """Đưa hết lô của món sang kho khác, cho gọn phần chuẩn bị."""
    with SessionLocal() as s:
        s.query(StockLot).filter_by(hang_loai=mat[0], hang_id=mat[1]).update({"kho_id": kho_id})
        s.commit()


def _giao_kho(client, kho_id, *ten):
    r = client.put(f"/api/kho/{kho_id}/quan-ly", headers=_h(client), json={"user_ids": [_id_user(t) for t in ten]})
    assert r.status_code == 200, r.text


# --- Chuyển kho một lần bấm -------------------------------------------------------------------

def test_chuyen_kho_tru_va_cong_ngay(client, gon):
    kho_id, den, mat = _chuan_bi(client)
    tk = _login(client, "t_thukho")
    r = _chuyen(client, tk, kho_id, den, mat)
    assert r.status_code == 201, r.text
    assert (_ton(kho_id, mat), _ton(den, mat)) == (60, 40)
    assert client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk).json() == []
    # Sai thì chuyển ngược lại.
    assert _chuyen(client, tk, den, kho_id, mat, 10).status_code == 201
    assert (_ton(kho_id, mat), _ton(den, mat)) == (70, 30)


def test_nguoi_giu_kho_di_hoac_kho_den_deu_chuyen_duoc(client, gon):
    kho_id, den, mat = _chuan_bi(client)
    tk, lap = _login(client, "t_thukho"), _login(client, "t_lapphieu")
    _giao_kho(client, kho_id, "t_thukho")
    _giao_kho(client, den, "t_lapphieu")
    assert _chuyen(client, tk, kho_id, den, mat, 10).status_code == 201
    assert _chuyen(client, lap, kho_id, den, mat, 10).status_code == 201
    assert (_ton(kho_id, mat), _ton(den, mat)) == (80, 20)
    # Không giữ kho nào trong hai kho thì không chuyển được.
    _giao_kho(client, den, "t_thukho")
    assert _chuyen(client, lap, kho_id, den, mat, 10).status_code == 403
    assert (_ton(kho_id, mat), _ton(den, mat)) == (80, 20)


def test_thanh_pham_chi_chuyen_giua_hai_kho_thanh_pham(client, h):
    ch = _kho_cua_hang()
    kh = _khach()
    oid, _l = _don(kh, ton=100)
    mat, xuong = _tp(oid), _kho_xuong()
    vt = client.post("/api/kho", json={"ten": "Vật tư xưởng"}, headers=h).json()["id"]
    r = _chuyen(client, h, xuong, vt, mat, 5)
    assert r.status_code == 400 and "kho thành phẩm" in r.json()["detail"], r.text
    r = _chuyen(client, h, xuong, ch, mat, 30)
    assert r.status_code == 201, r.text
    assert (_ton(xuong, mat), _ton(ch, mat)) == (70, 30)


# --- Phiếu giao hàng --------------------------------------------------------------------------

def test_phieu_giao_tu_lay_kho_dang_co_hang_va_xuat_luon(client, h):
    ch = _kho_cua_hang()
    kh = _khach()
    oid, (lid,) = _don(kh, ton=100)
    mat = _tp(oid)
    _doi_kho_lo(mat, ch)
    (d,) = _hang_don(client, h, oid)
    assert d["ton_kho"] == [{"kho_id": ch, "so_luong": 100}]
    kx = client.get(f"{GOC}/kho-xuat", headers=h).json()["san_xuat"]
    assert {(k["id"], k["xuat_luon"]) for k in kx} == {(_kho_xuong(), True), (ch, True)}

    p = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 40)))
    assert p.status_code == 201, p.text
    assert p.json()["kho_id"] == ch
    r = _xac_nhan(client, h, p.json())
    assert r.status_code == 200, r.text
    assert r.json()["trang_thai_hien"] == "cho_hoa_don" and not r.json().get("loi_xuat_kho")
    assert _ton(ch, mat) == 60


def test_quan_tri_khong_giu_kho_thi_phieu_cho_nguoi_giu_kho_xuat(client, h):
    _setup(client)
    kh = _khach()
    oid, (lid,) = _don(kh, ton=100)
    mat = _tp(oid)
    _giao_kho(client, _kho_xuong(), "t_thukho")
    kx = client.get(f"{GOC}/kho-xuat", headers=h).json()["san_xuat"]
    assert not next(k for k in kx if k["id"] == _kho_xuong())["xuat_luon"]
    p = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 40))).json()
    r = _xac_nhan(client, h, p)
    assert r.status_code == 200 and r.json()["trang_thai_hien"] == "cho_kho", r.text
    assert _ton(_kho_xuong(), mat) == 100


def test_hai_kho_cung_co_thi_phai_chon_va_chan_theo_dung_kho(client, h):
    ch, xuong = _kho_cua_hang(), _kho_xuong()
    kh = _khach()
    oid, (lid,) = _don(kh, ton=100)
    mat = _tp(oid)
    assert _chuyen(client, h, xuong, ch, mat, 30).status_code == 201
    r = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 40)))
    assert r.status_code == 400 and "Chọn kho xuất" in r.json()["detail"], r.text

    p = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 40), kho_id=ch))
    assert p.status_code == 201, p.text
    r = _xac_nhan(client, h, p.json())
    assert r.status_code == 400 and "30" in r.json()["detail"], r.text
    p2 = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 40), kho_id=xuong)).json()
    assert _xac_nhan(client, h, p2).status_code == 200
    assert (_ton(xuong, mat), _ton(ch, mat)) == (30, 30)


def test_nguoi_lap_khong_giu_kho_thi_phieu_cho_kho(client, h):
    xuong = _kho_xuong()
    kh = _khach()
    oid, (lid,) = _don(kh, ton=100)
    with SessionLocal() as s:   # kho do người khác giữ
        KhoHangRepository(s).dat_quan_ly(xuong, [_nguoi(s, "thu_kho_xuong").id])
        s.commit()
    with pytest.MonkeyPatch.context() as m:
        m.setattr(quan_ly_kho, "la_quan_tri", lambda db, u: False)
        p = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 40))).json()
        r = _xac_nhan(client, h, p)
    assert r.status_code == 200, r.text
    assert r.json()["trang_thai_hien"] == "cho_kho"
    assert _ton(xuong, _tp(oid)) == 100


def test_phieu_khac_dang_giu_hang_o_kho_do_thi_chan(client, h):
    ch, xuong = _kho_cua_hang(), _kho_xuong()
    kh = _khach()
    oid, (lid,) = _don(kh, ton=100)
    mat = _tp(oid)
    assert _chuyen(client, h, xuong, ch, mat, 30).status_code == 201
    with pytest.MonkeyPatch.context() as m:   # hai phiếu cùng chờ kho, chưa ai ghi sổ
        m.setattr(router_phieu, "_xuat_luon", lambda *a: False)
        p1 = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 20), kho_id=ch)).json()
        assert _xac_nhan(client, h, p1).status_code == 200
        (d,) = _hang_don(client, h, oid)
        assert {x["kho_id"]: x["so_luong"] for x in d["ton_kho"]} == {xuong: 70, ch: 10}
        p2 = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 20), kho_id=ch)).json()
        r = _xac_nhan(client, h, p2)
        assert r.status_code == 400 and "chỉ còn giao được 10" in r.json()["detail"], r.text


# --- Nhập kho ở bước cuối ---------------------------------------------------------------------

def test_buoc_cuoi_bam_la_vao_kho_theo_o_khai_o_may(db, orders, lsx_svc, admin, customer, gon):  # noqa: F811
    _to, cv = _cv_kcs(db, orders, lsx_svc, admin, customer, cuoi=True)
    ch = KhoHang(ma="TP-CH", ten="Thành phẩm cửa hàng", chua_thanh_pham=True)
    db.add(ch)
    db.flush()
    may = MayThietBi(ma="KTS-01", ten="Máy KTS", loai_may="may_in", kho_nhap_id=ch.id)
    db.add(may)
    db.flush()
    cv.may_id = None
    db.commit()
    kt = _nguoi(db, "kt_kho_gon", can_record_output=True)

    # Bước không có máy ⇒ Kho thành phẩm; người bấm không giữ kho vẫn nhập được.
    _ghi_tot(db, cv, 60)
    r = kho.tao_yeu_cau_nhap_kho_xuong(db, user=kt, cong_viec_id=cv.id)
    assert r["loi_nhap_kho"] is None and r["so_luong"] == 60
    req = db.get(StockRequest, r["request_id"])
    assert (req.trang_thai, req.kho_id) == ("done", id_kho_thanh_pham(db))
    v = db.query(StockVoucher).filter_by(request_id=req.id).one()
    assert v.trang_thai == "posted"

    # Máy khai cửa hàng ⇒ vào Thành phẩm cửa hàng.
    cv.may_id = may.id
    db.commit()
    _ghi_tot(db, cv, 40)
    r = kho.tao_yeu_cau_nhap_kho_xuong(db, user=kt, cong_viec_id=cv.id)
    assert r["kho_ten"] == "Thành phẩm cửa hàng" and r["loi_nhap_kho"] is None
    req = db.get(StockRequest, r["request_id"])
    assert (req.trang_thai, req.kho_id) == ("done", ch.id)
    lo = db.query(StockLot).filter_by(kho_id=ch.id).one()
    assert float(lo.sl_con_lai) == 40
    dong = kho.dong_nhap_kho_cua_cong_viec(db, [cv.id])[cv.id]
    khoi = kho.khoi_nhap_kho(db, cv, dong, tot=100, loi_kcs=0, da_dong=False)
    assert khoi == {"con_gui": 0, "da_gui": 100, "da_nhan": 100, "kho_ten": "Thành phẩm cửa hàng"}

    # Kho thôi là kho thành phẩm ⇒ về lại Kho thành phẩm mặc định.
    ch.chua_thanh_pham = False
    db.commit()
    assert kho.kho_nhap_cua_buoc(db, cv) == id_kho_thanh_pham(db)


# --- Khai báo ---------------------------------------------------------------------------------

def test_khai_o_may_va_o_kho(client, h):
    r = client.post("/api/kho", headers=h, json={"ten": "Thành phẩm cửa hàng", "chua_thanh_pham": True,
                                                 "noi_kho": "van_phong"})
    assert r.status_code == 201, r.text
    ch = r.json()
    assert (ch["chua_thanh_pham"], ch["noi_kho"]) == (True, "van_phong")
    vt = client.post("/api/kho", headers=h, json={"ten": "Vật tư xưởng"}).json()["id"]
    # Hai kho thành phẩm thì đổi được tên kho mặc định cho khỏi lẫn.
    r = client.put(f"/api/kho/{_kho_xuong()}", headers=h, json={"ten": "Thành phẩm xưởng", "noi_kho": "xuong"})
    assert r.status_code == 200 and r.json()["ten"] == "Thành phẩm xưởng" and r.json()["doi_ten_duoc"], r.text
    ds = client.get("/api/may-thiet-bi/kho-nhap", headers=h).json()["items"]
    assert [k["id"] for k in ds] == [_kho_xuong(), ch["id"]]

    with SessionLocal() as s:
        m = MayThietBi(ma="KTS-09", ten="Máy KTS 9", loai_may="may_in")
        s.add(m)
        s.commit()
        mid = m.id
    cu = client.get(f"/api/may-thiet-bi/{mid}", headers=h).json()
    r = client.put(f"/api/may-thiet-bi/{mid}", headers=h, json={**cu, "kho_nhap_id": vt})
    assert r.status_code in (400, 422), r.text
    r = client.put(f"/api/may-thiet-bi/{mid}", headers=h, json={**cu, "kho_nhap_id": ch["id"]})
    assert r.status_code == 200, r.text
    assert client.get(f"/api/may-thiet-bi/{mid}", headers=h).json()["kho_nhap_ten"] == "Thành phẩm cửa hàng"


def test_co_tat_thi_khong_doi_gi(client, monkeypatch):
    monkeypatch.setattr(settings, "phan_he_tat", "giao_hang")
    monkeypatch.setattr(settings, "phan_he_bat", "")
    _gan_ho_so_admin()
    h = _admin(client)
    r = client.post("/api/kho", headers=h, json={"ten": "Kho X", "chua_thanh_pham": True, "noi_kho": "xuong"})
    assert r.status_code == 201, r.text
    assert (r.json()["chua_thanh_pham"], r.json()["noi_kho"]) == (False, None)
    assert client.get("/api/may-thiet-bi/kho-nhap", headers=h).status_code == 404
    kh = _khach()
    oid, (lid,) = _don(kh, ton=100)
    (d,) = _hang_don(client, h, oid)
    assert "ton_kho" not in d
    p = client.post(GOC, headers=h, json=_than(kh, (oid, lid, 40))).json()
    r = _xac_nhan(client, h, p).json()
    assert r["trang_thai_hien"] == "cho_kho" and "loi_xuat_kho" not in r


# --- Kho chuyển sang được, hai cột tồn ở Kế hoạch vật tư ----------------------------------------

def test_kho_den_theo_nguoi_giu_kho(client, gon):
    kho_id, den, _mat = _chuan_bi(client)
    ch = _kho_cua_hang()
    _giao_kho(client, kho_id, "t_thukho")
    _giao_kho(client, den, "t_lapphieu")
    _giao_kho(client, ch, "t_thukho")
    _giao_kho(client, _kho_xuong(), "t_thukho")
    tk, lap = _login(client, "t_thukho"), _login(client, "t_lapphieu")
    ds = client.get(f"/api/kho/{kho_id}/chuyen-sang", headers=tk).json()["kho_den"]
    assert {den, ch, _kho_xuong()} <= {k["id"] for k in ds} and kho_id not in {k["id"] for k in ds}
    assert {k["id"] for k in ds if k["kho_thanh_pham"]} == {ch, _kho_xuong()}
    # Chỉ giữ kho đến: vẫn chuyển được, nhưng chỉ về kho mình giữ.
    ds = client.get(f"/api/kho/{kho_id}/chuyen-sang", headers=lap).json()["kho_den"]
    assert den in {k["id"] for k in ds} and not {ch, _kho_xuong()} & {k["id"] for k in ds}


def test_ke_hoach_vat_tu_tach_ton_xuong_va_van_phong(client, gon, monkeypatch):
    from io import BytesIO

    from openpyxl import load_workbook

    from app.routers.ke_hoach_vat_tu import get_service
    from app.services.giu_cho_service import GiuChoService
    from app.services.luoi_vat_tu import dung_luoi, xuat_xlsx
    from tests.test_ke_hoach_vat_tu import _giay, _lenh, _ton as _lo

    with SessionLocal() as s:
        c = Customer(code="KH-KG", name="Khách kho gọn")
        s.add(c)
        s.commit()
        g = _giay(s)
        _lenh(s, c, ma="LSX-KG", giay_id=g.id, so_to_nguyen=500)
        k = {n: KhoHang(ma=f"K-{n}", ten=n, noi_kho=noi)
             for n, noi in (("Xưởng", "xuong"), ("Cửa hàng", "van_phong"), ("Chưa khai", None))}
        s.add_all(k.values())
        s.commit()
        for n, sl in (("Xưởng", 120), ("Cửa hàng", 30), ("Chưa khai", 7)):
            _lo(s, g, sl)
            s.query(StockLot).filter_by(sl_con_lai=sl).update({"kho_id": k[n].id})
        s.commit()

        luoi = dung_luoi(GiuChoService(s, get_service(s)))
        (d,) = [d for d in luoi["dong"] if d["hang_id"] == g.id]
        assert (d["ton_xuong"], d["ton_van_phong"]) == (120, 30)
        h = luoi["hang"][d["hang"]]
        assert (h["ton_xuong"], h["ton_van_phong"]) == (120, 30)
        ws = load_workbook(BytesIO(xuat_xlsx(luoi))).active
        dau = [o.value for o in next(ws.iter_rows(max_row=1))]
        i = dau.index("Tồn xưởng")
        assert dau[i - 1:i + 2] == ["Còn thiếu", "Tồn xưởng", "Tồn văn phòng"]
        assert [o.value for o in ws[2]][i:i + 2] == [120, 30]

        monkeypatch.setattr(settings, "phan_he_bat", "dieu_chuyen_hai_buoc")
        assert "ton_xuong" not in dung_luoi(GiuChoService(s, get_service(s)))["dong"][0]
