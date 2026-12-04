"""Máy chấm công — chặn chấm công hộ (spec 2026-12-04-may-cham-cong-design).

Lượt chấm GPS chỉ nhận từ trình duyệt đã được duyệt, nhận diện bằng cookie HttpOnly `cham_cong_may`.
TestClient dùng MỘT kho cookie cho mọi người gọi, nên mỗi lần gọi đều dọn kho rồi nạp đúng cookie
của "trình duyệt" đang đóng vai — nếu không thì cookie của người này lọt sang người kia.
"""
from __future__ import annotations

import hashlib

import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.db_migrations import _migrate_may_cham_cong, _migrate_tach_o_duyet_may_cham_cong
from app.models.attendance import AttendanceDevice, AttendanceLog
from app.repositories.rbac_repo import DepartmentRepository, RoleRepository
from app.repositories.user_repo import UserRepository
from app.security import create_access_token, hash_password
from app.services.may_cham_cong import ten_may_tu_ua
from tests.test_attendance_api import (
    _admin_token, _dept_id, _h, _link_employee, _make_location, _make_worker,
)

CK = "cham_cong_may"
TAI_XUONG = {"latitude": 10.0, "longitude": 106.0}
UA_ANDROID = ("Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) "
              "Chrome/120.0.0.0 Mobile Safari/537.36")
UA_IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
             "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")


def _goi(client, method: str, url: str, token: str, *, cookie: str | None = None, ua: str | None = None,
         json=None):
    """Một lần gọi từ một 'trình duyệt' có (hoặc không có) cookie máy chấm công."""
    client.cookies.clear()
    if cookie:
        client.cookies.set(CK, cookie, path="/api/attendance")
    headers = dict(_h(token))
    if ua:
        headers["user-agent"] = ua
    r = client.request(method, url, headers=headers, json=json)
    client.cookies.clear()
    return r


def _nv(client, admin, username: str, ten: str, dept: str = "Hành chính nhân sự"):
    uid = _make_worker(username, _dept_id(dept))
    emp_id = _link_employee(client, admin, full_name=ten, dept_id=_dept_id(dept), user_id=uid)
    return emp_id, create_access_token(str(uid))


def _dat_cong_tac(client, admin, bat: bool):
    r = client.put("/api/attendance/device-settings", json={"bat_buoc": bat}, headers=_h(admin))
    assert r.status_code == 200, r.text


def _dang_ky(client, tok, ua=UA_ANDROID, cookie=None):
    r = _goi(client, "POST", "/api/attendance/me/device/register", tok, cookie=cookie, ua=ua)
    return r, r.cookies.get(CK)


def _duyet(client, admin, dev_id: int):
    r = client.post(f"/api/attendance/devices/{dev_id}/approve", headers=_h(admin))
    assert r.status_code == 200, r.text
    return r.json()


def _chu_hop_le(client, admin, username="nv-may", ten="NV May"):
    """NV đã có máy `dang_dung`: trả (emp_id, token đăng nhập, cookie máy, id máy)."""
    emp_id, tok = _nv(client, admin, username, ten)
    r, ck = _dang_ky(client, tok)
    assert r.status_code == 200, r.text
    _duyet(client, admin, r.json()["id"])
    return emp_id, tok, ck, r.json()["id"]


def _setup_cham(client):
    admin = _admin_token(client)
    _make_location(client, admin)
    return admin


# --- đăng ký ---------------------------------------------------------------------------------


def test_dang_ky_tao_cho_duyet_va_dat_cookie(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "nv-dk", "NV Dang Ky")
    r, ck = _dang_ky(client, tok)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["trang_thai"] == "cho_duyet" and body["ten_may"] == "Chrome trên Android"
    assert ck and len(ck) >= 40
    set_cookie = r.headers["set-cookie"].lower()
    assert "httponly" in set_cookie and "path=/api/attendance" in set_cookie
    assert "samesite=lax" in set_cookie and f"max-age={400 * 24 * 3600}" in set_cookie
    # DB chỉ giữ SHA-256 của mã.
    db = SessionLocal()
    try:
        dev = db.get(AttendanceDevice, body["id"])
        assert dev.token_hash == hashlib.sha256(ck.encode()).hexdigest() and dev.token_hash != ck
    finally:
        db.close()


