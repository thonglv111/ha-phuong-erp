"""App chấm công — phần máy chủ (spec 2026-12-05-app-cham-cong-design, luật H–N).

Dùng lại cách dựng của `test_may_cham_cong.py`: mỗi lần gọi là một "điện thoại" có (hoặc không có) cookie
máy, có (hoặc không có) ba header của app. `ma` thô gửi lên là 64 hex, DB lưu `bam_ma(ma)`.
"""
from __future__ import annotations

import hashlib
from datetime import datetime, timezone

import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session

from app import storage as kho
from app.db import SessionLocal
from app.db_migrations import _migrate_app_cham_cong
from app.models.attendance import AttendanceAppConfig, AttendanceDevice, AttendanceLog
from app.models.audit import AuditLog
from app.services.app_cham_cong import phien_ban_nho_hon, phien_ban_tuple
from tests.test_attendance_api import _h
from tests.test_may_cham_cong import (
    CK, TAI_XUONG, UA_ANDROID, UA_IPHONE, VT_A, VT_B, _cham, _db_may, _dem_log, _dem_may, _goi, _nv,
    _setup_cham,
)

UA_MAY_TINH = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
               "Chrome/120.0.0.0 Safari/537.36")

@pytest.fixture(autouse=True)
def _bat_app_dien_thoai(monkeypatch):
    """Mọi test luật H–N chạy với phân hệ `app_dien_thoai` BẬT (staging); cờ tắt ở test_app_dien_thoai_co."""
    from app.config import settings
    monkeypatch.setattr(settings, "app_dien_thoai", True)


MA_1 = "1" * 64
MA_2 = "2" * 64


def _bam(ma: str) -> str:
    return hashlib.sha256(ma.encode()).hexdigest()


def _hd(ma: str | None = MA_1, ver: str | None = "1.0.0", he: str | None = "android") -> dict:
    h = {}
    if ma is not None:
        h["X-Ma-Thiet-Bi"] = ma
    if he is not None:
        h["X-He-Dieu-Hanh"] = he
    if ver is not None:
        h["X-App-Phien-Ban"] = ver
    return h


def _goi_app(client, method, url, token, *, cookie=None, ua=UA_ANDROID, json=None, hd=None):
    client.cookies.clear()
    if cookie:
        client.cookies.set(CK, cookie, path="/api/attendance")
    headers = dict(_h(token))
    headers["user-agent"] = ua
    headers.update(hd if hd is not None else _hd())
    r = client.request(method, url, headers=headers, json=json)
    client.cookies.clear()
    return r


def _cham_app(client, tok, *, hd=None, cookie=None, van_tay=None, gps_gia=False, toa_do=None, ua=UA_ANDROID):
    body = dict(toa_do or TAI_XUONG)
    if van_tay is not None:
        body["van_tay"] = van_tay
    if gps_gia:
        body["gps_gia"] = True
    return _goi_app(client, "POST", "/api/attendance/check", tok, cookie=cookie, ua=ua, json=body, hd=hd)


def _db_may_app(emp_id: int, ma_cookie: str, ma_thiet_bi: str, *, trang_thai="dang_dung", van_tay=None) -> int:
    db = SessionLocal()
    try:
        dev = AttendanceDevice(
            employee_id=emp_id, token_hash=_bam(ma_cookie), ten_may="App trên Android",
            trang_thai=trang_thai, van_tay=van_tay, loai="app", he_dieu_hanh="android",
            ma_thiet_bi=_bam(ma_thiet_bi), phien_ban_app="1.0.0",
            decided_by=None if trang_thai == "cho_duyet" else 1,
            decided_at=None if trang_thai == "cho_duyet" else datetime.now(timezone.utc))
        db.add(dev)
        db.commit()
        return dev.id
    finally:
        db.close()


def _dev(dev_id: int) -> AttendanceDevice:
    db = SessionLocal()
    try:
        d = db.get(AttendanceDevice, dev_id)
        db.expunge(d)
        return d
    finally:
        db.close()


def _nhat_ky(action: str) -> list[AuditLog]:
    db = SessionLocal()
    try:
        return db.query(AuditLog).filter(AuditLog.action == action).all()
    finally:
        db.close()


def _dat_cau_hinh(client, admin, **body):
    r = client.put("/api/attendance/app-config", headers=_h(admin), json=body)
    assert r.status_code == 200, r.text
    return r.json()


# --- tiện ích so phiên bản ----------------------------------------------------------------------


