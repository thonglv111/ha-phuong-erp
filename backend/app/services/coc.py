"""Cọc phải thu của một đơn bán (20/10/2026) — MỘT công thức cho mọi nơi đọc.

Đơn giữ cọc theo một trong hai cách, lưu cái này là xoá cái kia:
- `deposit_amount` — số tiền gõ thẳng (không vượt tổng đơn gồm VAT);
- `deposit_pct` — % trên tổng đơn gồm VAT.
"""
from __future__ import annotations


def coc_phai_thu(deposit_pct: float | None, deposit_amount: int | None, total_with_vat: int) -> int:
    """Số tiền cọc khách phải đưa. Số tiền thắng nếu có; không thì `round(% × tổng / 100)`; trống ⇒ 0."""
    if deposit_amount:
        return int(deposit_amount)
    if deposit_pct:
        return int(round(float(deposit_pct) * int(total_with_vat or 0) / 100))
    return 0


def co_coc(order) -> bool:
    """Đơn có đặt cọc (theo % hay theo số tiền)."""
    return bool((order.deposit_amount or 0) > 0 or (order.deposit_pct or 0) > 0)


def don_thieu_coc(db, order_ids) -> dict[int, str]:
    """`{order_id: số đơn}` của đơn cần cọc mà tiền cọc đang có chưa đủ.

    Đơn tự xuống sản xuất lúc đủ cọc; phiếu thu cọc bị hủy SAU đó thì đơn lại thiếu cọc trong khi lệnh đã
    sinh. Xếp lịch đọc hàm này để giữ lệnh lại tới khi thu đủ (01/01/2027)."""
    from sqlalchemy import select

    from ..models.order import Order
    from ..repositories.accounting_repo import AccountingRepository
    from ..repositories.order_repo import OrderRepository

    ids = sorted({int(i) for i in order_ids if i})
    if not ids:
        return {}
    don = [o for o in db.scalars(select(Order).where(Order.id.in_(ids))) if co_coc(o)]
    if not don:
        return {}
    oids = [o.id for o in don]
    tong = OrderRepository(db).money_sums(oids)
    thu = AccountingRepository(db).received_deposit_sums(oids)
    return {o.id: o.order_no for o in don
            if thu.get(o.id, 0) < coc_phai_thu(o.deposit_pct, o.deposit_amount,
                                               tong.get(o.id, {}).get("total_with_vat", 0))}