def test_dang_ky_lai_cung_trinh_duyet_khong_tao_trung(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "nv-trung", "NV Trung")
    r1, ck = _dang_ky(client, tok)
    r2, _ = _dang_ky(client, tok, cookie=ck)
    assert r2.status_code == 200 and r2.json()["id"] == r1.json()["id"]
    db = SessionLocal()
    try:
        assert db.query(AttendanceDevice).count() == 1
    finally:
        db.close()


def test_cookie_cua_nguoi_khac_bi_409(client):
    admin = _setup_cham(client)
    _, tok_a, ck_a, _ = _chu_hop_le(client, admin, "nv-a", "Nguyễn Văn A")
    _, tok_b = _nv(client, admin, "nv-b", "NV B")
    r, _ = _dang_ky(client, tok_b, cookie=ck_a)
    assert r.status_code == 409
    assert "Nguyễn Văn A" in r.json()["detail"] and "Mỗi máy chỉ chấm cho một người" in r.json()["detail"]
    db = SessionLocal()
    try:
        assert db.query(AttendanceDevice).count() == 1  # không tạo yêu cầu
    finally:
        db.close()


def test_dang_ky_khi_da_co_may_cho_duyet_khac_thi_huy_cu(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "nv-huy", "NV Huy")
    r1, _ = _dang_ky(client, tok, ua=UA_ANDROID)
    r2, ck2 = _dang_ky(client, tok, ua=UA_IPHONE)  # trình duyệt khác (không cookie)
    assert r2.json()["id"] != r1.json()["id"] and r2.json()["ten_may"] == "Safari trên iPhone"
    db = SessionLocal()
    try:
        assert db.get(AttendanceDevice, r1.json()["id"]).trang_thai == "huy"
        assert db.get(AttendanceDevice, r2.json()["id"]).trang_thai == "cho_duyet"
    finally:
        db.close()
    # Huỷ yêu cầu của chính mình.
    c = _goi(client, "POST", "/api/attendance/me/device/cancel", tok)
    assert c.status_code == 200 and c.json()["trang_thai"] == "huy"
    assert _goi(client, "POST", "/api/attendance/me/device/cancel", tok).status_code == 400
    # Máy `huy` đăng ký lại được: cấp mã mới, bản ghi mới.
    r3, ck3 = _dang_ky(client, tok, cookie=ck2)
    assert r3.status_code == 200 and r3.json()["id"] not in (r1.json()["id"], r2.json()["id"])
    assert ck3 != ck2


# --- duyệt / từ chối / thu hồi ---------------------------------------------------------------


def test_duyet_may_moi_thu_hoi_may_cu(client):
    admin = _setup_cham(client)
    _, tok, ck_cu, id_cu = _chu_hop_le(client, admin, "nv-doi", "NV Doi")
    r, ck_moi = _dang_ky(client, tok, ua=UA_IPHONE)
    id_moi = r.json()["id"]
    ds = client.get("/api/attendance/devices?trang_thai=cho_duyet", headers=_h(admin)).json()
    dong = next(x for x in ds["items"] if x["id"] == id_moi)
    assert dong["may_dang_dung_cu"] == "Chrome trên Android" and dong["ten_nhan_vien"] == "NV Doi"
    assert ds["dem_theo_tab"] == {"cho_duyet": 1, "dang_dung": 1, "all": 2}
    ap = _duyet(client, admin, id_moi)
    assert ap["trang_thai"] == "dang_dung" and ap["decided_by_name"]
    db = SessionLocal()
    try:
        cu = db.get(AttendanceDevice, id_cu)
        assert cu.trang_thai == "thu_hoi" and cu.revoked_at is not None
    finally:
        db.close()
    # Duyệt lại bản ghi đã xử lý ⇒ 400.
    assert client.post(f"/api/attendance/devices/{id_moi}/approve", headers=_h(admin)).status_code == 400


