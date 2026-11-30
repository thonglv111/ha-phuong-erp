"""Số dư công nợ CHUYỂN TỪ MISA — một dòng = dư của một khách / một NCC tại một ngày (30/11/2026).

Nguồn duy nhất là file "Tổng hợp công nợ phải thu / phải trả" xuất từ MISA: lấy cột "Số dư cuối kỳ"
(Nợ, Có) tại ngày "đến ngày" ghi ở dòng 2 của file. Mỗi lần nhập là ẢNH CHỤP TOÀN BỘ của một phân hệ
⇒ nhập lại thì thay hết dòng cũ của phân hệ đó, không trộn ảnh chụp hai ngày.

Sổ công nợ (`services/bao_cao_cong_no.py`) coi mỗi dòng như một chứng từ đặt đúng `ngay`: kỳ bắt đầu
SAU `ngay` thì nó nằm ở đầu kỳ; kỳ chứa `ngay` thì nó là phát sinh của ngày đó.

Lịch sử: màn nhập số dư đầu kỳ từ MISA từng BỎ 04/09/2026; chủ dự án yêu cầu làm lại 30/11/2026 khi
cần nhập và xuất qua lại với MISA. Bảng MỚI → `create_all` tự dựng; migration `0491`.
"""
from __future__ import annotations

from datetime import date, datetime, timezone

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from ..db import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CongNoSoDu(Base):
    __tablename__ = "cong_no_so_du"
    __table_args__ = (
        UniqueConstraint("phan_he", "doi_tuong_id", name="uq_cong_no_so_du_doi_tuong"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # `phai_thu` (TK 131, `doi_tuong_id` = customers.id) · `phai_tra` (TK 331, = suppliers.id).
    phan_he: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    doi_tuong_id: Mapped[int] = mapped_column(Integer, nullable=False)
    # Ngày của số dư — "đến ngày" trên dòng 2 của file MISA.
    ngay: Mapped[date] = mapped_column(Date, nullable=False)
    du_no: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    du_co: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    nguoi_nhap_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