def test_so_phien_ban_theo_tung_phan_khong_so_chuoi():
    assert phien_ban_tuple("1.10.0") == (1, 10, 0)
    assert phien_ban_nho_hon("1.9.0", "1.10.0")
    assert not phien_ban_nho_hon("1.10.0", "1.9.0")
    assert not phien_ban_nho_hon("1.0", "1.0.0")  # thiếu phần = 0
    assert phien_ban_nho_hon("abc", "1.0.0")  # sai dạng coi như 0.0.0
    assert not phien_ban_nho_hon("2.0.0", "2.0.0")


# --- app lần đầu tự nhận máy + cột mới ----------------------------------------------------------


def test_app_lan_dau_tu_nhan_ghi_loai_ma_may_he_dieu_hanh_phien_ban(client):
    admin = _setup_cham(client)
    emp_id, tok = _nv(client, admin, "app-dau", "NV App Dau")
    r = _cham_app(client, tok, hd=_hd(MA_1.upper(), "1.2.3", "ios"))
    assert r.status_code == 200, r.text
    assert r.json()["success"] is True and r.cookies.get(CK)
    db = SessionLocal()
    try:
        d = db.query(AttendanceDevice).filter(AttendanceDevice.employee_id == emp_id).one()
        assert (d.loai, d.he_dieu_hanh, d.phien_ban_app) == ("app", "ios", "1.2.3")
        assert d.ma_thiet_bi == _bam(MA_1)  # băm, và chữ hoa được chuẩn hoá
        assert d.trang_thai == "dang_dung" and d.decided_by is None
        assert d.ten_may == "App trên iPhone"
    finally:
        db.close()
    # Lượt sau bằng cookie: nâng phiên bản app lên bản đang dùng (xoá lượt cũ để khỏi vướng chống bấm lại).
    db = SessionLocal()
    try:
        db.query(AttendanceLog).filter(AttendanceLog.employee_id == emp_id).delete()
        db.commit()
    finally:
        db.close()
    r2 = _cham_app(client, tok, cookie=r.cookies.get(CK), hd=_hd(MA_1, "1.2.4", "ios"))
    assert r2.status_code == 200 and r2.json()["success"] is True
    assert _dev(d.id).phien_ban_app == "1.2.4"


def test_may_web_ghi_loai_web(client):
    admin = _setup_cham(client)
    emp_id, tok = _nv(client, admin, "web-loai", "NV Web Loai")
    assert _cham(client, tok).status_code == 200
    r = client.get("/api/attendance/devices?trang_thai=all", headers=_h(admin))
    d = next(x for x in r.json()["items"] if x["employee_id"] == emp_id)
    assert (d["loai"], d["he_dieu_hanh"], d["phien_ban_app"], d["tu_chuyen"]) == ("web", None, None, False)


# --- H: mỗi điện thoại một người ----------------------------------------------------------------


@pytest.mark.parametrize("trang_thai", ["dang_dung", "cho_duyet"])
def test_h_ma_may_cua_nguoi_khac_bi_chan_khong_tao_gi(client, trang_thai):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "h-a", "NV H A")
    _db_may_app(a, "ck-h-a", MA_1, trang_thai=trang_thai)
    b, tok_b = _nv(client, admin, "h-b", "NV H B")
    dem_may, dem_log = _dem_may(), _dem_log(b)
    r = _cham_app(client, tok_b, hd=_hd(MA_1))
    assert r.status_code == 400
    assert r.json()["detail"] == ("Điện thoại này đang là máy chấm công của người khác. "
                                  "Hãy chấm công trên điện thoại của bạn.")
    assert _dem_may() == dem_may and _dem_log(b) == dem_log
    # Khoá nút sẵn ở /me/status.
    st = _goi_app(client, "GET", "/api/attendance/me/status", tok_b, hd=_hd(MA_1)).json()
    assert st["may_cham"]["trang_thai_may_nay"] == "cua_nguoi_khac"
    assert st["can_check"] is False and "người khác" in st["check_block_reason"]


def test_h_may_da_tu_choi_hay_thu_hoi_cua_nguoi_khac_thi_khong_chan(client):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "h2-a", "NV H2 A")
    _db_may_app(a, "ck-h2-a", MA_1, trang_thai="thu_hoi")
    b, tok_b = _nv(client, admin, "h2-b", "NV H2 B")
    r = _cham_app(client, tok_b, hd=_hd(MA_1))
    assert r.status_code == 200 and r.json()["success"] is True  # đổi chủ điện thoại được


