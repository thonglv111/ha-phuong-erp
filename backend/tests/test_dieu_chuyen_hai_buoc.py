"""Điều chuyển kho hai bước và người quản lý từng kho — chỉ In Hà Phương, cờ `dieu_chuyen_hai_buoc`
(docs/design-ha-phuong-30-11-2026.md phần 5).

- Kho đi xuất: tồn kho đi trừ ngay, kho nhận chưa cộng, hàng "Đang chuyển".
- Kho nhận nhập: cộng tồn đúng giá vốn từng lô kho đi; nhận thiếu phải có lý do.
- Huỷ khi chưa nhận: hàng về đúng lô cũ, đúng giá vốn.
- Kho đã khai người quản lý: người khác lập phiếu bị 403; kho chưa khai ai thì như cũ.
- Cờ tắt (Sao Việt Nhật): vẫn một nhịp.
"""
from __future__ import annotations

import pytest
from sqlalchemy import func

from app.config import settings
from app.db import SessionLocal
from app.models.stock_lot import StockLot
from app.models.stock_request import StockRequest, StockRequestLine
from tests.test_kho_de_nghi import _approved_request, _login, _nhap, _setup
from tests.test_nhat_ky_kho_tai_san_khoa_ky import _h, _id_user


@pytest.fixture
def bat_co(monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "dieu_chuyen_hai_buoc")


def _ton(kho_id: int, mat) -> float:
    with SessionLocal() as s:
        return float(s.query(func.coalesce(func.sum(StockLot.sl_con_lai), 0)).filter(
            StockLot.kho_id == kho_id, StockLot.hang_loai == mat[0], StockLot.hang_id == mat[1]).scalar())


def _gia_lo(kho_id: int, mat) -> set[float]:
    with SessionLocal() as s:
        return {float(x) for (x,) in s.query(StockLot.don_gia_nhap).filter(
            StockLot.kho_id == kho_id, StockLot.hang_loai == mat[0], StockLot.hang_id == mat[1],
            StockLot.sl_con_lai > 0).all()}


def _chuan_bi(client):
    kho_id, mat = _setup(client)
    _nhap(client, kho_id=kho_id, mat_id=mat, qty=100, gia=1_000)
    den = client.post("/api/kho", json={"ten": "Cửa hàng HB"}, headers=_h(client)).json()["id"]
    return kho_id, den, mat


def _chuyen(client, tk, kho_id, den, mat, sl=40):
    return client.post("/api/kho/dieu-chuyen", headers=tk, json={
        "kho_nguon_id": kho_id, "kho_den_id": den,
        "items": [{"hang_loai": mat[0], "hang_id": mat[1], "so_luong": sl}]})


def test_xuat_tru_kho_di_chua_cong_kho_nhan_roi_nhap_dung_gia_von(client, bat_co):
    kho_id, den, mat = _chuan_bi(client)
    tk = _login(client, "t_thukho")
    r = _chuyen(client, tk, kho_id, den, mat)
    assert r.status_code == 201, r.text
    dc = r.json()
    assert _ton(kho_id, mat) == 60
    assert _ton(den, mat) == 0

    ds = client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk, params={"kho_id": den}).json()
    assert [x["yeu_cau_id"] for x in ds] == [dc["yeu_cau_id"]]
    assert ds[0]["dong"][0]["so_luong"] == 40 and ds[0]["co_the_nhan"] is True
    assert "gia" not in str(ds[0]).lower()

    r = client.post(f"/api/kho/dieu-chuyen/{dc['yeu_cau_id']}/nhan", headers=tk, json={})
    assert r.status_code == 200, r.text
    assert _ton(kho_id, mat) == 60
    assert _ton(den, mat) == 40
    assert _gia_lo(den, mat) == {1000.0}
    assert client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk, params={"kho_id": den}).json() == []
    # Nhận lần hai: không còn gì để nhận.
    assert client.post(f"/api/kho/dieu-chuyen/{dc['yeu_cau_id']}/nhan", headers=tk, json={}).status_code == 400


