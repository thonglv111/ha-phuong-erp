"""Mốc sửa của lệnh (`updated_at`) là thứ màn dùng để biết người khác vừa sửa: đổi công đoạn thì mốc
phải dời, còn người phụ trách chỉ MỞ lệnh thì không."""
from __future__ import annotations

from app.db import SessionLocal
from app.models.lsx import Lsx
from app.models.user import User
from tests.test_ghep_bai_bu_hao import _bai
from tests.test_duong_nong import _login
from tests.test_ghep_bai_trong_lenh import _lsx, _nen, _ok


def _moc(client, h, lsx_id):
    return _ok(client.get(f"/api/lsx/{lsx_id}", headers=h))["updated_at"]


def test_doi_cong_doan_thi_moc_sua_doi(client):
    _, h, (a, _), _ = _bai(client)
    d = _ok(client.get(f"/api/lsx/{a}", headers=h))
    khoa = ("id", "step_key", "cong_doan_id", "thu_tu", "ten_cong_doan", "loai_buoc", "department_id")
    rows = [{k: c[k] for k in khoa if c.get(k) is not None} for c in d["cong_doans"]]
    rows[0]["ghi_chu"] = "đổi ghi chú"
    _ok(client.put(f"/api/lsx/{a}/routing", headers=h, json={"cong_doans": rows}))
    assert _moc(client, h, a) != d["updated_at"]


def test_nguoi_phu_trach_mo_lenh_khong_doi_moc_sua(client):
    _, h, (a, _), _ = _bai(client)
    with SessionLocal() as db:
        lsx = db.get(Lsx, a)
        lsx.nguoi_phu_trach_id = db.query(User.id).filter(User.username == "gb_lam").scalar()
        lsx.phu_trach_mo_luc = None
        db.commit()
    truoc = _moc(client, h, a)
    assert client.post(f"/api/lsx/{a}/da-mo", headers=h).status_code == 204
    with SessionLocal() as db:
        assert db.get(Lsx, a).phu_trach_mo_luc is not None
    assert _moc(client, h, a) == truoc


def test_mo_lai_lenh_bi_go_vi_don_huy_thi_noi_ro(client):
    ids = _nen()
    h = _login(client, "gb_lam")
    lsx = _lsx(ids, 1)
    so_don = _ok(client.get(f"/api/lsx/{lsx}", headers=h))["order_no"]
    _ok(client.post(f"/api/orders/{ids['don']}/cancel", headers=_login(client, "admin", "admin123"),
                    json={"reason": "Khách bỏ đơn", "fault": "khach"}))
    r = client.get(f"/api/lsx/{lsx}", headers=h)
    assert r.status_code == 404
    assert r.json()["detail"] == f"Lệnh LSX-GB-1 không còn vì đơn {so_don} đã hủy."
