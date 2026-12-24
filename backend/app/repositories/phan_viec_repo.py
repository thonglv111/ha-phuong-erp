"""Truy vấn của phân việc: nạp chứng từ nguồn theo lô id. Không chứa công thức nghiệp vụ."""
from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..models.order import Order
from ..models.purchase import DepartmentPurchaseRequest
from ..models.quotation import Quote
from ..models.stock_request import StockRequest


class PhanViecRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def trang_thai_bao_gia(self, ids: Sequence[int]) -> dict[int, str]:
        return {i: s for i, s in self.db.execute(
            select(Quote.id, Quote.status).where(Quote.id.in_(ids))).all()}

    def don_ban(self, ids: Sequence[int]) -> list[Order]:
        return list(self.db.scalars(
            select(Order).where(Order.id.in_(ids)).options(selectinload(Order.lines))))

    def yeu_cau_mua(self, ids: Sequence[int]) -> list[DepartmentPurchaseRequest]:
        return list(self.db.scalars(
            select(DepartmentPurchaseRequest).where(DepartmentPurchaseRequest.id.in_(ids))))

    def yeu_cau_kho(self, ids: Sequence[int]) -> list[StockRequest]:
        return list(self.db.scalars(
            select(StockRequest).where(StockRequest.id.in_(ids)).options(selectinload(StockRequest.lines))))
