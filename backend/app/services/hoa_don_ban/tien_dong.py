"""Tiền một dòng hàng của chứng từ bán, tính từ giá trị cặp (dòng đơn, lượt) — 04/12/2026.

Nơi duy nhất quyết định cách chia phần số lượng ghi một phần và dồn lẻ, dùng cho cả dòng ghi thật
(`ghi.py`) lẫn dòng gợi ý (`hang_cho.py`) nên hai nơi không thể lệch nhau.

Luật: ghi hết phần còn lại của cặp thì nhận đúng phần dư (giá trị cặp trừ những gì đã ghi, nên giao
đủ rồi ghi đủ thì tổng chứng từ khớp tổng đơn); ghi một phần thì chia theo số lượng, làm tròn xuống.
Người ghi sửa đơn giá thì tiền = số lượng × đơn giá mới, thuế theo VAT dòng đơn.
"""
from __future__ import annotations

from dataclasses import dataclass

from .gia_tri_luot import GiaTriDong

KHONG_DA = {"qty": 0, "truoc": 0, "thanh": 0, "ck": 0, "ke": 0}


@dataclass(frozen=True)
class TienDong:
    don_gia: int
    vat_pct: int
    tien_truoc_thue: int
    tien_thue: int
    thanh_tien: int
    chiet_khau: int
    ke_gia: int


def qty_con(gt: GiaTriDong, da: dict[str, int] | None) -> int:
    return max(0, int(gt.qty_giao) - int((da or KHONG_DA)["qty"]))


def _chia(tong: int, da_ghi: int, qty: int, con: int, qty_giao: int) -> int:
    if qty >= con:
        return max(0, int(tong) - int(da_ghi))
    return int(tong) * int(qty) // int(qty_giao) if qty_giao > 0 else 0


def tien_dong_hang(
    gt: GiaTriDong, da: dict[str, int] | None, qty: int, don_gia: int | None = None,
) -> TienDong:
    """`gt`: giá trị cặp; `da`: tổng đã ghi của cặp (chứng từ còn sinh nợ khác); `qty`: số ghi lần này."""
    da = da or KHONG_DA
    con = qty_con(gt, da)
    ck = _chia(gt.chiet_khau, da["ck"], qty, con, gt.qty_giao)
    ke = _chia(gt.ke_gia, da["ke"], qty, con, gt.qty_giao)
    if don_gia is not None and int(don_gia) != int(gt.don_gia):
        truoc = int(qty) * int(don_gia)
        thanh = truoc * (100 + int(gt.vat_pct)) // 100
        return TienDong(int(don_gia), gt.vat_pct, truoc, thanh - truoc, thanh, ck, ke)
    thanh = _chia(gt.thanh_tien, da["thanh"], qty, con, gt.qty_giao)
    truoc = _chia(gt.tien_truoc_thue, da["truoc"], qty, con, gt.qty_giao)
    return TienDong(gt.don_gia, gt.vat_pct, truoc, thanh - truoc, thanh, ck, ke)
