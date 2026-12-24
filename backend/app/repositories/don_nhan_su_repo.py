"""Đọc và khóa đơn nhân sự cho bộ máy duyệt (nghỉ phép, tăng ca, đi muộn, yêu cầu hủy)."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session


def doc(db: Session, model, ids, *, khoa: bool = False, loai: str | None = None) -> dict:
    """`{id: dòng}`. `khoa` = `SELECT ... FOR UPDATE` theo thứ tự id (tránh khóa chéo), đọc lại từ DB.
    `loai` chỉ dùng cho `yeu_cau_huy` (một bảng chứa yêu cầu hủy của hai loại đơn)."""
    ma = sorted({int(i) for i in ids})
    if not ma:
        return {}
    stmt = select(model).where(model.id.in_(ma)).order_by(model.id)
    if loai is not None:
        stmt = stmt.where(model.loai == loai)
    if khoa:
        stmt = stmt.with_for_update().execution_options(populate_existing=True)
    return {x.id: x for x in db.execute(stmt).scalars()}


def moi_nhat(db: Session, model, limit: int, *, loai: str | None = None) -> list:
    stmt = select(model).order_by(model.id.desc()).limit(limit)
    if loai is not None:
        stmt = stmt.where(model.loai == loai)
    return list(db.execute(stmt).scalars())