def test_reject_bat_buoc_ly_do_va_revoke(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "nv-tc", "NV Tu Choi")
    r, ck = _dang_ky(client, tok)
    did = r.json()["id"]
    assert client.post(f"/api/attendance/devices/{did}/reject", json={}, headers=_h(admin)).status_code == 422
    assert client.post(f"/api/attendance/devices/{did}/reject", json={"note": "   "},
                       headers=_h(admin)).status_code == 400
    rj = client.post(f"/api/attendance/devices/{did}/reject", json={"note": "Máy lạ"}, headers=_h(admin))
    assert rj.status_code == 200 and rj.json()["trang_thai"] == "tu_choi"
    assert rj.json()["decision_note"] == "Máy lạ"
    # Chỉ thu hồi được máy đang dùng.
    assert client.post(f"/api/attendance/devices/{did}/revoke", json={}, headers=_h(admin)).status_code == 400
    _, tok2, _, id2 = _chu_hop_le(client, admin, "nv-th", "NV Thu Hoi")
    rv = client.post(f"/api/attendance/devices/{id2}/revoke", json={"note": "Mất máy"}, headers=_h(admin))
    assert rv.status_code == 200 and rv.json()["trang_thai"] == "thu_hoi"
    # Máy tu_choi / thu_hoi đăng ký lại được.
    r2, ck2 = _dang_ky(client, tok, cookie=ck)
    assert r2.status_code == 200 and r2.json()["trang_thai"] == "cho_duyet" and ck2 != ck


def _vai_duyet(ten_vai: str, pham_vi: str, dept_name: str, *, update=False, manage_locations=False,
               duyet_may=True, chinh_cong=False):
    db = SessionLocal()
    try:
        depts, roles, users = DepartmentRepository(db), RoleRepository(db), UserRepository(db)
        dept = depts.get_by_name(dept_name)
        role = roles.get_by_name_and_department(ten_vai, dept.id) or roles.create(
            name=ten_vai, department_id=dept.id)
        roles.set_permission(role_id=role.id, module_key="cham_cong", scope=pham_vi, can_read=True,
                             can_create=True, can_approve=chinh_cong, can_update=update,
                             can_approve_devices=duyet_may, can_manage_locations=manage_locations)
        u = users.create(username=f"probe-{ten_vai.lower().replace(' ', '-')}", name=ten_vai,
                         password_hash=hash_password("x"))
        users.set_assignment(u, department_id=dept.id, role_id=role.id, is_active=True)
        db.commit()
        return create_access_token(str(u.id))
    finally:
        db.close()


def test_ngoai_pham_vi_phong_khong_duyet_duoc(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "nv-pv", "NV Phong Khac", dept="Kinh doanh")
    r, _ = _dang_ky(client, tok)
    did = r.json()["id"]
    qua_ly = _vai_duyet("Probe Duyet Dept", "department", "Sản xuất")
    assert client.get("/api/attendance/devices?trang_thai=all", headers=_h(qua_ly)).json()["total"] == 0
    for viec, body in (("approve", None), ("reject", {"note": "x"}), ("revoke", {})):
        rr = client.post(f"/api/attendance/devices/{did}/{viec}", json=body, headers=_h(qua_ly))
        assert rr.status_code == 404, (viec, rr.text)
    assert client.get("/api/attendance/notify-summary", headers=_h(qua_ly)).json()["may_cham_cho_duyet"] == 0
    assert client.get("/api/attendance/notify-summary", headers=_h(admin)).json()["may_cham_cho_duyet"] == 1
    # Người không có ô duyệt: không xem danh sách, đếm = 0.
    assert client.get("/api/attendance/devices", headers=_h(tok)).status_code == 403
    assert client.get("/api/attendance/notify-summary", headers=_h(tok)).json()["may_cham_cho_duyet"] == 0