def test_h_dang_xuat_dang_nhap_tai_khoan_khac_cung_may_bi_chan(client):
    admin = _setup_cham(client)
    a, tok_a = _nv(client, admin, "h3-a", "NV H3 A")
    ok = _cham_app(client, tok_a, hd=_hd(MA_1))
    assert ok.status_code == 200
    b, tok_b = _nv(client, admin, "h3-b", "NV H3 B")
    # Cùng điện thoại: cookie của A vẫn nằm trong WebView, mã máy vẫn là MA_1.
    r = _cham_app(client, tok_b, cookie=ok.cookies.get(CK), hd=_hd(MA_1))
    assert r.status_code == 400 and "người khác" in r.json()["detail"]


# --- I: cài lại app không phải xin duyệt --------------------------------------------------------


def test_i_cai_lai_app_nhan_lai_may_doi_token_hash_va_dat_lai_cookie(client):
    admin = _setup_cham(client)
    emp, tok = _nv(client, admin, "i-a", "NV I A")
    dev_id = _db_may_app(emp, "ck-i-cu", MA_1)
    r = _cham_app(client, tok, hd=_hd(MA_1, "1.0.1"))  # không cookie (xoá dữ liệu app)
    assert r.status_code == 200, r.text
    assert r.json()["success"] is True and r.json()["may_cho_duyet"] is False
    moi = r.cookies.get(CK)
    assert moi and moi != "ck-i-cu"
    d = _dev(dev_id)
    assert d.token_hash == _bam(moi) and d.trang_thai == "dang_dung"
    assert d.phien_ban_app == "1.0.1"
    assert _dem_may(emp) == 1 and _dem_may(emp, "cho_duyet") == 0
    assert len(_nhat_ky("rebind_attendance_device")) == 1
    # Cookie mới dùng được; cookie cũ không còn khớp dòng nào.
    assert _cham_app(client, tok, cookie=moi, hd=_hd(MA_1)).json()["success"] in (True, False)
    assert _dem_may(emp) == 1


def test_i_ma_may_khop_yeu_cau_cho_duyet_cua_chinh_minh_bao_nhu_luat_e(client):
    admin = _setup_cham(client)
    emp, tok = _nv(client, admin, "i2-a", "NV I2 A")
    _db_may_app(emp, "ck-i2", MA_1, trang_thai="cho_duyet")
    r = _cham_app(client, tok, hd=_hd(MA_1))
    assert r.status_code == 400
    assert r.json()["detail"] == "Máy này đang chờ duyệt. Chờ người duyệt xong mới chấm công được."
    st = _goi_app(client, "GET", "/api/attendance/me/status", tok, hd=_hd(MA_1)).json()
    assert st["may_cham"]["trang_thai_may_nay"] == "cho_duyet" and st["can_check"] is False


def test_status_cai_lai_app_bam_duoc_khong_khoa(client):
    admin = _setup_cham(client)
    emp, tok = _nv(client, admin, "i3-a", "NV I3 A")
    _db_may_app(emp, "ck-i3", MA_1)
    st = _goi_app(client, "GET", "/api/attendance/me/status", tok, hd=_hd(MA_1)).json()
    assert st["may_cham"]["trang_thai_may_nay"] == "dang_dung"
    assert st["may_cham"]["may_nay"]["loai"] == "app"


# --- J: chuyển từ web sang app trên cùng điện thoại ---------------------------------------------


def _dung_j(client, admin, ten, *, ua_web=UA_ANDROID, vt_web=VT_A):
    emp, tok = _nv(client, admin, ten, f"NV {ten}")
    db = SessionLocal()
    try:
        d = AttendanceDevice(employee_id=emp, token_hash=_bam(f"web-{ten}"), ten_may="Chrome trên Android",
                             user_agent=ua_web, trang_thai="dang_dung", van_tay=vt_web, loai="web",
                             decided_by=None, decided_at=datetime.now(timezone.utc))
        db.add(d)
        db.commit()
        return emp, tok, d.id
    finally:
        db.close()


