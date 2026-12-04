"""Máy chấm công — chặn chấm công hộ (spec 2026-12-04-may-cham-cong-design).

Lượt chấm GPS chỉ nhận từ trình duyệt đã được duyệt, nhận diện bằng cookie HttpOnly `cham_cong_may`
(mã ngẫu nhiên 32 byte, DB chỉ giữ SHA-256). Luật nằm ở đây; truy vấn DB nằm ở `AttendanceRepository`.
`AttendanceService` giữ một `MayChamCong` (thuộc tính `may`) để `check`/`preview`/`my_status` áp luật 6.
"""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timezone

from ..models.attendance import (
    DEV_CHO_DUYET,
    DEV_DANG_DUNG,
    DEV_HUY,
    DEV_THU_HOI,
    DEV_TU_CHOI,
)

COOKIE_MAY = "cham_cong_may"
COOKIE_PATH = "/api/attendance"
COOKIE_MAX_AGE = 400 * 24 * 3600

TRANG_THAI_LOC = ("cho_duyet", "dang_dung", "all")


def bam_ma(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def sinh_ma() -> str:
    return secrets.token_urlsafe(32)


def ten_may_tu_ua(ua: str | None) -> str:
    """"Chrome trên Android", "Safari trên iPhone"… đọc từ User-Agent; không nhận ra thì
    "Trình duyệt không rõ". Thứ tự kiểm quan trọng: Cốc Cốc/Edge/Zalo đều giả danh Chrome."""
    s = ua or ""
    low = s.lower()
    if "zalo" in low:
        trinh_duyet = "Zalo"
    elif "coc_coc" in low or "coccoc" in low:
        trinh_duyet = "Cốc Cốc"
    elif "edg/" in low or "edga/" in low or "edgios/" in low or "edge/" in low:
        trinh_duyet = "Edge"
    elif "opr/" in low or "opera" in low:
        trinh_duyet = "Opera"
    elif "samsungbrowser" in low:
        trinh_duyet = "Samsung Internet"
    elif "firefox/" in low or "fxios" in low:
        trinh_duyet = "Firefox"
    elif "crios" in low or "chrome/" in low:
        trinh_duyet = "Chrome"
    elif "safari/" in low:
        trinh_duyet = "Safari"
    else:
        return "Trình duyệt không rõ"
    if "android" in low:
        he = "Android"
    elif "iphone" in low:
        he = "iPhone"
    elif "ipad" in low:
        he = "iPad"
    elif "windows" in low:
        he = "Windows"
    elif "macintosh" in low or "mac os x" in low:
        he = "Mac"
    elif "cros" in low:
        he = "ChromeOS"
    elif "linux" in low:
        he = "Linux"
    else:
        he = None
    return f"{trinh_duyet} trên {he}" if he else trinh_duyet


def _now() -> datetime:
    return datetime.now(timezone.utc)


class MayChamCong:
    def __init__(self, svc) -> None:
        # `svc` là AttendanceService: dùng lại kho dữ liệu, phạm vi, nhật ký và các lỗi chung.
        self.svc = svc
        self.repo = svc.attendance
        self.employees = svc.employees
        self.audit = svc.audit

    # --- công tắc ------------------------------------------------------------

    def bat_buoc(self) -> bool:
        row = self.repo.get_setting()
        return bool(row.bat_buoc_may_cham) if row is not None else False

    def dat_bat_buoc(self, *, actor, value: bool) -> bool:
        truoc = self.bat_buoc()
        self.repo.save_setting(bat_buoc_may_cham=bool(value), updated_by=actor.id, updated_at=_now())
        self.audit.create(actor_user_id=actor.id, action="update_attendance_device_settings",
                          target="attendance_settings:1",
                          detail=f"{'Bật' if value else 'Tắt'} chỉ chấm trên máy đã duyệt "
                                 f"(trước đó: {'bật' if truoc else 'tắt'})")
        return bool(value)

    # --- trạng thái của trình duyệt hiện tại --------------------------------------

    def _may_cua(self, emp, token: str | None):
        """(máy khớp cookie hoặc None, máy đang dùng của `emp` hoặc None)."""
        dev = self.repo.get_device_by_hash(bam_ma(token)) if token else None
        dang = self.repo.devices_of_employee(emp.id, DEV_DANG_DUNG)
        return dev, (dang[0] if dang else None)

    @staticmethod
    def phan_loai(emp, dev) -> str:
        """`trang_thai_may_nay` của trình duyệt này đối với `emp`."""
        if dev is None:
            return "chua_dang_ky"
        if dev.employee_id != emp.id:
            return ("cua_nguoi_khac" if dev.trang_thai in (DEV_CHO_DUYET, DEV_DANG_DUNG)
                    else "chua_dang_ky")
        return "chua_dang_ky" if dev.trang_thai == DEV_HUY else dev.trang_thai

    def ly_do_chan(self, trang_thai: str, dev, dang) -> str:
        if trang_thai == DEV_CHO_DUYET:
            return "Máy này đang chờ duyệt. Chờ người duyệt xong mới chấm công được."
        if trang_thai == DEV_TU_CHOI:
            return (f"Máy này bị từ chối: {dev.decision_note}. Bạn có thể đăng ký lại."
                    if dev.decision_note else "Máy này bị từ chối. Bạn có thể đăng ký lại.")
        if trang_thai == DEV_THU_HOI:
            return "Máy này đã bị thu hồi. Bạn cần đăng ký lại và chờ duyệt."
        if dang is not None:
            return (f"Máy này không phải máy chấm công của bạn. "
                    f"Máy chấm công của bạn là \"{dang.ten_may}\".")
        if trang_thai == "cua_nguoi_khac":
            return "Máy này đang là máy chấm công của người khác. Hãy chấm công trên máy của bạn."
        return "Bạn chưa có máy chấm công. Hãy đăng ký máy này và chờ duyệt trước khi chấm công."

    def kiem_cho_cham(self, emp, token: str | None):
        """Áp luật 6. Trả máy hợp lệ (cookie khớp máy `dang_dung` của chính `emp`) hoặc None.
        Công tắc bật mà không hợp lệ ⇒ ném lỗi kèm lời giải thích theo trạng thái."""
        dev, dang = self._may_cua(emp, token)
        hop_le = (dev is not None and dev.employee_id == emp.id and dev.trang_thai == DEV_DANG_DUNG)
        if hop_le:
            return dev
        if self.bat_buoc():
            tt = self.phan_loai(emp, dev)
            raise self.svc_loi(self.ly_do_chan(tt, dev, dang))
        return None

    def svc_loi(self, msg: str) -> Exception:
        from .attendance_service import AttendanceValidationError
        return AttendanceValidationError(msg)

    def ghi_nhan_dung(self, dev) -> None:
        self.repo.update_device(dev, last_used_at=_now())

    def trang_thai_cho_man(self, emp, token: str | None) -> dict:
        """Khối `may_cham` của GET /me/status + lý do chặn (None nếu không chặn)."""
        dev, dang = self._may_cua(emp, token)
        tt = self.phan_loai(emp, dev)
        bat = self.bat_buoc()
        cua_minh = dev if (dev is not None and dev.employee_id == emp.id) else None
        out = {
            "trang_thai_may_nay": tt,
            "may_nay": self.out(cua_minh, emp) if cua_minh is not None else None,
            "may_dang_dung": self.out(dang, emp) if dang is not None else None,
            "bat_buoc": bat,
        }
        ly_do = None
        if bat and tt != DEV_DANG_DUNG:
            ly_do = self.ly_do_chan(tt, dev, dang)
        return {"may_cham": out, "ly_do_chan": ly_do}

    # --- đăng ký / huỷ (nhân viên) ---------------------------------------------

    def dang_ky(self, *, user, token: str | None, user_agent: str | None):
        """Trả `(máy, mã để đặt cookie)`. Lỗi 409 khi trình duyệt là máy của người khác."""
        from .attendance_service import AttendanceConflict
        emp = self.svc._employee_for_user(user)
        dev = self.repo.get_device_by_hash(bam_ma(token)) if token else None
        if dev is not None and dev.trang_thai in (DEV_CHO_DUYET, DEV_DANG_DUNG):
            if dev.employee_id != emp.id:
                chu = self.employees.get_by_id(dev.employee_id)
                ten = chu.full_name if chu is not None else "người khác"
                raise AttendanceConflict(
                    f"Máy này đang là máy chấm công của {ten}. Mỗi máy chỉ chấm cho một người.")
            return dev, token
        ua = (user_agent or "").strip()
        # Đã có yêu cầu chờ duyệt ở máy khác ⇒ huỷ nó, giữ đúng một yêu cầu chờ.
        for cu in self.repo.devices_of_employee(emp.id, DEV_CHO_DUYET):
            self.repo.update_device(cu, trang_thai=DEV_HUY)
        ma = sinh_ma()
        moi = self.repo.create_device(
            employee_id=emp.id, token_hash=bam_ma(ma), ten_may=ten_may_tu_ua(ua),
            user_agent=ua[:400] or None, trang_thai=DEV_CHO_DUYET, requested_at=_now())
        self.audit.create(actor_user_id=user.id, action="register_attendance_device",
                          target=f"attendance_device:{moi.id}",
                          detail=f"{emp.code} {moi.ten_may}")
        return moi, ma

    def huy_yeu_cau(self, *, user):
        from .attendance_service import AttendanceValidationError
        emp = self.svc._employee_for_user(user)
        cho = self.repo.devices_of_employee(emp.id, DEV_CHO_DUYET)
        if not cho:
            raise AttendanceValidationError("Bạn không có yêu cầu máy chấm công nào đang chờ duyệt.")
        dev = self.repo.update_device(cho[0], trang_thai=DEV_HUY)
        self.audit.create(actor_user_id=user.id, action="cancel_attendance_device",
                          target=f"attendance_device:{dev.id}", detail=f"{emp.code} {dev.ten_may}")
        return dev, emp

    # --- người duyệt -------------------------------------------------------------

    def _lay_trong_pham_vi(self, device_id: int, scope, actor):
        from .attendance_service import AttendanceNotFound
        dev = self.repo.get_device(device_id)
        if dev is None:
            raise AttendanceNotFound("Không tìm thấy máy chấm công.")
        emp = self.svc._employee_in_scope(dev.employee_id, scope, actor)
        return dev, emp

    def duyet(self, *, actor, scope, device_id: int):
        from .attendance_service import AttendanceValidationError
        dev, emp = self._lay_trong_pham_vi(device_id, scope, actor)
        if dev.trang_thai != DEV_CHO_DUYET:
            raise AttendanceValidationError("Yêu cầu đã được xử lý.")
        now = _now()
        cu = []
        for c in self.repo.devices_of_employee(emp.id, DEV_DANG_DUNG):
            self.repo.update_device(c, trang_thai=DEV_THU_HOI, revoked_by=actor.id, revoked_at=now,
                                    decision_note="Đổi sang máy mới")
            cu.append(c.ten_may)
        dev = self.repo.update_device(dev, trang_thai=DEV_DANG_DUNG, decided_by=actor.id,
                                      decided_at=now, decision_note=None)
        self.audit.create(actor_user_id=actor.id, action="approve_attendance_device",
                          target=f"attendance_device:{dev.id}",
                          detail=f"{emp.code} {dev.ten_may}" + (f" (thu hồi {cu[0]})" if cu else ""))
        return dev, emp

    def tu_choi(self, *, actor, scope, device_id: int, note: str):
        from .attendance_service import AttendanceValidationError
        dev, emp = self._lay_trong_pham_vi(device_id, scope, actor)
        if dev.trang_thai != DEV_CHO_DUYET:
            raise AttendanceValidationError("Yêu cầu đã được xử lý.")
        note = (note or "").strip()
        if not note:
            raise AttendanceValidationError("Phải ghi lý do từ chối.")
        dev = self.repo.update_device(dev, trang_thai=DEV_TU_CHOI, decided_by=actor.id,
                                      decided_at=_now(), decision_note=note[:500])
        self.audit.create(actor_user_id=actor.id, action="reject_attendance_device",
                          target=f"attendance_device:{dev.id}",
                          detail=f"{emp.code} {dev.ten_may} · {note}")
        return dev, emp

    def thu_hoi(self, *, actor, scope, device_id: int, note: str | None):
        from .attendance_service import AttendanceValidationError
        dev, emp = self._lay_trong_pham_vi(device_id, scope, actor)
        if dev.trang_thai != DEV_DANG_DUNG:
            raise AttendanceValidationError("Chỉ thu hồi được máy đang dùng.")
        note = (note or "").strip() or None
        dev = self.repo.update_device(dev, trang_thai=DEV_THU_HOI, revoked_by=actor.id,
                                      revoked_at=_now(), decision_note=note[:500] if note else None)
        self.audit.create(actor_user_id=actor.id, action="revoke_attendance_device",
                          target=f"attendance_device:{dev.id}",
                          detail=f"{emp.code} {dev.ten_may}" + (f" · {note}" if note else ""))
        return dev, emp

    def danh_sach(self, *, scope, actor, trang_thai: str | None, q: str | None,
                  page: int, size: int):
        allowed = self.svc._allowed_employee_ids(scope, actor)
        rows, total, dem = self.repo.loc_devices(
            trang_thai=None if trang_thai in (None, "all") else trang_thai,
            employee_ids=allowed, q=q, limit=size, offset=max(0, (page - 1) * size))
        nguoi = self.employees.map_by_user_ids({d.decided_by for d, _, _ in rows if d.decided_by})
        dang_theo_nv: dict[int, str | None] = {}
        items = []
        for d, e, phong in rows:
            if e.id not in dang_theo_nv:
                dang = self.repo.devices_of_employee(e.id, DEV_DANG_DUNG)
                dang_theo_nv[e.id] = dang[0].ten_may if dang else None
            ten_duyet = nguoi[d.decided_by].full_name if d.decided_by in nguoi else None
            o = self.out(d, e, phong=phong, ten_nguoi_duyet=ten_duyet)
            # Chỉ có nghĩa ở dòng chờ duyệt: "đổi máy" khi người đó đang có máy khác.
            o["may_dang_dung_cu"] = dang_theo_nv[e.id] if d.trang_thai == DEV_CHO_DUYET else None
            items.append(o)
        return items, total, dem

    def dem_cho_duyet(self, *, scope, actor) -> int:
        return self.repo.count_devices_cho_duyet(employee_ids=self.svc._allowed_employee_ids(scope, actor))

    def ket_qua(self, dev, emp) -> dict:
        """Một dòng đầy đủ (cả tên phòng, người duyệt) cho phản hồi duyệt/từ chối/thu hồi/đăng ký."""
        ten_duyet = None
        if dev.decided_by:
            nd = self.employees.get_by_user_id(dev.decided_by)
            ten_duyet = nd.full_name if nd is not None else None
        phong = self.repo.ten_phong(emp.department_id) if emp is not None else None
        return self.out(dev, emp, phong=phong, ten_nguoi_duyet=ten_duyet)

    @staticmethod
    def out(dev, emp=None, *, phong: str | None = None, ten_nguoi_duyet: str | None = None) -> dict:
        return {
            "id": dev.id, "employee_id": dev.employee_id,
            "ten_nhan_vien": getattr(emp, "full_name", None),
            "ma_nhan_vien": getattr(emp, "code", None),
            "phong_ban": phong,
            "ten_may": dev.ten_may, "trang_thai": dev.trang_thai,
            "requested_at": dev.requested_at,
            "decided_by_name": ten_nguoi_duyet, "decided_at": dev.decided_at,
            "decision_note": dev.decision_note, "last_used_at": dev.last_used_at,
            "may_dang_dung_cu": None,
        }