def test_ho_chi_co_o_chinh_cong_khong_duyet_duoc_may_403(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "nv-o1", "NV O Mot")
    did = _dang_ky(client, tok)[0].json()["id"]
    chi_chinh_cong = _vai_duyet("Probe Chi Chinh Cong", "all", "Hành chính nhân sự",
                                duyet_may=False, chinh_cong=True)
    assert client.get("/api/attendance/devices", headers=_h(chi_chinh_cong)).status_code == 403
    for viec, body in (("approve", None), ("reject", {"note": "x"}), ("revoke", {})):
        rr = client.post(f"/api/attendance/devices/{did}/{viec}", json=body, headers=_h(chi_chinh_cong))
        assert rr.status_code == 403, (viec, rr.text)
    assert client.get("/api/attendance/device-settings", headers=_h(chi_chinh_cong)).status_code == 403
    assert client.get("/api/attendance/notify-summary",
                      headers=_h(chi_chinh_cong)).json()["may_cham_cho_duyet"] == 0
    # Máy vẫn chờ duyệt, chưa ai đổi được trạng thái.
    assert client.get("/api/attendance/devices", headers=_h(admin)).json()["dem_theo_tab"]["cho_duyet"] == 1


def test_ho_chi_co_o_duyet_may_duyet_duoc_may_nhung_khong_duyet_chinh_cong(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "nv-o2", "NV O Hai")
    did = _dang_ky(client, tok)[0].json()["id"]
    chi_may = _vai_duyet("Probe Chi Duyet May", "all", "Hành chính nhân sự")
    assert client.get("/api/attendance/devices", headers=_h(chi_may)).status_code == 200
    assert client.get("/api/attendance/notify-summary", headers=_h(chi_may)).json()["may_cham_cho_duyet"] == 1
    assert client.get("/api/attendance/device-settings", headers=_h(chi_may)).status_code == 200
    ok = client.post(f"/api/attendance/devices/{did}/approve", json=None, headers=_h(chi_may))
    assert ok.status_code == 200 and ok.json()["trang_thai"] == "dang_dung"
    # Ô Duyệt yêu cầu chỉnh công là ô khác: vẫn 403.
    assert client.get("/api/attendance/adjust-requests", headers=_h(chi_may)).status_code == 403


def test_migration_tach_o_duyet_may_rot_tu_can_approve():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.begin() as c:
        c.execute(text("CREATE TABLE role_permissions (id INTEGER PRIMARY KEY, role_id INTEGER, "
                       "module_key VARCHAR(50), can_approve BOOLEAN NOT NULL DEFAULT 0)"))
        c.execute(text("INSERT INTO role_permissions (id, role_id, module_key, can_approve) VALUES "
                       "(1, 1, 'cham_cong', 1), (2, 2, 'cham_cong', 0), (3, 3, 'nghi_phep', 1)"))
    with Session(engine) as db:
        _migrate_tach_o_duyet_may_cham_cong(db)
        _migrate_tach_o_duyet_may_cham_cong(db)  # chạy lại không lỗi, không đổi thêm
        kq = dict(db.execute(text("SELECT id, can_approve_devices FROM role_permissions")).all())
    # Vai đang duyệt chỉnh công ở Chấm công được ô mới; vai không có hoặc module khác thì không.
    assert [bool(kq[1]), bool(kq[2]), bool(kq[3])] == [True, False, False]


# --- công tắc ----------------------------------------------------------------------------------


def test_put_cong_tac_thieu_manage_locations_403(client):
    admin = _setup_cham(client)
    tok = _vai_duyet("Probe Khong Diem", "all", "Hành chính nhân sự", update=True)
    r = client.put("/api/attendance/device-settings", json={"bat_buoc": True}, headers=_h(tok))
    assert r.status_code == 403
    assert client.get("/api/attendance/device-settings", headers=_h(tok)).json() == {"bat_buoc": False}
    tok2 = _vai_duyet("Probe Co Diem", "all", "Hành chính nhân sự", update=True, manage_locations=True)
    ok = client.put("/api/attendance/device-settings", json={"bat_buoc": True}, headers=_h(tok2))
    assert ok.status_code == 200 and ok.json() == {"bat_buoc": True}
    _dat_cong_tac(client, admin, False)
    assert client.get("/api/attendance/device-settings", headers=_h(admin)).json() == {"bat_buoc": False}
    # Người không có ô nào cả: không đọc được.
    _, nv = _nv(client, admin, "nv-cfg", "NV Cfg")
    assert client.get("/api/attendance/device-settings", headers=_h(nv)).status_code == 403