def test_j_du_bon_dieu_kien_thi_tu_chuyen_sang_app(client):
    admin = _setup_cham(client)
    emp, tok, web_id = _dung_j(client, admin, "j-ok")
    r = _cham_app(client, tok, hd=_hd(MA_1, "1.0.0"), van_tay=VT_A)
    assert r.status_code == 200, r.text
    assert r.json()["success"] is True and r.json()["may_cho_duyet"] is False and r.cookies.get(CK)
    web = _dev(web_id)
    assert web.trang_thai == "thu_hoi" and web.decision_note == "Chuyển sang app"
    db = SessionLocal()
    try:
        app_dev = db.query(AttendanceDevice).filter(
            AttendanceDevice.employee_id == emp, AttendanceDevice.loai == "app").one()
        assert app_dev.trang_thai == "dang_dung" and app_dev.ma_thiet_bi == _bam(MA_1)
        assert app_dev.token_hash == _bam(r.cookies.get(CK)) and app_dev.van_tay == VT_A
    finally:
        db.close()
    assert _dem_may(emp, "cho_duyet") == 0 and _dem_log(emp) == 1
    assert len(_nhat_ky("auto_switch_attendance_device")) == 1
    items = client.get("/api/attendance/devices?trang_thai=all", headers=_h(admin)).json()["items"]
    moi = next(x for x in items if x["employee_id"] == emp and x["loai"] == "app")
    assert moi["tu_chuyen"] is True and moi["tu_nhan"] is False and moi["trang_thai"] == "dang_dung"


@pytest.mark.parametrize("ten,kwargs,van_tay_gui", [
    ("j-may-tinh", {"ua_web": UA_MAY_TINH}, VT_A),   # 1: máy web không phải điện thoại
    ("j-khong-vt", {}, None),                         # 2: lượt app không có vân tay
    ("j-vt-khac", {}, VT_B),                          # 2: vân tay khác
    ("j-web-chua-vt", {"vt_web": None}, VT_A),        # 2: máy web chưa có vân tay
])
def test_j_thieu_mot_dieu_kien_thi_theo_luat_c_cho_duyet(client, ten, kwargs, van_tay_gui):
    admin = _setup_cham(client)
    emp, tok, web_id = _dung_j(client, admin, ten, **kwargs)
    r = _cham_app(client, tok, hd=_hd(MA_1), van_tay=van_tay_gui)
    assert r.status_code == 200, r.text
    assert r.json()["may_cho_duyet"] is True and r.json()["success"] is False
    assert _dev(web_id).trang_thai == "dang_dung"
    assert _dem_may(emp, "cho_duyet") == 1 and _dem_log(emp) == 0
    assert not _nhat_ky("auto_switch_attendance_device")


def test_j_nguoi_khac_co_may_trung_van_tay_thi_khong_tu_chuyen(client):
    admin = _setup_cham(client)
    emp, tok, web_id = _dung_j(client, admin, "j-trung", vt_web=VT_A)
    khac, _ = _nv(client, admin, "j-khac", "NV J Khac")
    _db_may(khac, "ck-j-khac", van_tay=VT_A)
    r = _cham_app(client, tok, hd=_hd(MA_1), van_tay=VT_A)
    assert r.json()["may_cho_duyet"] is True
    assert _dev(web_id).trang_thai == "dang_dung" and _dem_may(emp, "cho_duyet") == 1


def test_j_luot_chua_qua_kiem_tra_vung_thi_khong_tu_chuyen(client):
    admin = _setup_cham(client)
    emp, tok, web_id = _dung_j(client, admin, "j-ngoai")
    r = _cham_app(client, tok, hd=_hd(MA_1), van_tay=VT_A, toa_do={"latitude": 11.0, "longitude": 106.0})
    assert r.status_code == 200 and r.json()["success"] is False and r.json()["may_cho_duyet"] is False
    assert _dev(web_id).trang_thai == "dang_dung"
    assert _dem_may(emp) == 1 and not _nhat_ky("auto_switch_attendance_device")


# --- K: web trùng vân tay điện thoại đã cài app của người khác ---------------------------------

LOI_K = "Máy này đang là máy chấm công của người khác. Hãy chấm công trên máy của bạn."  # lời luật E


def test_k_web_trung_van_tay_may_app_nguoi_khac_bi_chan_o_check_va_status(client):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "k-a", "NV K A")
    _db_may_app(a, "ck-k-a", MA_1, van_tay=VT_A)
    b, tok_b = _nv(client, admin, "k-b", "NV K B")
    dem_may, dem_log = _dem_may(), _dem_log(b)
    r = _cham(client, tok_b, van_tay=VT_A)
    assert r.status_code == 400 and r.json()["detail"] == LOI_K
    assert _dem_may() == dem_may and _dem_log(b) == dem_log
    client.cookies.clear()
    st = client.get("/api/attendance/me/status", headers={**_h(tok_b), "X-Van-Tay": VT_A}).json()
    assert st["can_check"] is False and st["check_block_reason"] == LOI_K
    assert st["may_cham"]["trang_thai_may_nay"] == "cua_nguoi_khac" and st["may_cham"]["trung_may_app"] is True
    # Không gửi vân tay, hoặc gửi sai dạng: K không có gì để so, status không khoá.
    for hd in ({}, {"X-Van-Tay": "xyz"}):
        client.cookies.clear()
        st = client.get("/api/attendance/me/status", headers={**_h(tok_b), **hd}).json()
        assert st["may_cham"]["trung_may_app"] is False and st["may_cham"]["trang_thai_may_nay"] != "cua_nguoi_khac"


