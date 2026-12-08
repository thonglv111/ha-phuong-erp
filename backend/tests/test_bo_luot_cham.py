"""Bỏ lượt chấm và đổi ảnh mẫu khuôn mặt (spec 2026-12-08-cham-cong-khuon-mat-design, Việc 4).

Lượt bị bỏ KHÔNG bị xoá: bảng công, tăng ca, nghỉ phép, lương coi như không có nó; nút VÀO/RA vẫn
tính nó; ghép lượt về ngày công vẫn dựa trên đủ các lượt; ngày có lượt bị bỏ không chặn chốt công.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from sqlalchemy import text

from app.config import settings
from app.db import SessionLocal
from app.models.attendance import AttendanceLog, EmployeeKhuonMat
from app.repositories.attendance_repo import AttendanceRepository
from app.repositories.audit_repo import AuditLogRepository
from app.repositories.employee_repo import EmployeeRepository
from app.repositories.rbac_repo import RoleRepository
from app.security import create_access_token
from app.services import hang_doi
from app.services.attendance_service import AttendanceService
from app.services.overtime_service import OvertimeService
from tests.test_attendance_api import (
    _admin_token, _dept_id, _h, _link_employee, _make_location, _make_worker,
)
from tests.test_cham_cong_anh import (
    KINH_DOANH, SAN_XUAT, _b64, _cham, _jpeg, _nguoi_xem, _tep, _viec_trong_hang, kho,  # noqa: F401
)

VN = timezone(timedelta(hours=7))
NAM, THANG = 2026, 5          # tháng đã qua: chốt được, không đụng "hôm nay"


@pytest.fixture(autouse=True)
def _bat_khuon_mat(monkeypatch):
    monkeypatch.setattr(settings, "khuon_mat", True)
    hang_doi.xoa_het()
    yield
    hang_doi.xoa_het()


@pytest.fixture
def tin(monkeypatch):
    """Sự kiện đẩy riêng tới từng người."""
    ra: list[tuple[int, dict]] = []
    monkeypatch.setattr("app.routers.attendance.hub.publish", lambda uid, e: ra.append((uid, e)))
    return ra


def _ca(client, admin, eid: int, bat_dau: str, ket_thuc: str, *, qua_dem: bool = False) -> None:
    sid = client.post(
        "/api/attendance/shifts",
        json={"name": f"Ca bỏ lượt {eid}", "start_time": bat_dau, "end_time": ket_thuc,
              "is_overnight": qua_dem},
        headers=_h(admin),
    ).json()["id"]
    r = client.put(f"/api/employees/{eid}/shift",
                   json={"default_shift_id": sid, "effective_from": "2020-01-01"}, headers=_h(admin))
    assert r.status_code == 200, r.text


def _dung(client, ca=("08:00", "17:00"), *, qua_dem=False, ten="tho-bo"):
    """Admin, một thợ có ca, và người được tích `view_face` phạm vi tất cả."""
    admin = _admin_token(client)
    _make_location(client, admin)
    uid = _make_worker(ten, _dept_id(SAN_XUAT))
    eid = _link_employee(client, admin, full_name=f"NV {ten}", dept_id=_dept_id(SAN_XUAT),
                         user_id=uid, assign_shift=False)
    _ca(client, admin, eid, *ca, qua_dem=qua_dem)
    nguoi_bo = _nguoi_xem("nguoi-bo", "all", KINH_DOANH, can_view_face=True, can_view_log=True)
    client.cookies.clear()
    return SimpleNamespace(admin=admin, eid=eid, uid=uid, tok=create_access_token(str(uid)),
                           bo_uid=nguoi_bo, bo=create_access_token(str(nguoi_bo)))


def _them(eid: int, ngay: int, gio: str, loai: str, *, thang: int = THANG, **them) -> int:
    hh, mm = (int(x) for x in gio.split(":"))
    db = SessionLocal()
    try:
        log = AttendanceLog(employee_id=eid, check_type=loai,
                            checked_at=datetime(NAM, thang, ngay, hh, mm, tzinfo=VN)
                            .astimezone(timezone.utc), **them)
        db.add(log)
        db.commit()
        return log.id
    finally:
        db.close()


def _log(log_id: int) -> AttendanceLog:
    db = SessionLocal()
    try:
        return db.get(AttendanceLog, log_id)
    finally:
        db.close()


def _bo(client, tok, log_id: int, ly_do: str = "Chấm hộ"):
    return client.post(f"/api/attendance/logs/{log_id}/bo", json={"ly_do": ly_do}, headers=_h(tok))


def _bo_duoc(client, d, log_id: int, ly_do: str = "Chấm hộ") -> dict:
    r = _bo(client, d.bo, log_id, ly_do)
    assert r.status_code == 200, r.text
    return r.json()


def _o(client, d, ngay: int) -> dict:
    r = client.get(f"/api/attendance/timesheet?year={NAM}&month={THANG}", headers=_h(d.admin))
    assert r.status_code == 200, r.text
    hang = next(x for x in r.json()["rows"] if x["employee_id"] == d.eid)
    return hang["days"].get(str(ngay)) or {}


def _chi_tiet(client, d, ngay: int) -> dict:
    r = client.get(f"/api/attendance/day?employee_id={d.eid}&date={NAM}-{THANG:02d}-{ngay:02d}",
                   headers=_h(d.admin))
    assert r.status_code == 200, r.text
    return r.json()


def _hang_cong(d) -> dict:
    """Hàng Bảng công đầy đủ (có `late_off_days`, `hanging_days` — API không trả ra)."""
    db = SessionLocal()
    try:
        svc = AttendanceService(AttendanceRepository(db), EmployeeRepository(db), AuditLogRepository(db))
        ts = svc.monthly_timesheet(year=NAM, month=THANG, only_employee_id=d.eid)
        return ts["rows"][0]
    finally:
        db.close()


def _chot(client, d):
    return client.post("/api/attendance/period/lock", json={"year": NAM, "month": THANG},
                       headers=_h(d.admin))


def _ky(client, d) -> dict:
    return client.get(f"/api/attendance/period?year={NAM}&month={THANG}", headers=_h(d.admin)).json()


def _cham_bu(client, d, ngay: int, loai: str, gio: str, *, hom_sau: bool = False) -> dict:
    r = client.post("/api/attendance/adjust", json={
        "employee_id": d.eid, "date": f"{NAM}-{THANG:02d}-{ngay:02d}", "check_type": loai,
        "time": gio, "next_day": hom_sau, "reason": "chấm bù"}, headers=_h(d.admin))
    assert r.status_code == 200, r.text
    return r.json()


# --- ảnh hưởng tới công ----------------------------------------------------------------------


def test_bo_luot_vao_cong_ve_0(client):
    d = _dung(client)
    vao = _them(d.eid, 12, "08:00", "in")
    _them(d.eid, 12, "17:00", "out")
    assert _o(client, d, 12)["cong"] == 1.0

    ra = _bo_duoc(client, d, vao, "  Người khác chấm hộ  ")
    assert ra["bo_ly_do"] == "Người khác chấm hộ" and ra["bo_luc"]
    o = _o(client, d, 12)
    # Không còn lượt vào thì không được lấy giờ RA làm giờ vào rồi phạt đi muộn 9 tiếng.
    assert o["cong"] == 0 and o["first_in"] is None and o["last_out"] == "17:00"
    assert o["late"] is False
    hang = _hang_cong(d)
    assert hang["late_off_days"] == [] and hang["hanging_days"] == 0

    log = _log(vao)
    assert log is not None and log.bo_boi_user_id == d.bo_uid       # đánh dấu, không xoá

    chi_tiet = _chi_tiet(client, d, 12)
    assert chi_tiet["cong"] == 0 and chi_tiet["reason"]
    bi_bo = next(p for p in chi_tiet["punches"] if p["id"] == vao)
    assert bi_bo["bo_ly_do"] == "Người khác chấm hộ" and bi_bo["bo_luc"].endswith("Z")
    assert next(p for p in chi_tiet["punches"] if p["id"] != vao)["bo_luc"] is None


def test_bo_ca_hai_luot_thi_ngay_nhu_khong_cham(client):
    d = _dung(client)
    for log_id in (_them(d.eid, 12, "08:30", "in"), _them(d.eid, 12, "17:00", "out")):
        _bo_duoc(client, d, log_id)
    o = _o(client, d, 12)
    assert o["cong"] is None and o["first_in"] is None and o["khong_cham"] is True
    hang = _hang_cong(d)
    assert hang["late_off_days"] == [] and hang["total_days"] == 0
    chi_tiet = _chi_tiet(client, d, 12)
    assert chi_tiet["cong"] == 0 and len(chi_tiet["punches"]) == 2


def test_bo_luot_ra_khong_thanh_ngay_treo(client):
    d = _dung(client)
    _them(d.eid, 12, "08:00", "in")
    ra = _them(d.eid, 12, "17:00", "out")
    _bo_duoc(client, d, ra)
    o = _o(client, d, 12)
    assert o["cong"] == 0 and o["first_in"] == "08:00" and o["last_out"] is None
    assert _ky(client, d)["hanging_days"] == 0
    r = _chot(client, d)
    assert r.status_code == 200 and r.json()["status"] == "locked", r.text


def test_ngay_treo_that_van_chan_chot(client):
    """Đối chứng cho test trên: không bỏ lượt nào thì thiếu RA vẫn chặn."""
    d = _dung(client)
    _them(d.eid, 12, "08:00", "in")
    assert _ky(client, d)["hanging_days"] == 1
    assert _chot(client, d).status_code == 400


def test_ngay_co_luot_bi_bo_khong_bao_gio_chan_chot(client):
    d = _dung(client)
    sai = _them(d.eid, 12, "07:50", "in")
    _them(d.eid, 12, "08:00", "in")          # lượt vào mới, thiếu RA thật
    _bo_duoc(client, d, sai)
    assert _ky(client, d)["hanging_days"] == 0
    assert _chot(client, d).status_code == 200


def test_ca_dem_bo_luot_vao_luot_ra_khong_nhay_ngay(client):
    d = _dung(client, ("22:00", "06:00"), qua_dem=True)
    vao = _them(d.eid, 12, "22:00", "in")
    ra = _them(d.eid, 13, "06:00", "out")
    _them(d.eid, 13, "22:00", "in")
    _them(d.eid, 14, "06:00", "out")
    hom_sau = _o(client, d, 13)
    assert hom_sau["cong"] == 1.0

    _bo_duoc(client, d, vao)
    o = _o(client, d, 12)
    assert o["cong"] == 0 and o["first_in"] is None and o["last_out"] == "06:00"
    assert _o(client, d, 13) == hom_sau
    assert {p["id"] for p in _chi_tiet(client, d, 12)["punches"]} == {vao, ra}
    assert _hang_cong(d)["hanging_days"] == 0


def test_co_nhan_ma_khong_bo_thi_chot_binh_thuong(client):
    d = _dung(client)
    _them(d.eid, 12, "08:00", "in", mat_ket_qua="khong_dung")
    _them(d.eid, 12, "17:00", "out", mat_ket_qua="khong_anh")
    assert _o(client, d, 12)["cong"] == 1.0
    assert _chot(client, d).status_code == 200


@pytest.mark.parametrize("loai,gio_sai,gio_bu", [("in", "08:00", "07:55"), ("out", "17:00", "17:05")])
def test_bo_roi_cham_bu_tinh_theo_luot_bu(client, loai, gio_sai, gio_bu):
    d = _dung(client)
    ids = {"in": _them(d.eid, 12, "08:00", "in"), "out": _them(d.eid, 12, "17:00", "out")}
    goc = _log(ids[loai]).checked_at
    _bo_duoc(client, d, ids[loai])
    chi_tiet = _cham_bu(client, d, 12, loai, gio_bu)
    assert chi_tiet["cong"] == 1.0 and len(chi_tiet["punches"]) == 3
    assert _o(client, d, 12)["cong"] == 1.0
    # Chấm bù KHÔNG đè lên lượt đã bỏ.
    cu = _log(ids[loai])
    assert cu.bo_luc is not None and cu.checked_at == goc and not cu.is_manual


def test_luot_ra_bi_bo_khong_cuop_luot_ra_sau_nua_dem(client):
    """RA 17:00 bị bỏ, chấm bù RA 00:30 hôm sau: lượt bù vẫn thuộc ngày công 12."""
    d = _dung(client)
    _them(d.eid, 12, "08:00", "in")
    _bo_duoc(client, d, _them(d.eid, 12, "17:00", "out"))
    _cham_bu(client, d, 12, "out", "00:30", hom_sau=True)
    assert _o(client, d, 12)["last_out"] == "00:30" and _o(client, d, 12)["cong"] == 1.0
    assert not _o(client, d, 13).get("first_in") and not _o(client, d, 13).get("last_out")


# --- nghỉ phép, tăng ca, đếm sau chốt, đi muộn hôm nay ----------------------------------------


def test_bo_het_luot_thi_duyet_duoc_don_nghi(client):
    d = _dung(client)
    db = SessionLocal()
    try:
        roles = RoleRepository(db)
        vai = roles.get_by_name_and_department("Thợ trống quyền", _dept_id(SAN_XUAT))
        roles.set_permission(role_id=vai.id, module_key="nghi_phep", scope="own",
                             can_read=True, can_create=True)
        db.commit()
    finally:
        db.close()
    loai = client.post("/api/leaves/types", json={"name": "Phép bỏ lượt", "is_paid": True,
                                                  "annual_quota": 12}, headers=_h(d.admin)).json()["id"]
    ids = [_them(d.eid, 12, "08:00", "in"), _them(d.eid, 12, "17:00", "out")]
    don = client.post("/api/leaves", json={"leave_type_id": loai, "start_date": f"{NAM}-05-12",
                                           "end_date": f"{NAM}-05-12"}, headers=_h(d.tok))
    assert don.status_code == 201, don.text
    duyet = f"/api/leaves/{don.json()['id']}/approve"
    truoc = client.post(duyet, json={}, headers=_h(d.admin))
    assert truoc.status_code == 400 and "đã chấm công" in truoc.json()["detail"]
    for log_id in ids:
        _bo_duoc(client, d, log_id)
    sau = client.post(duyet, json={}, headers=_h(d.admin))
    assert sau.status_code == 200, sau.text


def test_luot_bi_bo_khong_tinh_la_da_vao_tang_ca(client):
    d = _dung(client)
    log_id = _them(d.eid, 12, "17:00", "in")
    phieu = SimpleNamespace(employee_id=d.eid, work_date=date(NAM, 5, 12),
                            from_minute=17 * 60, to_minute=19 * 60)

    def da_vao() -> bool:
        db = SessionLocal()
        try:
            return OvertimeService._da_cham_vao_tang_ca(
                SimpleNamespace(_attendance=AttendanceRepository(db)), phieu)
        finally:
            db.close()

    assert da_vao()
    _bo_duoc(client, d, log_id)
    assert not da_vao()


def test_luot_bi_bo_khong_tinh_phat_sinh_sau_chot(client):
    d = _dung(client)
    log_id = _them(d.eid, 12, "08:00", "in")

    def dem() -> int:
        db = SessionLocal()
        try:
            return len(AttendanceRepository(db).list_logs_created_after(
                datetime(NAM, 5, 1, tzinfo=timezone.utc), datetime(NAM, 6, 1, tzinfo=timezone.utc),
                datetime(2000, 1, 1, tzinfo=timezone.utc)))
        finally:
            db.close()

    assert dem() == 1
    _bo_duoc(client, d, log_id)
    assert dem() == 0


def test_luot_bi_bo_khong_tinh_di_muon_va_co_mat_hom_nay(client):
    d = _dung(client)
    hom_nay = datetime.now(VN).date()
    db = SessionLocal()
    try:
        log = AttendanceLog(employee_id=d.eid, check_type="in",
                            checked_at=datetime(hom_nay.year, hom_nay.month, hom_nay.day, 11, 0,
                                                tzinfo=VN).astimezone(timezone.utc))
        db.add(log)
        db.commit()
        log_id = log.id
    finally:
        db.close()

    def kpi() -> dict:
        return client.get("/api/attendance/kpi", headers=_h(d.admin)).json()

    assert kpi()["late_today"] == 1 and kpi()["present_now"] == 1
    db = SessionLocal()
    try:
        ky = AttendanceRepository(db).get_period_by_ym(hom_nay.year, hom_nay.month)
        assert ky is None or ky.status != "locked"
    finally:
        db.close()
    _bo_duoc(client, d, log_id)
    sau = kpi()
    assert sau["late_today"] == 0 and sau["present_now"] == 0 and sau["missing_out"] == 0


def test_nut_ke_tiep_va_lich_su_cua_nhan_vien(client, tin):
    d = _dung(client, ("00:00", "23:59"))
    log_id = _cham(client, d.tok)["log"]["id"]

    def trang_thai() -> dict:
        return client.get("/api/attendance/me/status", headers=_h(d.tok)).json()

    truoc = trang_thai()
    assert truoc["next_action"] == "out" and truoc["today"]["first_in"]
    _bo_duoc(client, d, log_id, "Không đúng người")
    sau = trang_thai()
    assert sau["next_action"] == "out"           # nút không nhảy ngược
    assert sau["today"] is None                  # công hôm nay coi như không có lượt đó
    [cua_toi] = client.get("/api/attendance/me/logs", headers=_h(d.tok)).json()["items"]
    assert cua_toi["bo_ly_do"] == "Không đúng người" and cua_toi["bo_luc"].endswith("Z")

    # Báo ngay đúng người bị bỏ lượt.
    [(uid, su_kien)] = [x for x in tin if x[1]["type"] == "attendance_log_voided"]
    assert uid == d.uid and su_kien["note"] == "Không đúng người" and su_kien["check_type"] == "in"
    assert su_kien["code"] == datetime.now(VN).strftime("%d/%m/%Y")


# --- cổng: kỳ chốt, quyền, phạm vi, lý do ------------------------------------------------------


def test_ky_da_chot_thi_mo_lai_moi_bo_duoc(client):
    d = _dung(client, ("22:00", "06:00"), qua_dem=True)
    _them(d.eid, 31, "22:00", "in")
    # Lượt RA rạng sáng 01/06 thuộc ngày công 31/05 ⇒ chốt tháng 5 là khoá nó.
    ra = _them(d.eid, 1, "06:00", "out", thang=6)
    assert _chot(client, d).status_code == 200
    r = _bo(client, d.bo, ra)
    assert r.status_code == 400 and "đã chốt" in r.json()["detail"]
    assert _log(ra).bo_luc is None
    assert client.post("/api/attendance/period/reopen", json={"year": NAM, "month": THANG},
                       headers=_h(d.admin)).status_code == 200
    assert _bo(client, d.bo, ra).status_code == 200


def test_quyen_pham_vi_ly_do_va_bo_hai_lan(client):
    d = _dung(client)
    log_id = _them(d.eid, 12, "08:00", "in")
    khong_quyen = create_access_token(str(_nguoi_xem(
        "chi-cham-bu", "all", KINH_DOANH, can_view_log=True, can_adjust=True)))
    phong_khac = create_access_token(str(_nguoi_xem(
        "bo-phong-khac", "department", KINH_DOANH, can_view_face=True)))
    assert _bo(client, khong_quyen, log_id).status_code == 403
    assert _bo(client, d.admin, log_id).status_code == 403      # không vai nào được tích sẵn
    assert _bo(client, phong_khac, log_id).status_code == 404
    for rong in ("", "   ", "x" * 301):
        assert _bo(client, d.bo, log_id, rong).status_code == 422
    assert client.post(f"/api/attendance/logs/{log_id}/bo", json={},
                       headers=_h(d.bo)).status_code == 422
    assert _bo(client, d.bo, 999999).status_code == 404
    assert _log(log_id).bo_luc is None

    _bo_duoc(client, d, log_id, "lần một")
    r = _bo(client, d.bo, log_id, "lần hai")
    assert r.status_code == 400 and "đã bị bỏ" in r.json()["detail"]
    assert _log(log_id).bo_ly_do == "lần một"

    db = SessionLocal()
    try:
        dong = db.execute(text("SELECT actor_user_id, target, detail FROM audit_logs "
                               "WHERE action = 'bo_luot_cham'")).all()
    finally:
        db.close()
    [(ai, dich, chi_tiet)] = dong
    assert ai == d.bo_uid and dich == f"attendance_log:{log_id}" and "lần một" in chi_tiet


# --- lọc nhãn ---------------------------------------------------------------------------------


def test_loc_nhan(client, monkeypatch):
    d = _dung(client)
    sai = _them(d.eid, 12, "08:00", "in", mat_ket_qua="khong_dung")
    mo = _them(d.eid, 12, "17:00", "out", mat_ket_qua="khong_ro")
    thieu = _them(d.eid, 13, "08:00", "in", mat_ket_qua="khong_anh")
    dung = _them(d.eid, 13, "17:00", "out", mat_ket_qua="dung")
    _bo_duoc(client, d, dung)
    tat_ca = {sai, mo, thieu, dung}

    def loc(tok, *nhan) -> set[int]:
        r = client.get("/api/attendance/logs", params={"nhan": list(nhan)}, headers=_h(tok))
        assert r.status_code == 200, r.text
        assert r.json()["total"] == len(r.json()["items"])
        return {x["id"] for x in r.json()["items"]}

    assert loc(d.bo) == tat_ca
    assert loc(d.bo, "khong_dung") == {sai}
    assert loc(d.bo, "khong_ro", "khong_anh") == {mo, thieu}
    assert loc(d.bo, "da_bo") == {dung}
    assert loc(d.bo, "khong_dung", "da_bo") == {sai, dung}
    assert loc(d.bo, "la_hoac") == tat_ca                    # giá trị lạ = không lọc
    # Không có quyền xem ảnh: bỏ qua lọc, không để lọc làm lộ nhãn.
    chi_nhat_ky = create_access_token(str(_nguoi_xem(
        "chi-nhat-ky", "all", KINH_DOANH, can_view_log=True)))
    assert loc(chi_nhat_ky, "khong_dung") == tat_ca
    monkeypatch.setattr(settings, "khuon_mat", False)
    monkeypatch.setattr(settings, "phan_he_bat", "")
    assert loc(d.bo, "khong_dung") == tat_ca


# --- ảnh mẫu ----------------------------------------------------------------------------------


def _mau(eid: int) -> EmployeeKhuonMat | None:
    db = SessionLocal()
    try:
        return db.query(EmployeeKhuonMat).filter(EmployeeKhuonMat.employee_id == eid).one_or_none()
    finally:
        db.close()


def _gan(log_id: int, **cot) -> None:
    db = SessionLocal()
    try:
        log = db.get(AttendanceLog, log_id)
        for k, v in cot.items():
            setattr(log, k, v)
        db.commit()
    finally:
        db.close()


def _khoa(url: str) -> str:
    return url.removeprefix("/api/files/")


def _lam_mau(client, tok, log_id: int):
    return client.post(f"/api/attendance/logs/{log_id}/lam-mau", headers=_h(tok))


def _xem_mau(client, tok, eid: int):
    return client.get(f"/api/attendance/khuon-mat/{eid}", headers=_h(tok))


def test_lam_mau(client, kho):
    d = _dung(client, ("00:00", "23:59"))
    binh = _link_employee(client, d.admin, full_name="Bình", dept_id=_dept_id(SAN_XUAT),
                          user_id=_make_worker("binh-mau", _dept_id(SAN_XUAT)))
    anh = _jpeg()
    mot = _cham(client, d.tok, anh=_b64(anh))["log"]
    hai = _them(d.eid, 12, "08:00", "in", anh_url=f"/api/files/cham-cong-anh/{d.eid}/cu.jpg",
                mat_ket_qua="dung", mat_diem=0.9)
    khong_anh = _them(d.eid, 12, "17:00", "out", mat_ket_qua="khong_anh")
    _gan(mot["id"], mat_ket_qua="khong_dung", mat_diem=0.1, mat_giong_employee_id=binh)
    _viec_trong_hang()
    hang_doi.xoa_het()

    assert _xem_mau(client, d.bo, d.eid).json() == {"anh_url": None, "updated_at": None,
                                                    "nguon": None, "nguoi_doi": None}
    r = _lam_mau(client, d.bo, mot["id"])
    assert r.status_code == 200, r.text
    kq = r.json()
    assert kq["anh_url"].startswith(f"/api/files/cham-cong-mau/{d.eid}/") and "Bình" in kq["canh_bao"]
    assert (kho.root / _khoa(kq["anh_url"])).read_bytes() == anh
    mau = _mau(d.eid)
    assert mau.anh_url == kq["anh_url"] and mau.vector is None and mau.nguon == "nhan_su"
    assert mau.log_id == mot["id"] and mau.cap_nhat_boi_user_id == d.bo_uid
    for log_id in (mot["id"], hai):
        log = _log(log_id)
        assert (log.mat_ket_qua, log.mat_diem, log.mat_giong_employee_id) == ("cho", None, None)
    assert _log(khong_anh).mat_ket_qua == "khong_anh"
    assert sorted(v["log_id"] for v in _viec_trong_hang()) == sorted([mot["id"], hai])
    xem = _xem_mau(client, d.bo, d.eid).json()
    assert xem["anh_url"] == kq["anh_url"] and xem["updated_at"].endswith("Z")

    # Bản mẫu là bản chép riêng: xoá ảnh lượt không mất mẫu.
    kho.delete(_khoa(mot["anh_url"]))
    assert (kho.root / _khoa(kq["anh_url"])).exists()

    # Đổi mẫu lần nữa: một dòng, ảnh mẫu cũ bị xoá.
    kho.save(_khoa(mot["anh_url"]), anh)
    moi = _lam_mau(client, d.bo, mot["id"]).json()
    assert moi["canh_bao"] is None and moi["anh_url"] != kq["anh_url"]
    assert not (kho.root / _khoa(kq["anh_url"])).exists()
    assert (kho.root / _khoa(moi["anh_url"])).exists()
    assert _mau(d.eid).anh_url == moi["anh_url"]

    db = SessionLocal()
    try:
        so = db.execute(text("SELECT COUNT(*) FROM audit_logs WHERE action = 'doi_anh_mau' "
                             "AND actor_user_id = :u"), {"u": d.bo_uid}).scalar()
    finally:
        db.close()
    assert so == 2


def test_lam_mau_luot_khong_con_anh(client, kho):
    d = _dung(client)
    khong = _them(d.eid, 12, "08:00", "in", mat_ket_qua="khong_anh")
    mat_tep = _them(d.eid, 12, "17:00", "out", mat_ket_qua="dung",
                    anh_url=f"/api/files/cham-cong-anh/{d.eid}/da-xoa.jpg")
    for log_id in (khong, mat_tep):
        r = _lam_mau(client, d.bo, log_id)
        assert r.status_code == 400 and "không còn ảnh" in r.json()["detail"], r.text
    assert _mau(d.eid) is None and _tep(kho) == []
    assert _log(mat_tep).mat_ket_qua == "dung"


def test_quyen_anh_mau_va_co_tat(client, kho, monkeypatch):
    d = _dung(client, ("00:00", "23:59"))
    log_id = _cham(client, d.tok, anh=_b64(_jpeg()))["log"]["id"]
    khong_quyen = create_access_token(str(_nguoi_xem(
        "khong-xem", "all", KINH_DOANH, can_view_log=True)))
    phong_khac = create_access_token(str(_nguoi_xem(
        "mau-phong-khac", "department", KINH_DOANH, can_view_face=True)))
    for tok, ma in ((khong_quyen, 403), (phong_khac, 404)):
        assert _lam_mau(client, tok, log_id).status_code == ma
        assert _xem_mau(client, tok, d.eid).status_code == ma
    assert _mau(d.eid) is None

    monkeypatch.setattr(settings, "khuon_mat", False)
    monkeypatch.setattr(settings, "phan_he_bat", "")
    assert _bo(client, d.bo, log_id).status_code == 404
    assert _lam_mau(client, d.bo, log_id).status_code == 404
    assert _xem_mau(client, d.bo, d.eid).status_code == 404
    assert _log(log_id).bo_luc is None