def test_cong_tac_bat_khong_cookie_bi_chan_khong_ghi_log(client):
    admin = _setup_cham(client)
    emp_id, tok = _nv(client, admin, "nv-chan", "NV Chan")
    _dat_cong_tac(client, admin, True)
    st = _goi(client, "GET", "/api/attendance/me/status", tok).json()
    assert st["can_check"] is False and "chưa có máy chấm công" in st["check_block_reason"].lower()
    assert st["may_cham"]["trang_thai_may_nay"] == "chua_dang_ky" and st["may_cham"]["bat_buoc"] is True
    r = _goi(client, "POST", "/api/attendance/check", tok, json=TAI_XUONG)
    assert r.status_code == 400
    assert _goi(client, "POST", "/api/attendance/me/preview", tok, json=TAI_XUONG).status_code == 200
    db = SessionLocal()
    try:
        assert db.query(AttendanceLog).filter(AttendanceLog.employee_id == emp_id).count() == 0
    finally:
        db.close()
    # Đang chờ duyệt: lời giải thích đổi theo trạng thái.
    r2, ck = _dang_ky(client, tok)
    st2 = _goi(client, "GET", "/api/attendance/me/status", tok, cookie=ck).json()
    assert st2["may_cham"]["trang_thai_may_nay"] == "cho_duyet" and "chờ duyệt" in st2["check_block_reason"]
    assert _goi(client, "POST", "/api/attendance/check", tok, cookie=ck, json=TAI_XUONG).status_code == 400
    client.post(f"/api/attendance/devices/{r2.json()['id']}/reject", json={"note": "Chưa rõ máy"},
                headers=_h(admin))
    st3 = _goi(client, "GET", "/api/attendance/me/status", tok, cookie=ck).json()
    assert st3["may_cham"]["trang_thai_may_nay"] == "tu_choi" and "Chưa rõ máy" in st3["check_block_reason"]


def test_cong_tac_bat_dung_cookie_cham_duoc_ghi_device_id(client):
    admin = _setup_cham(client)
    emp_id, tok, ck, dev_id = _chu_hop_le(client, admin, "nv-ok", "NV Ok")
    _dat_cong_tac(client, admin, True)
    st = _goi(client, "GET", "/api/attendance/me/status", tok, cookie=ck).json()
    assert st["can_check"] is True and st["may_cham"]["trang_thai_may_nay"] == "dang_dung"
    assert st["may_cham"]["may_dang_dung"]["id"] == dev_id
    assert _goi(client, "POST", "/api/attendance/me/preview", tok, cookie=ck, json=TAI_XUONG).status_code == 200
    r = _goi(client, "POST", "/api/attendance/check", tok, cookie=ck, json=TAI_XUONG)
    assert r.status_code == 200 and r.json()["success"] is True
    assert r.json()["log"]["device_id"] == dev_id
    # Chấm thành công ⇒ gia hạn cookie 400 ngày với cùng mã.
    assert r.cookies.get(CK) == ck and f"max-age={400 * 24 * 3600}" in r.headers["set-cookie"].lower()
    db = SessionLocal()
    try:
        assert db.get(AttendanceDevice, dev_id).last_used_at is not None
        assert db.query(AttendanceLog).filter(AttendanceLog.employee_id == emp_id).one().device_id == dev_id
    finally:
        db.close()


def test_cong_tac_bat_cookie_may_cua_nguoi_khac_bi_chan(client):
    admin = _setup_cham(client)
    _, tok_a, ck_a, _ = _chu_hop_le(client, admin, "nv-a2", "NV A")
    emp_b, tok_b = _nv(client, admin, "nv-b2", "NV B")
    _dat_cong_tac(client, admin, True)
    st = _goi(client, "GET", "/api/attendance/me/status", tok_b, cookie=ck_a).json()
    assert st["may_cham"]["trang_thai_may_nay"] == "cua_nguoi_khac" and st["can_check"] is False
    assert st["may_cham"]["may_nay"] is None
    r = _goi(client, "POST", "/api/attendance/check", tok_b, cookie=ck_a, json=TAI_XUONG)
    assert r.status_code == 400
    db = SessionLocal()
    try:
        assert db.query(AttendanceLog).filter(AttendanceLog.employee_id == emp_b).count() == 0
    finally:
        db.close()