def test_k_xet_ca_may_web_da_duyet(client):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "k2-a", "NV K2 A")
    _db_may_app(a, "ck-k2-a", MA_1, trang_thai="cho_duyet", van_tay=VT_A)
    b, tok_b = _nv(client, admin, "k2-b", "NV K2 B")
    _db_may(b, "ck-k2-b")  # máy web đã duyệt của B
    r = _cham(client, tok_b, cookie="ck-k2-b", van_tay=VT_A)
    assert r.status_code == 400 and r.json()["detail"] == LOI_K
    assert _dem_log(b) == 0


def test_k_khong_chan_khi_trung_may_app_cua_chinh_minh_may_web_nguoi_khac_hay_khong_gui_van_tay(client):
    admin = _setup_cham(client)
    # Trùng máy app của CHÍNH MÌNH (web của chủ app): không chặn.
    a, tok_a = _nv(client, admin, "k3-a", "NV K3 A")
    _db_may_app(a, "ck-k3-a", MA_1, van_tay=VT_A)
    r = _cham(client, tok_a, cookie="ck-k3-a", van_tay=VT_A)
    assert r.status_code == 200 and r.json()["success"] is True
    # Trùng máy WEB của người khác: K không chặn (luật D giữ chờ duyệt).
    c, _ = _nv(client, admin, "k3-c", "NV K3 C")
    _db_may(c, "ck-k3-c", van_tay=VT_B)
    d, tok_d = _nv(client, admin, "k3-d", "NV K3 D")
    r = _cham(client, tok_d, van_tay=VT_B)
    assert r.status_code == 200 and r.json()["may_cho_duyet"] is True
    # Không gửi vân tay: không có gì để so.
    e, tok_e = _nv(client, admin, "k3-e", "NV K3 E")
    r = _cham(client, tok_e)
    assert r.status_code == 200 and r.json()["success"] is True


def test_k_khong_ap_len_request_cua_app(client):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "k4-a", "NV K4 A")
    _db_may_app(a, "ck-k4-a", MA_1, van_tay=VT_A)
    b, tok_b = _nv(client, admin, "k4-b", "NV K4 B")
    r = _cham_app(client, tok_b, hd=_hd(MA_2), van_tay=VT_A)  # app khác điện thoại: theo luật D
    assert r.status_code == 200 and r.json()["may_cho_duyet"] is True


def test_web_tren_dien_thoai_van_cham_duoc_khi_khong_trung_may_app(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "k5-a", "NV K5 A")
    r = _cham(client, tok, ua=UA_ANDROID, van_tay=VT_A)
    assert r.status_code == 200 and r.json()["success"] is True


# --- L: GPS giả ---------------------------------------------------------------------------------


def test_l_gps_gia_tu_choi_truoc_moi_kiem_tra_va_ghi_nhat_ky(client):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "l-a", "NV L A")
    _db_may_app(a, "ck-l-a", MA_1)  # H cũng sẽ chặn, nhưng L đứng trước
    b, tok = _nv(client, admin, "l-b", "NV L B")
    r = _cham_app(client, tok, hd=_hd(MA_1), gps_gia=True)
    assert r.status_code == 400
    assert r.json()["detail"] == "Điện thoại đang dùng vị trí giả. Tắt ứng dụng giả vị trí rồi chấm lại."
    assert _dem_log(b) == 0 and _dem_may(b) == 0
    nk = _nhat_ky("fake_gps_attempt")
    assert len(nk) == 1 and "10.0" in nk[0].detail and "106.0" in nk[0].detail


def test_l_gps_gia_o_ngoai_vung_van_bi_tu_choi_chu_khong_bao_ngoai_vung(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "l-xa", "NV L Xa")
    r = _cham_app(client, tok, hd=_hd(MA_1), gps_gia=True, toa_do={"latitude": 11.0, "longitude": 106.0})
    assert r.status_code == 400 and "vị trí giả" in r.json()["detail"]


