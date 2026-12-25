"""Đường đi quanh MỘT việc được giao, cho ngăn việc: chứng từ nguồn do ai gửi và ai duyệt, về vai nào, ai
trả lại, lập xong thì tới đâu.

Chỉ đọc lại dữ liệu đã có (lượt duyệt, `tren_duong`, vết việc). Người gọi phải thấy được việc; chỉ đưa tên
và giờ, không đưa tiền.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

from ..models.user import User
from ..repositories.audit_repo import AuditLogRepository
from ..repositories.duyet_repo import DuyetRepository
from ..repositories.phan_viec_repo import PhanViecRepository
from .duyet.chung import iso
from .phan_viec import cau_hinh, xem
from .phan_viec.khau import khau_theo_khoa

_LY_DO = "Lý do: "


def duong(db: Session, user: User, viec_id: int) -> dict:
    repo = PhanViecRepository(db)
    v = xem.viec_thay_duoc(repo, xem.cho_dung(repo, user), viec_id)
    ten_cach = {cach: ma for ma, cach in cau_hinh.CACH.items()}
    nhan = repo.nhan()

    def cach(loai_dich: str) -> str | None:
        n = nhan.get(loai_dich)
        return None if n is None else ten_cach.get(n.cach)

    duyet_repo = DuyetRepository(db)
    luot = next((x for x in duyet_repo.cac_luot_cua(v.loai_nguon, v.nguon_id) if x.trang_thai == "approved"), None)
    nguoi_duyet: list[int] = []
    if luot is not None:
        for t in duyet_repo.viec_cua_cac_luot([luot.id]):
            if t.trang_thai == "approved" and t.nguoi_id is not None and t.nguoi_id not in nguoi_duyet:
                nguoi_duyet.append(t.nguoi_id)

    tra = None
    for x in AuditLogRepository(db).list_by_target(f"phan_viec:{v.id}", limit=200):  # mới nhất trước
        if x.action == "phan_viec_tra_lai":
            tra = {"by": {"id": x.actor_user_id, "name": x.actor_name_luc_do or ""},
                   "reason": (x.detail or "").removeprefix(_LY_DO), "at": iso(x.created_at)}
            break

    ids = set(nguoi_duyet) | ({luot.nguoi_gui_id} if luot is not None and luot.nguoi_gui_id else set())
    ten = repo.ten_nguoi(sorted(ids)) if ids else {}
    sau = next((n["steps"] for n in xem.tren_duong(db, v.loai_nguon, v.nguon_id)["next"]
                if n["type"] == v.loai_dich), [])
    return {
        "source": {
            "submitter": None if luot is None or not luot.nguoi_gui_id
            else {"id": luot.nguoi_gui_id, "name": ten.get(luot.nguoi_gui_id, "")},
            "approvers": [ten.get(i, "") for i in nguoi_duyet],
            "approvedAt": None if luot is None else iso(luot.ket_thuc_luc),
        },
        "mode": cach(v.loai_dich),
        "returned": tra,
        "next": [{"title": b["title"], "unit": b["unit"]["title"] if b["unit"] else None,
                  "mode": cach(khau_theo_khoa(b["stepId"]).loai_dich)} for b in sau],
    }
