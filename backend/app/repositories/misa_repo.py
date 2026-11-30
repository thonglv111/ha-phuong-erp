"""Truy vấn cho nhập / xuất qua lại với MISA (`services/misa_dong_bo.py`, 30/11/2026).

Mọi câu hỏi DB của luồng MISA nằm ở đây. Ghi chỉ `add` + `flush`: service làm chủ giao dịch, vì cả
file nhập là MỘT giao dịch (xem trước = chạy thật rồi rollback).
"""
from __future__ import annotations

from datetime import date

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..models.cong_no_so_du import CongNoSoDu
from ..models.customer import Customer
from ..models.kho_hang import KhoHang
from ..models.purchase import Supplier
from ..models.stock_lot import StockLot
from ..models.vat_lieu_kho import GiayNguyen, VatTuInAn


class MisaRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    # --- đọc ---
    def khach_theo_ma(self) -> dict[str, Customer]:
        """Mọi khách, khoá = mã ĐÚNG NGUYÊN VĂN (không cắt dấu cách, phân biệt hoa thường)."""
        return {c.code: c for c in self.db.execute(select(Customer)).scalars()}

    def ncc_theo_ma(self) -> dict[str, Supplier]:
        return {s.code: s for s in self.db.execute(select(Supplier)).scalars() if s.code}

    def tat_ca_ncc(self) -> list[Supplier]:
        return list(self.db.execute(select(Supplier).order_by(Supplier.code, Supplier.name)).scalars())

    def giay_theo_ma(self) -> dict[str, GiayNguyen]:
        return {g.ma: g for g in self.db.execute(select(GiayNguyen)).scalars()}

    def vat_tu_theo_ma(self) -> dict[str, VatTuInAn]:
        """MỌI dòng `vat_tu_in_an` (kể cả thành phẩm, hàng thương mại) — để chặn trùng mã."""
        return {v.ma: v for v in self.db.execute(select(VatTuInAn)).scalars()}

    def giay_dang_dung(self) -> list[GiayNguyen]:
        return list(self.db.execute(
            select(GiayNguyen).where(GiayNguyen.active.is_(True)).order_by(GiayNguyen.ma)
        ).scalars())

    def vat_tu_khac_dang_dung(self) -> list[VatTuInAn]:
        """Danh mục "Vật tư khác": không phải thành phẩm, không phải hàng thương mại."""
        return list(self.db.execute(
            select(VatTuInAn).where(
                VatTuInAn.active.is_(True),
                VatTuInAn.la_thanh_pham.is_(False),
                VatTuInAn.la_hang_thuong_mai.is_(False),
            ).order_by(VatTuInAn.ma)
        ).scalars())

    def kho_cua_hang(self, den_ngay: date) -> list[tuple[str, str, int]]:
        """`(tên kho, hang_loai, hang_id)` của mọi mặt hàng từng có lô nhập vào kho tới `den_ngay`."""
        return [
            (r[0], r[1], r[2])
            for r in self.db.execute(
                select(KhoHang.ten, StockLot.hang_loai, StockLot.hang_id)
                .join(KhoHang, KhoHang.id == StockLot.kho_id)
                .where(StockLot.ngay_nhap <= den_ngay)
                .distinct()
            ).all()
        ]

    # --- ghi ---
    def them(self, obj) -> None:
        self.db.add(obj)
        self.db.flush()

    def flush(self) -> None:
        self.db.flush()

    def thay_so_du(self, phan_he: str, dong: list[CongNoSoDu]) -> int:
        """Xoá MỌI số dư cũ của phân hệ rồi ghi bộ mới — mỗi file là ảnh chụp toàn bộ một ngày."""
        cu = self.db.execute(delete(CongNoSoDu).where(CongNoSoDu.phan_he == phan_he)).rowcount or 0
        self.db.add_all(dong)
        self.db.flush()
        return cu

    def so_du(self, phan_he: str, *, den_ngay: date | None = None) -> list[CongNoSoDu]:
        stmt = select(CongNoSoDu).where(CongNoSoDu.phan_he == phan_he)
        if den_ngay is not None:
            stmt = stmt.where(CongNoSoDu.ngay <= den_ngay)
        return list(self.db.execute(stmt).scalars())

    def so_du_kem_doi_tuong(self, phan_he: str, *, den_ngay: date) -> list[tuple[CongNoSoDu, str | None, str]]:
        """`(số dư, mã, tên)` — cho sổ công nợ. Đối tượng đã xoá thì bỏ (không còn ai để ghi nợ)."""
        dt = Customer if phan_he == "phai_thu" else Supplier
        return [
            (r[0], r[1], r[2])
            for r in self.db.execute(
                select(CongNoSoDu, dt.code, dt.name)
                .join(dt, dt.id == CongNoSoDu.doi_tuong_id)
                .where(CongNoSoDu.phan_he == phan_he, CongNoSoDu.ngay <= den_ngay)
            ).all()
        ]

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()