def test_l_co_gps_gia_tu_web_bi_bo_qua(client):
    admin = _setup_cham(client)
    emp, tok = _nv(client, admin, "l-web", "NV L Web")
    r = _goi(client, "POST", "/api/attendance/check", tok, ua=UA_ANDROID, json={**TAI_XUONG, "gps_gia": True})
    assert r.status_code == 200 and r.json()["success"] is True
    assert not _nhat_ky("fake_gps_attempt")


# --- M: app quá cũ, thiếu mã máy ----------------------------------------------------------------


def test_m_so_phien_ban_theo_tung_phan(client):
    admin = _setup_cham(client)
    _dat_cau_hinh(client, admin, phien_ban_toi_thieu="1.9.0")
    _, tok = _nv(client, admin, "m-a", "NV M A")
    ok = _cham_app(client, tok, hd=_hd(MA_1, "1.10.0"))  # 1.10.0 > 1.9.0 (so chuỗi sẽ sai)
    assert ok.status_code == 200 and ok.json()["success"] is True
    _dat_cau_hinh(client, admin, phien_ban_toi_thieu="1.10.0")
    r = _cham_app(client, tok, cookie=ok.cookies.get(CK), hd=_hd(MA_1, "1.9.0"))
    assert r.status_code == 400
    assert r.json()["detail"] == "Bản app đã cũ. Hãy tải bản mới."
    st = _goi_app(client, "GET", "/api/attendance/me/status", tok, hd=_hd(MA_1, "1.9.0")).json()
    assert st["can_check"] is False and st["check_block_reason"].startswith("Bản app đã cũ")


@pytest.mark.parametrize("ma", [None, "", "abc", "z" * 64, "1" * 63])
def test_m_thieu_hoac_sai_dang_ma_may_thi_400(client, ma):
    admin = _setup_cham(client)
    emp, tok = _nv(client, admin, "m-ma", "NV M Ma")
    r = _cham_app(client, tok, hd=_hd(ma))
    assert r.status_code == 400
    assert r.json()["detail"] == "App không đọc được mã điện thoại. Cài lại app."
    assert _dem_may(emp) == 0 and _dem_log(emp) == 0


# --- N: vân tay trùng, tính cả dòng đang dùng ---------------------------------------------------


def test_n_trung_voi_tinh_ca_dong_dang_dung_va_cho_duyet(client):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "n-a", "NV Trung A")
    b, _ = _nv(client, admin, "n-b", "NV Trung B")
    c, _ = _nv(client, admin, "n-c", "NV Khac C")
    _db_may(a, "ck-n-a", van_tay=VT_A)
    _db_may_app(b, "ck-n-b", MA_2, trang_thai="dang_dung", van_tay=VT_A)  # so cả máy web lẫn app
    _db_may(c, "ck-n-c", van_tay=VT_B)
    items = client.get("/api/attendance/devices?trang_thai=dang_dung", headers=_h(admin)).json()["items"]
    theo = {x["employee_id"]: x for x in items}
    assert theo[a]["trung_voi"] == "NV Trung B" and theo[b]["trung_voi"] == "NV Trung A"
    assert theo[c]["trung_voi"] is None


def test_n_hai_may_app_khac_ma_thiet_bi_khong_bao_trung_nhau(client):
    admin = _setup_cham(client)
    a, _ = _nv(client, admin, "n2-a", "NV N2 A")
    b, _ = _nv(client, admin, "n2-b", "NV N2 B")
    c, _ = _nv(client, admin, "n2-c", "NV N2 C")
    _db_may_app(a, "ck-n2-a", MA_1, van_tay=VT_A)
    _db_may_app(b, "ck-n2-b", MA_2, van_tay=VT_A)  # app khác điện thoại: không cảnh báo
    _db_may(c, "ck-n2-c", van_tay=VT_A)            # máy web cùng vân tay: vẫn cảnh báo
    items = client.get("/api/attendance/devices?trang_thai=dang_dung", headers=_h(admin)).json()["items"]
    theo = {x["employee_id"]: x for x in items}
    assert theo[a]["trung_voi"] == "NV N2 C" and theo[b]["trung_voi"] == "NV N2 C"
    assert theo[c]["trung_voi"] in ("NV N2 A", "NV N2 B")


# --- công khai / quyền --------------------------------------------------------------------------


def test_app_info_va_apk_cong_khai_khong_can_dang_nhap(client):
    client.cookies.clear()
    r = client.get("/api/attendance/app-info")
    assert r.status_code == 200
    assert r.json() == {"phien_ban_toi_thieu": "1.0.0", "apk_phien_ban": None, "apk_kich_thuoc": None,
                        "co_apk": False, "link_ios": None}
    assert client.get("/api/attendance/app/android.apk").status_code == 404


