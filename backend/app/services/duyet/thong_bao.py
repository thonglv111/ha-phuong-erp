"""Tin chuông và SSE của quy trình duyệt.

Dòng chuông ghi CÙNG giao dịch với việc duyệt (không có hộp chờ gửi, không cần quét gửi lại tin sót); SSE chỉ
đẩy sau khi giao dịch ngoài cùng commit. Nội dung chỉ có tên loại, mã chứng từ và người làm: không bao giờ có
giá trị của trường nào, vì tin được lưu lại và không tự ẩn theo quyền.
"""
from __future__ import annotations

from collections.abc import Iterable

from sqlalchemy.orm import Session

from ...realtime import hub
from ..thong_bao_man import KENH_DUYET, bao_nhieu, sau_commit
from .dang_ky import LoaiDuyet

VIEC_MOI = "duyet_viec_moi"
KET_QUA = "duyet_ket_qua"
NHAC_HAN = "duyet_nhac_han"
UY_QUYEN = "duyet_uy_quyen"


def ma_tin(loai: LoaiDuyet, so: str | None) -> str:
    return f"{loai.ten} {so or ''}".strip()[:64]


def tin(su_kien: str, nguoi_nhan: int, nguoi_lam: int | None, ma: str | None) -> dict:
    # Chuông giấu dòng do chính mình gây ra: tự giao việc cho mình thì để trống người làm.
    return {"loai": su_kien, "nguoi_nhan": nguoi_nhan, "ma": ma,
            "actor_id": None if nguoi_lam == nguoi_nhan else nguoi_lam}


def ghi(db: Session, ds: list[dict]) -> None:
    bao_nhieu(db, kenh=KENH_DUYET, dong=ds)


def day(db: Session, loai: str, ban_ghi_ids: Iterable[int], nguoi_ids: Iterable[int]) -> None:
    """Báo cho người có việc và người gửi nạp lại Hộp thư, số trên menu và ngăn chứng từ."""
    su_kien = {"type": "duyet", "loai": loai, "banGhiIds": [str(i) for i in ban_ghi_ids]}
    nguoi = sorted(set(nguoi_ids))
    if nguoi:
        sau_commit(db, lambda: hub.gui(su_kien, nguoi=nguoi))