def test_nhan_thieu_phai_co_ly_do_va_dong_yeu_cau(client, bat_co):
    kho_id, den, mat = _chuan_bi(client)
    tk = _login(client, "t_thukho")
    dc = _chuyen(client, tk, kho_id, den, mat).json()
    ds = client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk, params={"kho_id": den}).json()
    rl = ds[0]["dong"][0]["request_line_id"]
    url = f"/api/kho/dieu-chuyen/{dc['yeu_cau_id']}/nhan"
    r = client.post(url, headers=tk, json={"dong": [{"request_line_id": rl, "so_luong": 35}]})
    assert r.status_code == 400 and "lý do" in r.json()["detail"]
    r = client.post(url, headers=tk, json={"dong": [{"request_line_id": rl, "so_luong": 50}]})
    assert r.status_code == 400
    r = client.post(url, headers=tk, json={"dong": [{"request_line_id": rl, "so_luong": 35}],
                                           "ly_do": "Rách 5 tờ khi bốc"})
    assert r.status_code == 200, r.text
    assert _ton(den, mat) == 35
    assert _ton(kho_id, mat) == 60     # phần thiếu không tự về kho đi
    with SessionLocal() as s:
        dong = s.get(StockRequestLine, rl)
        assert "Thiếu khi điều chuyển" in dong.ly_do_thieu
        assert s.get(StockRequest, dc["yeu_cau_id"]).trang_thai not in ("approved", "partial")


def test_huy_khi_chua_nhan_tra_ve_dung_lo(client, bat_co):
    kho_id, den, mat = _chuan_bi(client)
    tk = _login(client, "t_thukho")
    with SessionLocal() as s:
        lo_truoc = {l.id: float(l.sl_con_lai) for l in s.query(StockLot).filter(StockLot.kho_id == kho_id)}
    dc = _chuyen(client, tk, kho_id, den, mat).json()
    r = client.post(f"/api/kho/dieu-chuyen/{dc['yeu_cau_id']}/huy", headers=tk, json={"ly_do": "Chuyển nhầm"})
    assert r.status_code == 204, r.text
    with SessionLocal() as s:
        lo_sau = {l.id: float(l.sl_con_lai) for l in s.query(StockLot).filter(StockLot.kho_id == kho_id)}
    assert lo_sau == lo_truoc
    assert _gia_lo(kho_id, mat) == {1000.0}
    assert _ton(den, mat) == 0
    assert client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk).json() == []


def test_nguoi_khong_quan_ly_kho_bi_403(client, bat_co):
    kho_id, den, mat = _chuan_bi(client)
    h = _h(client)
    tk = _login(client, "t_thukho")
    lap = _login(client, "t_lapphieu")
    # Kho đi giao cho t_lapphieu: thủ kho (quyền kho phạm vi "tất cả") không chuyển đi được nữa.
    r = client.put(f"/api/kho/{kho_id}/quan-ly", headers=h, json={"user_ids": [_id_user("t_lapphieu")]})
    assert r.status_code == 200, r.text
    assert [x["name"] for x in r.json()["dang_chon"]] == [r.json()["dang_chon"][0]["name"]]
    assert _chuyen(client, tk, kho_id, den, mat).status_code == 403
    # Giao diện hỏi trước để ẩn nút: thủ kho không làm được ở kho này, người quản lý thì được,
    # kho chưa khai ai thì ai có quyền kho cũng được.
    assert client.get(f"/api/kho/{kho_id}/toi-lam-duoc", headers=tk).json() == {"lam_duoc": False}
    assert client.get(f"/api/kho/{kho_id}/toi-lam-duoc", headers=lap).json() == {"lam_duoc": True}
    assert client.get(f"/api/kho/{den}/toi-lam-duoc", headers=tk).json() == {"lam_duoc": True}
    # Lập phiếu xuất thường ở kho đó cũng 403.
    req = _approved_request(client, kho_id=kho_id, loai="XUAT", mat_id=mat, qty=5)
    r = client.post("/api/kho/phieu", headers=tk, json={
        "request_id": req["id"], "kho_id": kho_id,
        "lines": [{"request_line_id": req["lines"][0]["id"], "so_luong": 5}]})
    assert r.status_code == 403, r.text
    # Người quản lý chuyển được; kho nhận chưa khai ai ⇒ thủ kho nhận được.
    dc = _chuyen(client, lap, kho_id, den, mat)
    assert dc.status_code == 201, dc.text
    # Kho nhận giao cho t_lapphieu ⇒ thủ kho không nhận được, không thấy nút nhận.
    client.put(f"/api/kho/{den}/quan-ly", headers=h, json={"user_ids": [_id_user("t_lapphieu")]})
    ds = client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk, params={"kho_id": den}).json()
    assert ds[0]["co_the_nhan"] is False
    r = client.post(f"/api/kho/dieu-chuyen/{dc.json()['yeu_cau_id']}/nhan", headers=tk, json={})
    assert r.status_code == 403
    # Quản trị (sửa được danh mục Kho) làm được ở mọi kho.
    r = client.post(f"/api/kho/dieu-chuyen/{dc.json()['yeu_cau_id']}/nhan", headers=h, json={})
    assert r.status_code == 200, r.text