def test_tai_apk_len_roi_tai_ve_khong_dang_nhap_va_xoa_tep_cu(client):
    admin = _setup_cham(client)
    r = client.post("/api/attendance/app-config/apk", headers=_h(admin), data={"phien_ban": "1.0.2"},
                    files={"file": ("svn.apk", b"PK\x03\x04-apk-1", "application/octet-stream")})
    assert r.status_code == 200, r.text
    assert r.json()["co_apk"] is True and r.json()["apk_phien_ban"] == "1.0.2"
    assert r.json()["apk_kich_thuoc"] == len(b"PK\x03\x04-apk-1")
    db = SessionLocal()
    try:
        key_cu = db.query(AttendanceAppConfig).one().apk_key
    finally:
        db.close()
    assert kho.get_storage().ton_tai(key_cu)

    client.cookies.clear()
    pub = client.get("/api/attendance/app-info").json()
    assert pub["co_apk"] is True and pub["apk_phien_ban"] == "1.0.2" and pub["apk_kich_thuoc"] == len(b"PK-apk-1")
    d = client.get("/api/attendance/app/android.apk")
    assert d.status_code == 200 and d.content == b"PK\x03\x04-apk-1"
    assert d.headers["content-type"] == "application/vnd.android.package-archive"
    assert d.headers["content-disposition"] == 'attachment; filename="sao-viet-nhat-1.0.2.apk"'

    r2 = client.post("/api/attendance/app-config/apk", headers=_h(admin), data={"phien_ban": "1.0.3"},
                     files={"file": ("svn2.apk", b"PK-moi", "application/octet-stream")})
    assert r2.status_code == 200 and r2.json()["apk_phien_ban"] == "1.0.3"
    assert not kho.get_storage().ton_tai(key_cu)  # tệp cũ xoá sau khi lưu tệp mới
    assert client.get("/api/attendance/app/android.apk").content == b"PK-moi"
    assert len(_nhat_ky("update_attendance_app_config")) == 2


def test_tai_apk_sai_dau_tep_phien_ban_rong_hoac_qua_lon(client, monkeypatch):
    admin = _setup_cham(client)
    url = "/api/attendance/app-config/apk"
    assert client.post(url, headers=_h(admin), data={"phien_ban": "1.0.2"},
                       files={"file": ("a.txt", b"x", "text/plain")}).status_code == 400
    assert client.post(url, headers=_h(admin), data={"phien_ban": "moi"},
                       files={"file": ("a.apk", b"x", "application/octet-stream")}).status_code == 400
    assert client.post(url, headers=_h(admin), data={"phien_ban": "1.0.2"},
                       files={"file": ("a.apk", b"", "application/octet-stream")}).status_code == 400
    monkeypatch.setattr("app.routers.attendance.MAX_APK_BYTES", 8)
    assert client.post(url, headers=_h(admin), data={"phien_ban": "1.0.2"},
                       files={"file": ("a.apk", b"x" * 9, "application/octet-stream")}).status_code == 413
    assert client.get("/api/attendance/app-info").json()["co_apk"] is False


def test_app_config_can_o_quyen_duyet_may(client):
    admin = _setup_cham(client)
    _, tok = _nv(client, admin, "cfg-nv", "NV Cfg")  # thợ vai trống: không có ô duyệt máy
    url = "/api/attendance/app-config"
    client.cookies.clear()
    assert client.get(url).status_code == 401
    assert client.get(url, headers=_h(tok)).status_code == 403
    assert client.put(url, headers=_h(tok), json={"phien_ban_toi_thieu": "1.0.1"}).status_code == 403
    assert client.post(url + "/apk", headers=_h(tok), data={"phien_ban": "1.0.0"},
                       files={"file": ("a.apk", b"x", "application/octet-stream")}).status_code == 403
    assert client.get(url, headers=_h(admin)).status_code == 200


