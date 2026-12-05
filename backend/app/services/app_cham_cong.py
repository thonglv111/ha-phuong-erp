"""App chấm công (Android + iPhone) — phần máy chủ (spec 2026-12-05-app-cham-cong-design, luật H–N).

Gồm: đọc ba header của app (`X-Ma-Thiet-Bi`, `X-He-Dieu-Hanh`, `X-App-Phien-Ban`), so phiên bản theo
từng phần x.y.z, nhận biết User-Agent điện thoại, và `CauHinhApp` — cài đặt một dòng (công tắc K,
phiên bản tối thiểu, link iPhone, tệp APK). Luật kiểm lượt chấm nằm ở `may_cham_cong.py`; truy vấn DB
nằm ở `AttendanceRepository`.
"""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from types import SimpleNamespace

from ..phan_he import APP_DIEN_THOAI, tat
from ..storage import StorageFileNotFound, get_storage, make_key

MAX_APK_BYTES = 100 * 1024 * 1024
MIME_APK = "application/vnd.android.package-archive"
PHIEN_BAN_MAC_DINH = "1.0.0"
TRANG_TAI_APP = "#tai-app"

# Luật K: máy chủ nhận ra điện thoại / máy tính bảng bằng User-Agent.
_RE_UA_DIEN_THOAI = re.compile(r"Android|iPhone|iPad|iPod|Mobile", re.IGNORECASE)
_RE_MA_THIET_BI = re.compile(r"^[0-9a-fA-F]{64}$")
_RE_PHIEN_BAN_HOP_LE = re.compile(r"^\d{1,5}(\.\d{1,5}){1,3}$")


