"""Dựng PHẦN chứng từ bán theo từng đơn (04/12/2026).

Phần (`sales_invoice_parts`) là số mà mọi reader công nợ, hoa hồng, chiết khấu/kê, báo cáo đọc. Không
ai gõ: máy chủ dựng lại từ dòng mỗi lần ghi hoặc sửa dòng bằng `dung_lai_phan`.

Hàm `dong_cho_chung_tu_cu` đổi một hóa đơn thời "một đơn, một lượt" thành dòng — dùng cho migration
chuyển dữ liệu (0493) và cho `tests/helpers_hoa_don_ban.py`.
"""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...models.accounting import (
    DONG_CT_HANG,
    DONG_CT_KHAC,
    SalesInvoice,
    SalesInvoicePart,
)
from ...models.order import Order
from ..chi_ck_ke import thue_tndn
from .gia_tri_luot import KIND_TM, KIND_TRIP, GiaTriDong, dong_hang_cua_luot


def dung_lai_phan(db: Session, invoice: SalesInvoice) -> list[SalesInvoicePart]:
    """Xoá phần cũ, gom dòng theo `order_id` thành phần mới và cập nhật tổng đầu chứng từ.
    Không commit. Chứng từ chưa có dòng thì không đụng đầu chứng từ."""
    db.flush()
    db.expire(invoice, ["lines", "parts"])
    invoice.parts.clear()
    db.flush()
    gom: dict[int, dict[str, int]] = {}
    for ln in invoice.lines:
        g = gom.setdefault(int(ln.order_id), {
            "amount_vnd": 0, "tien_truoc_thue": 0, "tien_thue": 0, "chiet_khau": 0, "ke_gia": 0,
        })
        g["amount_vnd"] += int(ln.thanh_tien or 0)
        g["tien_truoc_thue"] += int(ln.tien_truoc_thue or 0)
        g["tien_thue"] += int(ln.tien_thue or 0)
        g["chiet_khau"] += int(ln.chiet_khau or 0)
        g["ke_gia"] += int(ln.ke_gia or 0)
    if not gom:
        return []
    lien_he = {
        int(i): c for i, c in db.execute(
            select(Order.id, Order.contact_id).where(Order.id.in_(list(gom)))
        ).all()
    }
    pct = invoice.ke_thue_tndn_pct
    parts: list[SalesInvoicePart] = []
    for order_id in sorted(gom):
        g = gom[order_id]
        thue = thue_tndn(g["ke_gia"], pct) if pct is not None else 0
        parts.append(SalesInvoicePart(order_id=order_id, contact_id=lien_he.get(order_id),
                                      ke_thue_tndn=thue, **g))
    invoice.parts.extend(parts)
    invoice.amount_vnd = sum(p.amount_vnd for p in parts)
    invoice.tien_truoc_thue = sum(p.tien_truoc_thue for p in parts)
    invoice.tien_thue = sum(p.tien_thue for p in parts)
    db.flush()
    return parts


def dong_cho_chung_tu_cu(
    *, order_id: int, amount_vnd: int, chiet_khau: int, ke_gia: int,
    ket_qua: dict[tuple[int, str, int], GiaTriDong] | None,
    delivery_trip_id: int | None, luot_xuat_tm_id: int | None, dien_giai: str | None = None,
) -> list[dict]:
    """Dòng (dạng dict cột) cho hóa đơn thời một-đơn-một-lượt.

    · Có lượt và giá trị các dòng của lượt cộng đúng `amount_vnd`: một dòng `hang` cho mỗi dòng đơn
      của lượt (tiền theo `gia_tri_theo_dong_luot`).
    · Còn lại (không gắn lượt, hoặc số tiền khác giá trị lượt vì người ghi đã sửa): một dòng `khac`
      trỏ đơn, tiền bằng `amount_vnd`.
    Chiết khấu / kê trên đầu cũ được giữ nguyên tổng: chia theo dòng, phần lẻ về dòng cuối."""
    amount = int(amount_vnd or 0)
    ck, ke = int(chiet_khau or 0), int(ke_gia or 0)
    hang: list[tuple[int, GiaTriDong]] = []
    kind, luot_id = (KIND_TRIP, delivery_trip_id) if delivery_trip_id else (KIND_TM, luot_xuat_tm_id)
    if luot_id and ket_qua:
        hang = dong_hang_cua_luot(ket_qua, kind, int(luot_id))
    if not hang or sum(g.thanh_tien for _, g in hang) != amount:
        return [{
            "kind": DONG_CT_KHAC, "order_id": int(order_id), "order_line_id": None,
            "delivery_trip_id": None, "luot_xuat_tm_id": None,
            "dien_giai": dien_giai or "Hóa đơn chuyển từ bản cũ",
            "qty": None, "don_gia": None, "vat_pct": 0,
            "tien_truoc_thue": amount, "tien_thue": 0, "thanh_tien": amount,
            "chiet_khau": ck, "ke_gia": ke,
        }]
    ra = [{
        "kind": DONG_CT_HANG, "order_id": int(order_id), "order_line_id": lid,
        "delivery_trip_id": int(luot_id) if kind == KIND_TRIP else None,
        "luot_xuat_tm_id": int(luot_id) if kind == KIND_TM else None,
        "dien_giai": None, "qty": g.qty_giao, "don_gia": g.don_gia, "vat_pct": g.vat_pct,
        "tien_truoc_thue": g.tien_truoc_thue, "tien_thue": g.tien_thue, "thanh_tien": g.thanh_tien,
        "chiet_khau": g.chiet_khau, "ke_gia": g.ke_gia,
    } for lid, g in hang]
    ra[-1]["chiet_khau"] += ck - sum(r["chiet_khau"] for r in ra)
    ra[-1]["ke_gia"] += ke - sum(r["ke_gia"] for r in ra)
    return ra