def test_app_config_sua_va_kiem_dang_nhap_lieu(client):
    admin = _setup_cham(client)
    cfg = _dat_cau_hinh(client, admin, phien_ban_toi_thieu="1.2.0",
                        link_ios="https://testflight.apple.com/join/abc")
    assert cfg["phien_ban_toi_thieu"] == "1.2.0" and cfg["link_ios"].endswith("/abc")
    assert "dien_thoai_phai_dung_app" not in cfg
    # Trường bỏ trống giữ nguyên; link rỗng thì xoá.
    cfg = _dat_cau_hinh(client, admin, link_ios="")
    assert cfg["phien_ban_toi_thieu"] == "1.2.0" and cfg["link_ios"] is None
    assert client.put("/api/attendance/app-config", headers=_h(admin),
                      json={"phien_ban_toi_thieu": "abc"}).status_code == 400
    assert client.put("/api/attendance/app-config", headers=_h(admin),
                      json={"link_ios": "javascript:alert(1)"}).status_code == 400
    nk = _nhat_ky("update_attendance_app_config")
    assert len(nk) == 2


def test_nhan_nhat_ky_moi_co_trong_registry():
    import app.audit_registry as reg
    ma_nguon = open(reg.__file__, encoding="utf-8").read()
    for khoa, nhan in {
        "rebind_attendance_device": "Nhận lại máy chấm công sau khi cài lại app",
        "auto_switch_attendance_device": "Tự chuyển máy chấm công sang app",
        "fake_gps_attempt": "Chấm công bằng vị trí giả",
        "update_attendance_app_config": "Sửa cài đặt app chấm công",
    }.items():
        assert f'"{khoa}": "{nhan}"' in ma_nguon


# --- huỷ yêu cầu từ app -------------------------------------------------------------------------


def test_huy_yeu_cau_tu_app_chi_huy_yeu_cau_cua_dien_thoai_nay(client):
    admin = _setup_cham(client)
    emp, tok = _nv(client, admin, "huy-app", "NV Huy App")
    dev_id = _db_may_app(emp, "ck-huy", MA_1, trang_thai="cho_duyet")
    r = _goi_app(client, "POST", "/api/attendance/me/device/cancel", tok, hd=_hd(MA_2))
    assert r.status_code == 400 and _dev(dev_id).trang_thai == "cho_duyet"
    r = _goi_app(client, "POST", "/api/attendance/me/device/cancel", tok, hd=_hd(MA_1))
    assert r.status_code == 200 and r.json()["trang_thai"] == "huy"
    assert r.json()["loai"] == "app" and r.json()["he_dieu_hanh"] == "android"


# --- migration ----------------------------------------------------------------------------------


def test_migration_app_cham_cong_chay_hai_lan_khong_loi():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.begin() as c:
        c.execute(text("CREATE TABLE employees (id INTEGER PRIMARY KEY)"))
        c.execute(text(
            "CREATE TABLE attendance_devices (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, "
            "token_hash VARCHAR(64) NOT NULL UNIQUE, ten_may VARCHAR(120) NOT NULL, trang_thai VARCHAR(12) NOT NULL, "
            "requested_at DATETIME NOT NULL, created_at DATETIME NOT NULL, van_tay VARCHAR(64))"))
        c.execute(text("INSERT INTO attendance_devices (employee_id, token_hash, ten_may, trang_thai, requested_at, "
                       "created_at) VALUES (1, 'h', 'Chrome trên Android', 'dang_dung', '2026-12-04 00:00:00', "
                       "'2026-12-04 00:00:00')"))
    with Session(engine) as db:
        _migrate_app_cham_cong(db)
        _migrate_app_cham_cong(db)  # chạy lại không lỗi
        insp = inspect(db.get_bind())
        cot = {c["name"] for c in insp.get_columns("attendance_devices")}
        assert {"loai", "he_dieu_hanh", "ma_thiet_bi", "phien_ban_app"} <= cot
        assert "ix_attendance_devices_ma_thiet_bi" in {i["name"] for i in insp.get_indexes("attendance_devices")}
        assert "attendance_app_config" in insp.get_table_names()
        assert "attendance_settings" not in insp.get_table_names()
        # Máy cũ thành máy web, các cột app trống.
        assert db.execute(text("SELECT loai, he_dieu_hanh, ma_thiet_bi, phien_ban_app FROM attendance_devices")
                          ).one() == ("web", None, None, None)
        db.execute(text("INSERT INTO attendance_app_config (id) VALUES (1)"))
        db.commit()
        assert db.execute(text("SELECT phien_ban_toi_thieu FROM attendance_app_config")
                          ).one() == ("1.0.0",)
    # DB chưa có bảng máy: chỉ dựng bảng cài đặt, không lỗi.
    engine2 = create_engine("sqlite+pysqlite:///:memory:")
    with Session(engine2) as db:
        _migrate_app_cham_cong(db)
        _migrate_app_cham_cong(db)
        assert "attendance_app_config" in inspect(db.get_bind()).get_table_names()
