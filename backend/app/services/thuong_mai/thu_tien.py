"""Tiền đã thu của đơn thương mại (docs/design-hang-thuong-mai-ha-phuong.md §6 "Cọc và thu tiền").

Đơn thương mại thu tiền theo đơn bất kỳ lúc nào, không chỉ phần cọc: chặng "Thu tiền" của ngăn đơn và
trang Tạo đơn (khách trả ngay) đều lập phiếu thu theo đơn. Phiếu không được vượt phần đơn còn thiếu.
"""
from __future__ import annotations

def tien_da_thu(accounting_repo, order_id: int) -> int:
    """Tiền khách đã đưa cho đơn: quỹ tiền của đơn (cọc + thu của chứng từ không còn sinh nợ + thu vượt
    nợ của phần − đã trả lại) cộng tiền thu đích danh trong giới hạn nợ của từng PHẦN của đơn trên
    chứng từ còn hiệu lực. Cùng phép tính quỹ cấn vào công nợ (`receivable_rows`)."""
    from ..accounting_service import quy_tien_don

    phan = accounting_repo.hoa_don_phat_hanh_nhe(order_ids=[order_id])
    truc_tiep = accounting_repo.received_invoice_receipt_sums(sorted({p.id for p in phan}))
    quy = quy_tien_don(accounting_repo, [order_id], phan=phan, truc_tiep=truc_tiep).get(order_id, 0)
    return quy + sum(min(int(p.amount_vnd), int(truc_tiep.get((p.id, p.order_id), 0))) for p in phan)


def con_thieu(accounting_repo, order_id: int, tong_gom_vat: int) -> int:
    return max(0, int(tong_gom_vat or 0) - tien_da_thu(accounting_repo, order_id))


def chan_thu_vuot(accounting_repo, order_id: int, tong_gom_vat: int, so_tien: int) -> None:
    """Phiếu thu theo đơn thương mại không được vượt phần đơn còn thiếu."""
    from ..order_service import OrderValidationError
    from ..dinh_dang import so_vn

    con = con_thieu(accounting_repo, order_id, tong_gom_vat)
    if int(so_tien or 0) > con:
        raise OrderValidationError(
            f"Số tiền thu vượt phần đơn còn thiếu ({so_vn(con)} đ)." if con > 0
            else "Đơn đã thu đủ tiền, không lập thêm phiếu thu.")
