"""Tiền của hàng trên phiếu giao, một cách tính cho mọi chỗ bày (màn soạn làm đúng phép này).

Làm tròn theo số CỘNG DỒN của dòng đơn, không làm tròn riêng từng phiếu: giao nhiều lần thì các phiếu
cộng lại đúng bằng tiền đơn."""
from __future__ import annotations

from ...repositories.phieu_giao_hang_repo import PhieuGiaoHangRepository


def thanh_tien_cum(cum) -> int:
    return sum(int(getattr(ln, "line_total", 0) or 0) for ln in cum.dong)


def tien_giao(cum, so_luong: float, truoc: int = 0) -> int:
    """Tiền của `so_luong` giao sau khi đã lên phiếu `truoc`."""
    if cum is None or not cum.so_luong:
        return 0
    tien = thanh_tien_cum(cum)
    return round(tien * (truoc + so_luong) / cum.so_luong) - round(tien * truoc / cum.so_luong)


class SoTruoc:
    """Số đã lên các phiếu chưa hủy lập TRƯỚC một phiếu, theo dòng đơn. Đọc một câu cho cả tập."""

    def __init__(self, db, line_ids) -> None:
        self._so: dict[int, list[tuple[int, int]]] = {}
        for pid, lid, so in PhieuGiaoHangRepository(db).so_cua_dong_don(line_ids):
            self._so.setdefault(lid, []).append((pid, so))

    def __call__(self, phieu_id: int | None, line_id: int) -> int:
        """`phieu_id=None`: phiếu chưa lưu, đứng sau mọi phiếu."""
        return sum(so for pid, so in self._so.get(line_id, ()) if phieu_id is None or pid < phieu_id)