def _bam(ma: str) -> str:
    # Trùng `may_cham_cong.bam_ma` (SHA-256 hex); viết lại ở đây để tránh import vòng.
    return hashlib.sha256(ma.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class ThongTinApp:
    """Một request từ app. `ma` là mã điện thoại ĐÃ băm (None = thiếu hoặc sai dạng header)."""

    ma: str | None
    he_dieu_hanh: str | None
    phien_ban: str


def doc_thong_tin_app(headers) -> ThongTinApp | None:
    """Có `X-App-Phien-Ban` thì request được coi là từ app (None = từ web). `X-Ma-Thiet-Bi` đúng 64
    hex mới nhận, sai dạng coi như thiếu."""
    if tat(APP_DIEN_THOAI):  # phân hệ tắt: header app bị bỏ qua như request web thường
        return None
    pb = (headers.get("x-app-phien-ban") or "").strip()
    if not pb:
        return None
    raw = (headers.get("x-ma-thiet-bi") or "").strip()
    ma = _bam(raw.lower()) if _RE_MA_THIET_BI.match(raw) else None
    he = (headers.get("x-he-dieu-hanh") or "").strip().lower()
    return ThongTinApp(ma=ma, he_dieu_hanh=he if he in ("android", "ios") else None, phien_ban=pb[:20])


def doc_van_tay_header(headers) -> str | None:
    """`X-Van-Tay` của web ở GET /me/status (luật K): đúng 64 hex mới nhận, sai dạng coi như không có."""
    if tat(APP_DIEN_THOAI):
        return None
    raw = (headers.get("x-van-tay") or "").strip()
    return raw.lower() if _RE_MA_THIET_BI.match(raw) else None


def phien_ban_hop_le(s: str | None) -> bool:
    return bool(s) and bool(_RE_PHIEN_BAN_HOP_LE.match(s.strip()))


def phien_ban_tuple(s: str | None) -> tuple[int, ...]:
    """"1.10.0" → (1, 10, 0). Mỗi phần lấy các chữ số đứng đầu ("3-beta" → 3); phần không có chữ số
    hoặc chuỗi rỗng → 0. So bằng tuple số, KHÔNG so chuỗi ("1.10.0" > "1.9.0")."""
    out: list[int] = []
    for phan in (s or "").strip().split("."):
        m = re.match(r"\d+", phan.strip())
        out.append(int(m.group()) if m else 0)
    return tuple(out) or (0,)


def phien_ban_nho_hon(a: str | None, b: str | None) -> bool:
    ta, tb = phien_ban_tuple(a), phien_ban_tuple(b)
    n = max(len(ta), len(tb))
    return ta + (0,) * (n - len(ta)) < tb + (0,) * (n - len(tb))


def la_ua_dien_thoai(ua: str | None) -> bool:
    return bool(_RE_UA_DIEN_THOAI.search(ua or ""))


class CauHinhApp:
    """Cài đặt app chấm công (bảng `attendance_app_config`, một dòng)."""

    def __init__(self, svc) -> None:
        self.svc = svc
        self.repo = svc.attendance
        self.audit = svc.audit

    def hien_tai(self):
        """Dòng cài đặt, hoặc giá trị mặc định (công tắc tắt, phiên bản tối thiểu 1.0.0) khi chưa lưu."""
        row = self.repo.lay_cau_hinh_app()
        if row is not None:
            return row
        return SimpleNamespace(
            phien_ban_toi_thieu=PHIEN_BAN_MAC_DINH, apk_key=None,
            apk_phien_ban=None, apk_ten_tep=None, apk_kich_thuoc=None, link_ios=None,
            updated_by=None, updated_at=None)

    def thong_tin_cong_khai(self) -> dict:
        """Cho `GET /app-info` (không cần đăng nhập): chỉ những gì trang Tải app cần."""
        c = self.hien_tai()
        return {
            "phien_ban_toi_thieu": c.phien_ban_toi_thieu,
            "apk_phien_ban": c.apk_phien_ban,
            "apk_kich_thuoc": c.apk_kich_thuoc,
            "co_apk": bool(c.apk_key),
            "link_ios": c.link_ios,
        }

    def doc(self) -> dict:
        c = self.hien_tai()
        return {
            "phien_ban_toi_thieu": c.phien_ban_toi_thieu,
            "link_ios": c.link_ios,
            "co_apk": bool(c.apk_key),
            "apk_phien_ban": c.apk_phien_ban,
            "apk_ten_tep": c.apk_ten_tep,
            "apk_kich_thuoc": c.apk_kich_thuoc,
            "updated_at": c.updated_at,
        }

    def sua(self, *, actor, phien_ban_toi_thieu: str | None = None, link_ios: str | None = None) -> dict:
        """Trường nào None thì giữ nguyên; `link_ios` rỗng ("") thì xoá link."""
        from .attendance_service import AttendanceValidationError
        cu = self.hien_tai()
        fields: dict = {}
        ghi: list[str] = []
        if phien_ban_toi_thieu is not None:
            pb = phien_ban_toi_thieu.strip()
            if not phien_ban_hop_le(pb):
                raise AttendanceValidationError("Phiên bản tối thiểu phải có dạng số như 1.0.2.")
            if pb != cu.phien_ban_toi_thieu:
                fields["phien_ban_toi_thieu"] = pb
                ghi.append(f"Phiên bản tối thiểu: {pb}")
        if link_ios is not None:
            link = link_ios.strip()
            if link and (len(link) > 500 or not re.match(r"^https?://\S+$", link)):
                raise AttendanceValidationError("Link iPhone phải là địa chỉ web bắt đầu bằng https://.")
            if (link or None) != cu.link_ios:
                fields["link_ios"] = link or None
                ghi.append("Link iPhone: " + (link or "xoá"))
        if fields:
            fields.update(updated_by=actor.id, updated_at=datetime.now(timezone.utc))
            self.repo.luu_cau_hinh_app(**fields)
            self.audit.create(actor_user_id=actor.id, action="update_attendance_app_config",
                              target="attendance_app_config", detail="; ".join(ghi))
        return self.doc()

    def tai_apk(self, *, actor, file_name: str | None, data: bytes, phien_ban: str | None) -> dict:
        """Lưu tệp APK mới qua `storage`; tệp cũ xoá SAU khi lưu xong tệp mới và cập nhật dòng cài đặt."""
        from .attendance_service import AttendanceValidationError
        ten = (file_name or "").strip()
        if not ten.lower().endswith(".apk"):
            raise AttendanceValidationError("Chỉ nhận tệp có đuôi .apk.")
        pb = (phien_ban or "").strip()
        if not phien_ban_hop_le(pb):
            raise AttendanceValidationError("Phiên bản của tệp APK phải có dạng số như 1.0.2.")
        if not data:
            raise AttendanceValidationError("Tệp APK rỗng.")
        if len(data) > MAX_APK_BYTES:
            raise AttendanceValidationError("Tệp APK quá lớn (tối đa 100 MB).")
        store = get_storage()
        key, ten_sach = make_key("app-cham-cong", "android", ten)
        store.save(key, data, MIME_APK)
        key_cu = self.hien_tai().apk_key
        self.repo.luu_cau_hinh_app(
            apk_key=key, apk_phien_ban=pb, apk_ten_tep=ten_sach[:200], apk_kich_thuoc=len(data),
            updated_by=actor.id, updated_at=datetime.now(timezone.utc))
        if key_cu and key_cu != key:
            try:
                store.delete(key_cu)
            except Exception:  # noqa: BLE001 — tệp mồ côi không được làm hỏng lần tải lên
                pass
        self.audit.create(actor_user_id=actor.id, action="update_attendance_app_config",
                          target="attendance_app_config",
                          detail=f"Tải bản Android {pb} ({ten_sach}, {len(data)} byte)")
        return self.doc()

    def mo_apk(self):
        """(luồng tệp, kích thước, tên tải về) cho `GET /app/android.apk`. Chưa có tệp ⇒ AttendanceNotFound."""
        from .attendance_service import AttendanceNotFound
        c = self.hien_tai()
        if not c.apk_key:
            raise AttendanceNotFound("Chưa có bản app Android.")
        try:
            stream, size, _ = get_storage().open_stream(c.apk_key)
        except StorageFileNotFound:
            raise AttendanceNotFound("Chưa có bản app Android.") from None
        return stream, size, f"sao-viet-nhat-{c.apk_phien_ban}.apk"
