"""Lệnh đã xuống xưởng mà đơn bán bị hủy (01/01/2027).

Hủy đơn không thu lệnh đã phát hành về, nên xưởng phải tự thấy và dừng: không mở thêm công đoạn nào nữa.
Công đoạn đang làm dở vẫn ghi sản lượng, kết thúc và trả vật tư được, để công thợ và vật tư không bị treo."""
from __future__ import annotations

from sqlalchemy.orm import Session

from ...models.order import STATUS_CANCELLED
from ...models.san_xuat import CV_PHAT_HANH
from ...repositories.san_xuat_repo import SanXuatRepository


def _so_don_huy(db: Session, cv) -> str | None:
    """Số các đơn đã hủy của việc này; `None` = còn đơn sống. Việc chung của bài ghép chỉ tính là hủy khi
    MỌI lệnh trong bài đều của đơn đã hủy: còn một đơn sống thì tờ in vẫn phải chạy."""
    don = SanXuatRepository(db).don_cua_viec(cv)
    if not don or any(tt != STATUS_CANCELLED for _no, tt in don):
        return None
    return ", ".join(dict.fromkeys(no for no, _tt in don if no))


def cau_don_huy(db: Session, cv) -> str | None:
    """Câu chặn Bắt đầu khi đơn của việc này đã hủy; `None` = không chặn."""
    so = _so_don_huy(db, cv)
    return None if so is None else f"Đơn {so} đã hủy, không bắt đầu thêm công đoạn nữa."


def chan_xin_vat_tu_don_huy(db: Session, cv) -> None:
    """Công đoạn chưa bắt đầu của đơn đã hủy không xin vật tư nữa. Công đoạn đang làm dở vẫn xin thêm được."""
    if cv.trang_thai == CV_PHAT_HANH and (so := _so_don_huy(db, cv)) is not None:
        raise ValueError(f"Đơn {so} đã hủy, công đoạn này chưa bắt đầu nên không xin vật tư nữa.")


def chan_don_huy(db: Session, cv) -> None:
    if (cau := cau_don_huy(db, cv)) is not None:
        raise ValueError(cau)
