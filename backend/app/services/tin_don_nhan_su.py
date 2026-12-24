"""Tin chuông kiểu cũ của đơn nhân sự khi bộ máy duyệt đã nói cùng sự việc.

Dòng cũ vẫn phải ghi vì nó bật chấm đỏ trên menu; chỉ đánh dấu để chuông, Hộp thư và lời nhắc bỏ qua,
một sự việc chỉ còn một tin là tin duyệt.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

from ..repositories.duyet_repo import DuyetRepository
from ..repositories.yeu_cau_huy_repo import YeuCauHuyRepository
from .thong_bao_man import DUOI_CHI_CHAM


def ma_tin_don(db: Session, loai: str, don_id: int, *, huy: bool = False,
               nguoi_nhan: int | None = None) -> str:
    """`source_code` của tin cũ. `nguoi_nhan` None là tin "có đơn chờ duyệt", có giá trị là tin kết quả.

    Chỉ đánh dấu khi người nhận đã có tin duyệt: chờ duyệt thì lượt đang chạy (người duyệt đã được giao
    việc), kết quả thì lượt đã xong và chính người nhận là người gửi (lập hộ thì người gửi là người khác).
    """
    ma = str(don_id)
    khoa, ban_ghi = loai, don_id
    if huy:
        khoa = f"huy_{loai}"
        yc = YeuCauHuyRepository(db).moi_nhat_theo_don(loai, [don_id]).get(don_id)
        if yc is None:
            return ma
        ban_ghi = yc.id
    luot = DuyetRepository(db).luot_moi_nhat(khoa, [ban_ghi]).get(ban_ghi)
    if luot is None:
        return ma
    da_bao = (luot.trang_thai == "running" if nguoi_nhan is None
              else luot.trang_thai in ("approved", "rejected") and luot.nguoi_gui_id == nguoi_nhan)
    return ma + DUOI_CHI_CHAM if da_bao else ma
