"""Lệnh đã xuống xưởng mà đơn bán bị hủy (01/01/2027).

Hủy đơn không thu lệnh đã phát hành về, nên xưởng phải tự thấy và dừng: không mở thêm công đoạn nào nữa.
Công đoạn đang làm dở vẫn ghi sản lượng, kết thúc và trả vật tư được, để công thợ và vật tư không bị treo."""
from __future__ import annotations

from sqlalchemy.orm import Session

from ...models.order import STATUS_CANCELLED
from ...repositories.san_xuat_repo import SanXuatRepository


def cau_don_huy(db: Session, cv) -> str | None:
    """Câu chặn Bắt đầu khi đơn của việc này đã hủy; `None` = không chặn. Việc chung của bài ghép chỉ
    chặn khi MỌI lệnh trong bài đều của đơn đã hủy: còn một đơn sống thì tờ in vẫn phải chạy."""
    don = SanXuatRepository(db).don_cua_viec(cv)
    if not don or any(tt != STATUS_CANCELLED for _no, tt in don):
        return None
    so = ", ".join(dict.fromkeys(no for no, _tt in don if no))
    return f"Đơn {so} đã hủy, không bắt đầu thêm công đoạn nữa."


def chan_don_huy(db: Session, cv) -> None:
    if (cau := cau_don_huy(db, cv)) is not None:
        raise ValueError(cau)
