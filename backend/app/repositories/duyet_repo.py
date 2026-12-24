"""Mọi câu truy vấn của bộ máy duyệt."""
from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime

from sqlalchemy import insert, select
from sqlalchemy.orm import Session

from ..models.department import Department
from ..models.duyet import DuyetLuong, DuyetLuongBan, DuyetLuot, DuyetUyQuyen, DuyetViec
from ..models.user import User

#: Việc còn là của ai đó phải làm.
VIEC_MO = ("pending", "waiting", "queued")


class DuyetRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    # --- Tổ chức ---------------------------------------------------------------------------------

    def phong_ban(self) -> list[tuple[int, int | None, int | None]]:
        return list(self.db.execute(select(Department.id, Department.parent_id, Department.head_user_id)).all())

    def nguoi_dung(self) -> list[tuple[int, str, int | None, int | None, bool]]:
        return list(self.db.execute(
            select(User.id, User.name, User.role_id, User.department_id, User.is_active)).all())

    def uy_quyen_con_hieu_luc(self, luc: datetime) -> list[DuyetUyQuyen]:
        return list(self.db.scalars(
            select(DuyetUyQuyen)
            .where(DuyetUyQuyen.huy_luc.is_(None), DuyetUyQuyen.bat_dau <= luc, DuyetUyQuyen.ket_thuc > luc)
            .order_by(DuyetUyQuyen.tao_luc, DuyetUyQuyen.id)))

    # --- Luồng -----------------------------------------------------------------------------------

    def luong_dang_chay(self, loai: str) -> tuple[DuyetLuong, DuyetLuongBan] | None:
        dong = self.db.execute(
            select(DuyetLuong, DuyetLuongBan)
            .join(DuyetLuongBan, (DuyetLuongBan.luong_id == DuyetLuong.id)
                  & (DuyetLuongBan.so_ban == DuyetLuong.ban_hien_tai))
            .where(DuyetLuong.loai == loai, DuyetLuong.bat.is_(True))).first()
        return (dong[0], dong[1]) if dong else None

    def cac_ban(self, ids: Iterable[int]) -> dict[int, DuyetLuongBan]:
        ids = list(set(ids))
        if not ids:
            return {}
        return {b.id: b for b in self.db.scalars(select(DuyetLuongBan).where(DuyetLuongBan.id.in_(ids)))}

    # --- Lượt ------------------------------------------------------------------------------------

    def luot_moi_nhat(self, loai: str, ids: list[int]) -> dict[int, DuyetLuot]:
        ra: dict[int, DuyetLuot] = {}
        for luot in self.db.scalars(
                select(DuyetLuot).where(DuyetLuot.loai == loai, DuyetLuot.ban_ghi_id.in_(ids))
                .order_by(DuyetLuot.vong)):
            ra[luot.ban_ghi_id] = luot
        return ra

    def them_luot(self, dong: list[dict]) -> list[DuyetLuot]:
        """Chèn cả lô bằng một câu (ORM trên SQLite chèn từng dòng), rồi nạp lại theo thứ tự."""
        if not dong:
            return []
        ids = list(self.db.scalars(insert(DuyetLuot.__table__).returning(DuyetLuot.__table__.c.id), dong))
        return list(self.db.scalars(select(DuyetLuot).where(DuyetLuot.id.in_(ids)).order_by(DuyetLuot.id)))

    def them_viec(self, viec: list[DuyetViec]) -> None:
        """Chèn cả lô việc mới của một lần gửi; không cần đọc id lại."""
        cot = [c.key for c in DuyetViec.__table__.columns if c.key != "id"]
        if viec:
            self.db.execute(insert(DuyetViec.__table__), [{k: getattr(v, k) for k in cot} for v in viec])

    def khoa_luot(self, luot_id: int) -> DuyetLuot | None:
        return self.db.scalars(
            select(DuyetLuot).where(DuyetLuot.id == luot_id).with_for_update()
            .execution_options(populate_existing=True)).first()

    # --- Việc ------------------------------------------------------------------------------------

    def viec(self, viec_id: int) -> DuyetViec | None:
        return self.db.get(DuyetViec, viec_id, populate_existing=True)

    def cac_viec(self, viec_ids: list[int]) -> dict[int, DuyetViec]:
        return {v.id: v for v in self.db.scalars(select(DuyetViec).where(DuyetViec.id.in_(viec_ids)))}

    def viec_cua_luot(self, luot_id: int) -> list[DuyetViec]:
        return list(self.db.scalars(
            select(DuyetViec).where(DuyetViec.luot_id == luot_id).order_by(DuyetViec.id)
            .execution_options(populate_existing=True)))

    def viec_dang_cho_cua(self, loai: str, ban_ghi_ids: list[int], user_id: int) -> dict[int, int]:
        return {ban_ghi: viec for ban_ghi, viec in self.db.execute(
            select(DuyetViec.ban_ghi_id, DuyetViec.id).where(
                DuyetViec.loai == loai, DuyetViec.ban_ghi_id.in_(ban_ghi_ids),
                DuyetViec.nguoi_id == user_id, DuyetViec.trang_thai == "pending")
            .order_by(DuyetViec.id))}

    def viec_cho_cua_nguoi(self, user_ids: Iterable[int]) -> list[DuyetViec]:
        return list(self.db.scalars(
            select(DuyetViec).where(DuyetViec.nguoi_id.in_(list(user_ids)), DuyetViec.trang_thai == "pending")
            .order_by(DuyetViec.id)))

    def viec_cho_cua_nguoi_bi_khoa(self, limit: int) -> list[DuyetViec]:
        return list(self.db.scalars(
            select(DuyetViec).join(User, User.id == DuyetViec.nguoi_id)
            .where(DuyetViec.trang_thai == "pending", User.is_active.is_(False))
            .order_by(DuyetViec.id).limit(limit)))

    def viec_toi_gio_nhac(self, luc: datetime, limit: int) -> list[DuyetViec]:
        return list(self.db.scalars(
            select(DuyetViec).where(DuyetViec.trang_thai == "pending", DuyetViec.nhac_luc <= luc,
                                    DuyetViec.da_nhac_luc.is_(None))
            .order_by(DuyetViec.nhac_luc).limit(limit)))

    def viec_qua_han(self, luc: datetime, limit: int) -> list[DuyetViec]:
        return list(self.db.scalars(
            select(DuyetViec).where(DuyetViec.trang_thai == "pending", DuyetViec.han_luc <= luc,
                                    DuyetViec.qua_han_xu_ly_luc.is_(None))
            .order_by(DuyetViec.han_luc).limit(limit)))

    def danh_dau_uy_quyen(self, uy_quyen_id: int, luc: datetime) -> None:
        self.db.get(DuyetUyQuyen, uy_quyen_id).da_bat_dau_luc = luc

    def uy_quyen_toi_gio_bat_dau(self, luc: datetime, limit: int) -> list[DuyetUyQuyen]:
        return list(self.db.scalars(
            select(DuyetUyQuyen).where(DuyetUyQuyen.da_bat_dau_luc.is_(None), DuyetUyQuyen.huy_luc.is_(None),
                                       DuyetUyQuyen.bat_dau <= luc, DuyetUyQuyen.ket_thuc > luc)
            .order_by(DuyetUyQuyen.id).limit(limit)))
