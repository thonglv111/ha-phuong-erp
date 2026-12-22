"""Màn Lệnh sản xuất: danh sách trộn "bài + lệnh lẻ", dòng đơn chưa có lệnh, giao lệnh
(spec 2026-12-23 ghép bài trong Lệnh sản xuất, mục 5.3 và 5.4)."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select

from app.db import SessionLocal
from app.models.audit import AuditLog
from app.models.bai_ghep import BaiGhep, BaiGhepThanhVien
from app.models.lsx import TT_DA_PHAT_HANH, TT_NHAP, TT_SAN_SANG, Lsx
from app.models.module_notification import ModuleNotification
from app.models.role import SCOPE_ALL, SCOPE_OWN
from app.realtime import hub
from app.repositories.rbac_repo import DepartmentRepository
from tests.test_duong_nong import _dem, _login
from tests.test_giao_don_lam_lenh import SX_GIAO, SX_LAM, _nguoi
from tests.test_giao_lenh import _don, _lenh


def _nen():
    db = SessionLocal()
    try:
        d = DepartmentRepository(db)
        phong = d.create(name="Phòng danh sách lệnh")
        khac = d.create(name="Phòng khác danh sách")
        return {
            "giao": _nguoi(db, "ds_giao", phong.id, SX_GIAO),
            "lam": _nguoi(db, "ds_lam", phong.id, SX_LAM),
            "lam2": _nguoi(db, "ds_lam2", phong.id, SX_LAM),
            "ngoai": _nguoi(db, "ds_ngoai", khac.id, SX_LAM),
            "giao_minh": _nguoi(db, "ds_giao_minh", phong.id, {**SX_GIAO, "scope": SCOPE_OWN}),
        }
    finally:
        db.close()


def _bai(db, ma: str, lsx_ids: list[int], *, phu_trach=None) -> int:
    bg = BaiGhep(ma=ma, ten=f"Bài {ma}", nguoi_phu_trach_id=phu_trach)
    bg.thanh_viens.extend(BaiGhepThanhVien(lsx_id=i, so_con_tren_to=0) for i in lsx_ids)
    db.add(bg)
    db.commit()
    return bg.id


def _du_lieu(ids):
    """Một bài ba lệnh (cũ nhất) + hai lệnh lẻ (mới hơn) + một lệnh đã phát hành."""
    db = SessionLocal()
    try:
        don, d = _don(db, "DH-DS-1", so_dong=6, chu=ids["giao_minh"])
        con = [_lenh(db, f"LSX-DS-{i}", don, d[i - 1], ten=f"Hộp con {i}") for i in (1, 2, 3)]
        bai = _bai(db, "GB-DS-1", con)
        le1 = _lenh(db, "LSX-DS-4", don, d[3], ten="Tờ rơi", phu_trach=ids["lam"],
                    trang_thai=TT_SAN_SANG)
        le2 = _lenh(db, "LSX-DS-5", don, d[4], ten="Catalogue")
        phat = _lenh(db, "LSX-DS-6", don, d[5], ten="Đã phát", phu_trach=ids["lam"],
                     trang_thai=TT_DA_PHAT_HANH)
        return {"don": don, "dong": d, "con": con, "bai": bai, "le1": le1, "le2": le2, "phat": phat}
    finally:
        db.close()


def _ds(client, h, **params):
    r = client.get("/api/lsx/danh-sach", headers=h, params=params)
    assert r.status_code == 200, r.text
    return r.json()


def test_cat_trang_theo_don_vi_va_bai_keo_du_lenh_con(client):
    ids = _nen()
    du = _du_lieu(ids)
    h = _login(client, "ds_giao")

    t1 = _ds(client, h, tab="cho", page=1, size=2)
    # Đơn vị: bài + 2 lệnh lẻ (LSX-DS-4 đã giao + Sẵn sàng thì đã đóng băng, không ở hàng chờ).
    assert t1["tong"] == 2
    assert [(x["loai"], x["ma"]) for x in t1["dong"]] == [("lenh", "LSX-DS-5"), ("bai", "GB-DS-1")]
    assert [c["ma"] for c in t1["dong"][1]["con"]] == ["LSX-DS-1", "LSX-DS-2", "LSX-DS-3"]
    assert t1["dem"]["tat_ca"] == 2 and t1["dem"]["chua_giao"] == 2 and t1["dem"]["da_giao"] == 0

    # Tìm trúng MỘT lệnh con thì ra cả bài.
    r = _ds(client, h, tab="cho", q="Hộp con 2")
    assert [(x["ma"], len(x["con"])) for x in r["dong"]] == [("GB-DS-1", 3)]
    # Ô chung của các lệnh con khác nhau thì để trống và liệt kê trong `nhieu`.
    bai = r["dong"][0]
    assert bai["ten"] is None and "ten" in bai["nhieu"]
    assert bai["order_no"] == "DH-DS-1" and "order_no" not in bai["nhieu"]

    # Tab Lệnh sản xuất: đã giao (kể cả đã phát hành), không có chưa giao.
    l = _ds(client, h, tab="lenh")
    assert {x["ma"] for x in l["dong"]} == {"LSX-DS-4", "LSX-DS-6"}
    assert l["dem"]["all"] == 2 and l["dem"][TT_SAN_SANG] == 1
    assert [x["ma"] for x in _ds(client, h, tab="lenh", trang_thai=TT_DA_PHAT_HANH)["dong"]] == ["LSX-DS-6"]


def test_quyen_va_pham_vi(client):
    ids = _nen()
    du = _du_lieu(ids)
    hl = _login(client, "ds_lam")
    assert client.get("/api/lsx/danh-sach", headers=hl, params={"tab": "cho"}).status_code == 403
    assert client.get("/api/lsx/chua-co-lenh", headers=hl).status_code == 403
    assert client.post("/api/lsx/giao", headers=hl,
                       json={"lsx_ids": [du["le2"]], "nguoi_nhan_id": ids["lam"]}).status_code == 403
    assert client.get("/api/lsx/nguoi-nhan", headers=hl).status_code == 403
    assert {x["ma"] for x in _ds(client, hl, tab="lenh")["dong"]} == {"LSX-DS-4", "LSX-DS-6"}
    assert _ds(client, _login(client, "ds_lam2"), tab="lenh")["tong"] == 0
    # Người giao phạm vi Của tôi: thấy hàng chờ của đơn mình làm chủ, người khác thì không.
    assert _ds(client, _login(client, "ds_giao_minh"), tab="cho")["tong"] == 2
    db = SessionLocal()
    try:
        khac, d = _don(db, "DH-DS-2", chu=ids["lam"])
        _lenh(db, "LSX-DS-KHAC", khac, d[0])
    finally:
        db.close()
    assert _ds(client, _login(client, "ds_giao_minh"), tab="cho")["tong"] == 2
    assert _ds(client, _login(client, "ds_giao"), tab="cho")["tong"] == 3


def test_giao_bai_va_lenh_le(client, monkeypatch):
    ids = _nen()
    du = _du_lieu(ids)
    h = _login(client, "ds_giao")

    r = client.post("/api/lsx/giao", headers=h,
                    json={"lsx_ids": [du["con"][0]], "nguoi_nhan_id": ids["lam"]})
    assert r.status_code == 409 and "GB-DS-1" in r.json()["detail"], r.text
    r = client.post("/api/lsx/giao", headers=h,
                    json={"lsx_ids": [du["le2"]], "nguoi_nhan_id": ids["ngoai"]})
    assert r.status_code == 400, r.text
    assert client.get("/api/lsx/cham", headers=h).json()["cho"] is True

    tin: list[tuple[str, dict]] = []

    def _ghi(msg, **kw):
        db = SessionLocal()
        try:   # phát SAU commit: phiên khác đã đọc thấy người mới
            moi = db.get(Lsx, du["le2"]).nguoi_phu_trach_id
        finally:
            db.close()
        tin.append((msg["type"], {"moi": moi, **kw}))

    monkeypatch.setattr(hub, "gui", _ghi)
    r = client.post("/api/lsx/giao", headers=h, json={
        "lsx_ids": [du["le2"]], "bai_ghep_ids": [du["bai"]], "nguoi_nhan_id": ids["lam"]})
    assert r.status_code == 200, r.text
    assert sorted(r.json()["da_giao"]) == ["GB-DS-1", "LSX-DS-5"]
    assert ("lsx_changed", ids["lam"]) in [(t, k["moi"]) for t, k in tin]
    assert any(t == "lsx_giao" and k.get("nguoi") == [ids["lam"]] for t, k in tin)
    monkeypatch.undo()

    db = SessionLocal()
    try:
        con = [db.get(Lsx, i) for i in du["con"]]
        assert {c.nguoi_phu_trach_id for c in con} == {ids["lam"]}
        assert all(c.giao_luc and c.nguoi_giao_id == ids["giao"] and c.phu_trach_mo_luc is None
                   for c in con)
        assert db.get(BaiGhep, du["bai"]).nguoi_phu_trach_id == ids["lam"]
        dich = {(a.action, a.target) for a in db.execute(select(AuditLog)).scalars()}
        assert ("giao_lsx", f"lsx:{du['le2']}") in dich
        assert ("giao_lsx", f"bai_ghep:{du['bai']}") in dich
        assert ("giao_lsx", f"lsx:{du['con'][1]}") in dich
        assert db.execute(select(ModuleNotification.id).where(
            ModuleNotification.event_type == "giao_lsx",
            ModuleNotification.recipient_user_id == ids["lam"])).first()
    finally:
        db.close()

    # Chấm "chưa mở" của người nhận; mở một lệnh con là mở cả bài.
    hl = _login(client, "ds_lam")
    assert client.get("/api/lsx/cham", headers=hl).json() == {"cho": False, "lenh": True}
    bai = next(x for x in _ds(client, hl, tab="lenh")["dong"] if x["loai"] == "bai")
    assert bai["chua_mo"] is True and bai["nguoi_phu_trach_ten"] == "Tên ds_lam"
    assert client.post(f"/api/lsx/{du['con'][1]}/da-mo", headers=hl).status_code == 204
    bai = next(x for x in _ds(client, hl, tab="lenh")["dong"] if x["loai"] == "bai")
    assert bai["chua_mo"] is False

    # Giao lại và giao đúng người đang giữ.
    r = client.post("/api/lsx/giao", headers=h,
                    json={"lsx_ids": [du["le2"]], "nguoi_nhan_id": ids["lam2"]})
    assert r.json()["giao_lai"] == ["LSX-DS-5"], r.text
    r = client.post("/api/lsx/giao", headers=h,
                    json={"lsx_ids": [du["le2"]], "nguoi_nhan_id": ids["lam2"]})
    assert r.json()["bo_qua"] == 1
    # Id lạ / ngoài phạm vi ⇒ 409, không giao gì.
    r = client.post("/api/lsx/giao", headers=h,
                    json={"lsx_ids": [du["le1"], 999999], "nguoi_nhan_id": ids["lam2"]})
    assert r.status_code == 409, r.text


def test_so_cau_sql_khong_tang_theo_so_dong(client):
    ids = _nen()
    du = _du_lieu(ids)
    h = _login(client, "ds_giao")

    def _so(tab):
        _ds(client, h, tab=tab)                       # làm nóng bộ đệm quyền
        return _dem(lambda: _ds(client, h, tab=tab))[1]

    # Có sẵn một lệnh ĐÃ GIAO còn Nháp ở hàng chờ: câu tra tên người chỉ chạy khi trang có người.
    db = SessionLocal()
    try:
        db.get(Lsx, du["le2"]).nguoi_phu_trach_id = ids["lam"]
        db.commit()
    finally:
        db.close()
    truoc = {t: _so(t) for t in ("cho", "lenh")}
    db = SessionLocal()
    try:
        don, d = _don(db, "DH-DS-9", so_dong=8, chu=ids["giao_minh"])
        con = [_lenh(db, f"LSX-DS-9{i}", don, d[i]) for i in range(3)]
        _bai(db, "GB-DS-9", con)
        for i in range(3, 6):
            _lenh(db, f"LSX-DS-9{i}", don, d[i])
        for i in range(6, 8):
            _lenh(db, f"LSX-DS-9{i}", don, d[i], phu_trach=ids["lam"])
    finally:
        db.close()
    assert {t: _so(t) for t in ("cho", "lenh")} == truoc


def test_chua_co_lenh_va_tao(client):
    ids = _nen()
    du = _du_lieu(ids)
    h = _login(client, "ds_giao")
    db = SessionLocal()
    try:
        don, d = _don(db, "DH-DS-3", so_dong=2, chu=ids["giao_minh"])
    finally:
        db.close()

    r = client.get("/api/lsx/chua-co-lenh", headers=h)
    assert r.status_code == 200, r.text
    assert [(x["order_line_id"], x["order_no"], x["so_luong_dat"]) for x in r.json()["dong"]] == [
        (d[0], "DH-DS-3", 10), (d[1], "DH-DS-3", 10)]
    assert r.json()["tong"] == 2
    assert _ds(client, h, tab="cho")["dem"]["chua_co_lenh"] == 2

    r = client.post("/api/lsx/tao-tu-dong-don", headers=h, json={"order_line_ids": d})
    assert r.status_code == 200, r.text
    assert len(r.json()["da_tao"]) == 2 and r.json()["hong"] == []
    assert client.get("/api/lsx/chua-co-lenh", headers=h).json()["tong"] == 0
    # Bấm lại: dòng đã có lệnh ⇒ 409, không tạo trùng.
    assert client.post("/api/lsx/tao-tu-dong-don", headers=h,
                       json={"order_line_ids": d}).status_code == 409
    db = SessionLocal()
    try:
        moi = list(db.execute(select(Lsx).where(Lsx.order_id == don)).scalars())
        assert [(x.trang_thai, x.nguoi_phu_trach_id) for x in moi] == [(TT_NHAP, None)] * 2
    finally:
        db.close()
    # Xoá lệnh Nháp thì dòng đơn quay về chip Chưa có lệnh.
    assert client.delete(f"/api/lsx/{moi[0].id}", headers=_login(client, "admin", "admin123")
                         ).status_code in (200, 204)
    assert client.get("/api/lsx/chua-co-lenh", headers=h).json()["tong"] == 1