def test_cong_tac_bat_nguoi_co_may_cu_dung_may_la_bi_nhac_ten_may(client):
    admin = _setup_cham(client)
    _, tok, ck, _ = _chu_hop_le(client, admin, "nv-lạ", "NV La")
    _dat_cong_tac(client, admin, True)
    st = _goi(client, "GET", "/api/attendance/me/status", tok).json()  # trình duyệt khác, chưa đăng ký
    assert st["can_check"] is False and 'Chrome trên Android' in st["check_block_reason"]
    assert st["may_cham"]["trang_thai_may_nay"] == "chua_dang_ky"


def test_cong_tac_tat_cham_nhu_cu_va_van_ghi_device_neu_cookie_khop(client):
    admin = _setup_cham(client)
    emp_id, tok = _nv(client, admin, "nv-tat", "NV Tat")
    # Công tắc tắt (mặc định), chưa có máy nào: chấm như cũ.
    assert client.get("/api/attendance/device-settings", headers=_h(admin)).json() == {"bat_buoc": False}
    r = _goi(client, "POST", "/api/attendance/check", tok, json=TAI_XUONG)
    assert r.status_code == 200 and r.json()["success"] is True and r.json()["log"]["device_id"] is None
    assert CK not in r.cookies
    # Có máy đang dùng và cookie khớp: vẫn ghi device_id + cập nhật lần dùng cuối.
    rd, ck = _dang_ky(client, tok)
    _duyet(client, admin, rd.json()["id"])
    st = _goi(client, "GET", "/api/attendance/me/status", tok).json()
    assert st["can_check"] is True and st["may_cham"]["bat_buoc"] is False  # tắt ⇒ không chặn
    from app.services import attendance_service as svc_mod
    svc_mod.AttendanceService.CHONG_BAM_LAI_GIAY = 0
    try:
        r2 = _goi(client, "POST", "/api/attendance/check", tok, cookie=ck, json=TAI_XUONG)
    finally:
        svc_mod.AttendanceService.CHONG_BAM_LAI_GIAY = 90
    assert r2.status_code == 200 and r2.json()["log"]["device_id"] == rd.json()["id"]


# --- tên máy + migration -----------------------------------------------------------------------


@pytest.mark.parametrize("ua,ten", [
    (UA_ANDROID, "Chrome trên Android"),
    (UA_IPHONE, "Safari trên iPhone"),
    ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 Edg/120.0",
     "Edge trên Windows"),
    ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/118.0 Safari/537.36 coc_coc_browser/118",
     "Cốc Cốc trên Windows"),
    ("Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/110.0 Mobile Safari/537.36 Zalo/12.3", "Zalo trên Android"),
    ("curl/8.0", "Trình duyệt không rõ"),
    (None, "Trình duyệt không rõ"),
])
def test_ten_may_tu_user_agent(ua, ten):
    assert ten_may_tu_ua(ua) == ten
    assert "·" not in ten_may_tu_ua(ua)


def test_migration_may_cham_cong_chay_hai_lan_khong_loi():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.begin() as c:
        c.execute(text("CREATE TABLE employees (id INTEGER PRIMARY KEY)"))
        c.execute(text("CREATE TABLE attendance_logs (id INTEGER PRIMARY KEY, employee_id INTEGER)"))
        c.execute(text("INSERT INTO attendance_logs (id, employee_id) VALUES (1, 1)"))
    with Session(engine) as db:
        _migrate_may_cham_cong(db)
        _migrate_may_cham_cong(db)
        insp = inspect(db.get_bind())
        assert {"attendance_devices", "attendance_settings"} <= set(insp.get_table_names())
        assert "device_id" in {c["name"] for c in insp.get_columns("attendance_logs")}
        assert db.execute(text("SELECT device_id FROM attendance_logs WHERE id = 1")).scalar() is None
        assert db.execute(text("SELECT COUNT(*) FROM attendance_settings")).scalar() == 0