def test_tat_co_van_mot_nhip(client, monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "")
    kho_id, den, mat = _chuan_bi(client)
    tk = _login(client, "t_thukho")
    assert _chuyen(client, tk, kho_id, den, mat).status_code == 201
    assert _ton(kho_id, mat) == 60
    assert _ton(den, mat) == 40
    assert client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk).json() == []
    assert client.get(f"/api/kho/{kho_id}/quan-ly", headers=_h(client)).status_code == 404


def test_xuat_ngay_thuong_mai_chi_nguoi_quan_ly_ghi_so(client, bat_co):
    """Đơn thương mại: kho đã khai người quản lý thì người bán khác không được ghi sổ ngay — ô Kho xuất báo
    `ghi_so_duoc=False`, bấm xuất là gửi yêu cầu xuất cho người quản lý."""
    from app.models.user import User
    from app.repositories.rbac_repo import RoleRepository
    from app.routers.thuong_mai import _ghi_so_duoc
    from app.services.rbac_service import AuthorizationService

    kho_id, den, mat = _chuan_bi(client)
    tk_id, lap_id = _id_user("t_thukho"), _id_user("t_lapphieu")
    with SessionLocal() as s:
        az = AuthorizationService(RoleRepository(s))
        thukho = s.get(User, tk_id)
        assert _ghi_so_duoc(s, az, thukho, den) is True          # kho chưa khai ai ⇒ như cũ
    client.put(f"/api/kho/{den}/quan-ly", headers=_h(client), json={"user_ids": [lap_id]})
    with SessionLocal() as s:
        az = AuthorizationService(RoleRepository(s))
        assert _ghi_so_duoc(s, az, s.get(User, tk_id), den) is False
        lap = s.get(User, lap_id)
        assert _ghi_so_duoc(s, az, lap, den) is az.can(lap, "kho", "create")


def test_thong_bao_chuyen_kho_toi_nguoi_nhan_khong_toi_nguoi_bam(client, bat_co, monkeypatch):
    """Người bấm Chuyển không nhận toast "Kho đã lập phiếu" về chính việc mình làm; người quản lý kho
    nhận có toast "đang chờ nhận" ngay (chuông chưa có chỗ hiện trên giao diện)."""
    from app.realtime import hub

    kho_id, den, mat = _chuan_bi(client)
    tk = _login(client, "t_thukho")
    client.put(f"/api/kho/{den}/quan-ly", headers=_h(client), json={"user_ids": [_id_user("t_lapphieu")]})
    da_bao: list[tuple[int, dict]] = []
    monkeypatch.setattr(hub, "publish", lambda uid, ev: da_bao.append((uid, ev)))
    assert _chuyen(client, tk, kho_id, den, mat).status_code == 201
    toast = [(u, ev["message"]) for u, ev in da_bao if ev.get("type") == "stock_request"]
    assert not any("Kho đã lập phiếu" in m for u, m in toast if u == _id_user("t_thukho"))
    cho_nhan = [m for u, m in toast if u == _id_user("t_lapphieu")]
    assert len(cho_nhan) == 1 and "đang chờ nhận ở Cửa hàng HB" in cho_nhan[0]


def test_lich_su_chuyen_kho_ghi_so_da_nhan(client, bat_co):
    """Tab Điều chuyển của trang kho: chưa nhận thì "Đã nhận" trống (chờ nhận); nhận thiếu thì "Đã nhận"
    là số thực nhận, "Số lượng" vẫn là số kho đi đã xuất."""
    kho_id, den, mat = _chuan_bi(client)
    tk = _login(client, "t_thukho")
    dc = _chuyen(client, tk, kho_id, den, mat).json()

    def dong():
        r = client.get(f"/api/kho/phieu/chuyen-kho/{den}", headers=_h(client))
        assert r.status_code == 200, r.text
        return r.json()["items"]

    assert [(x["so_luong"], x["da_nhan"]) for x in dong()] == [(40, None)]
    ds = client.get("/api/kho/dieu-chuyen/dang-chuyen", headers=tk, params={"kho_id": den}).json()
    rl = ds[0]["dong"][0]["request_line_id"]
    r = client.post(f"/api/kho/dieu-chuyen/{dc['yeu_cau_id']}/nhan", headers=tk,
                    json={"dong": [{"request_line_id": rl, "so_luong": 35}], "ly_do": "Rách 5 tờ"})
    assert r.status_code == 200, r.text
    assert [(x["so_luong"], x["da_nhan"]) for x in dong()] == [(40, 35)]
