"""Hàng chờ "Đã nhận chưa có hóa đơn" của module Hóa đơn mua (04/12/2026, spec §11.10).

Nợ hàng mua sinh từ đợt giao (nguyên tắc TK 331); hóa đơn mua chỉ để đối chiếu. Để khoản đã nhận không
bị bỏ sót, máy bày các dòng đợt giao còn số lượng chưa ghi hóa đơn, gom theo nhà cung cấp. Ghi đủ thì
nhà cung cấp rụng, huỷ hóa đơn thì quay lại (hóa đơn huỷ không chiếm số lượng).

KHÔNG có công thức mới: số lượng và tiền còn lại lấy từ `HoaDonMuaService.dong_chua_ghi_cua_phieu`, chính
hàm đang nuôi Bước 1 của ngăn ghi; dòng dịch vụ không dính vì chỉ xét dòng đợt giao.
"""
from __future__ import annotations

from .ghi import HoaDonMuaService

def hang_cho(svc: HoaDonMuaService) -> list[dict]:
    """Theo nhà cung cấp: số đợt còn thiếu, giá trị chưa ghi, ngày nhận sớm nhất, id các dòng đợt (để
    ngăn ghi tích sẵn). Sắp theo tên nhà cung cấp."""
    phieu = svc.repo.phieu_co_dong_dot_chua_ghi_het()
    if not phieu:
        return []
    ncc_cua_phieu = {po.id: int(po.supplier_id) for po in phieu if po.supplier_id}
    theo_ncc: dict[int, dict] = {}
    for dong in svc.dong_chua_ghi_cua_phieu(phieu):
        ncc = ncc_cua_phieu.get(dong["purchase_request_id"])
        if ncc is None:
            continue
        g = theo_ncc.setdefault(ncc, {
            "supplier_id": ncc, "dot": set(), "gia_tri_chua_ghi": 0, "ngay_nhan_som_nhat": None,
            "dong_dot_ids": [],
        })
        g["dot"].add(dong["delivery_id"])
        g["gia_tri_chua_ghi"] += int(dong["thanh_tien_goi_y"])
        ngay = dong["delivery_date"]
        if g["ngay_nhan_som_nhat"] is None or ngay < g["ngay_nhan_som_nhat"]:
            g["ngay_nhan_som_nhat"] = ngay
        g["dong_dot_ids"].append(dong["purchase_delivery_line_id"])
    ten = svc.repo.ten_ncc(theo_ncc)
    return sorted(
        (
            {
                "supplier_id": g["supplier_id"],
                "supplier_name": (ten.get(g["supplier_id"]) or (None, ""))[1],
                "so_dot": len(g["dot"]),
                "gia_tri_chua_ghi": g["gia_tri_chua_ghi"],
                "ngay_nhan_som_nhat": g["ngay_nhan_som_nhat"],
                "dong_dot_ids": g["dong_dot_ids"],
            }
            for g in theo_ncc.values()
        ),
        key=lambda r: r["supplier_name"],
    )


def bao_hoa_don_mua_doi(db, *, actor_id: int | None, ma: str | None = None) -> None:
    """Hóa đơn mua vừa ghi/sửa/huỷ ⇒ hàng chờ đổi ⇒ chấm không số + SSE `thong_bao_man` (đã commit nên
    bắn ngay). Nuốt lỗi: việc phụ không được làm hỏng nghiệp vụ."""
    try:
        from ..thong_bao_man import bao

        bao(db, kenh="hoa_don_mua", loai="hoa_don_doi", actor_id=actor_id, ma=ma, commit=True)
    except Exception:
        pass


__all__ = ["bao_hoa_don_mua_doi", "hang_cho"]
