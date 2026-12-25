"""Truy vấn của Phiếu giao hàng."""
from __future__ import annotations

from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.customer import Customer
from ..models.kho_hang import KhoHang
from ..models.phieu_giao_hang import (
    PGH_BI_TRA_LAI, PGH_CHO_DUYET, PGH_NHAP, PhieuGiaoHang, PhieuGiaoHangDong,
)
from ..models.stock_request import REQ_CANCELLED, REQ_REJECTED, StockRequest, StockRequestLine
from ..models.thuong_mai import (
    LXTM_CHO_XUAT, LuotXuatThuongMai, LuotXuatThuongMaiDong,
)
from .document_sequence_repo import DocumentSequenceRepository


class PhieuGiaoHangRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, phieu_id: int, *, khoa: bool = False) -> PhieuGiaoHang | None:
        q = select(PhieuGiaoHang).where(PhieuGiaoHang.id == phieu_id)
        if khoa:
            q = q.with_for_update().execution_options(populate_existing=True)
        return self.db.execute(q).scalar_one_or_none()

    def khoa_khach(self, customer_id: int | None) -> None:
        """Hai người xác nhận phiếu của cùng khách xếp hàng ở đây, người sau kiểm số khi người trước
        đã chốt."""
        if customer_id:
            self.db.execute(select(Customer.id).where(Customer.id == customer_id).with_for_update())

    def khoa_kho(self, kho_id: int | None) -> None:
        """Hai khách lấy cùng mặt hàng trong một kho cũng phải xếp hàng. Thứ tự khóa luôn là
        khách → phiếu → kho, không thì hai lượt gửi khóa chéo nhau."""
        if kho_id:
            self.db.execute(select(KhoHang.id).where(KhoHang.id == kho_id).with_for_update())

    def ten_khach(self, ids) -> dict[int, str]:
        ids = {int(i) for i in ids if i is not None}
        if not ids:
            return {}
        return dict(self.db.execute(select(Customer.id, Customer.name).where(Customer.id.in_(ids))).all())

    def cap_ma(self) -> str:
        return DocumentSequenceRepository(self.db).cap_ma(
            "phieu_giao_hang", date.today().year, PhieuGiaoHang.ma, "PGH")

    def dong_cho_duyet(self) -> list[tuple[int, int, int, int | None]]:
        """`[(order_id, dòng đơn đầu cụm, số, kho_id)]` của mọi phiếu đang chờ duyệt — phần đang giữ hàng."""
        return [tuple(r) for r in self.db.execute(
            select(PhieuGiaoHangDong.order_id, PhieuGiaoHangDong.order_line_id,
                   PhieuGiaoHangDong.so_luong, PhieuGiaoHang.kho_id)
            .join(PhieuGiaoHang, PhieuGiaoHang.id == PhieuGiaoHangDong.phieu_id)
            .where(PhieuGiaoHang.trang_thai == PGH_CHO_DUYET)).all()]

    def _ma_cua_don(self, order_id: int, *dieu_kien) -> list[str]:
        return list(self.db.execute(
            select(PhieuGiaoHang.ma).join(PhieuGiaoHangDong)
            .where(PhieuGiaoHangDong.order_id == order_id, *dieu_kien)
            .distinct().order_by(PhieuGiaoHang.ma)).scalars())

    def ma_phieu_cua_don(self, order_id: int) -> list[str]:
        """Mọi phiếu (kể cả đã hủy) có dòng trỏ vào đơn."""
        return self._ma_cua_don(order_id)

    def ma_phieu_chua_gui_cua_don(self, order_id: int) -> list[str]:
        return self._ma_cua_don(
            order_id, PhieuGiaoHang.trang_thai.in_((PGH_NHAP, PGH_CHO_DUYET, PGH_BI_TRA_LAI)))

    def yeu_cau_xuat_con_song(self, phieu_id: int) -> list[StockRequest]:
        return list(self.db.execute(
            select(StockRequest).where(
                StockRequest.phieu_giao_hang_id == phieu_id, StockRequest.loai == "XUAT",
                StockRequest.trang_thai.notin_([REQ_CANCELLED, REQ_REJECTED]))
            .order_by(StockRequest.id)).scalars())

    def tm_dong_cho_xuat(self, kho_id: int, hang_ids) -> list[StockRequestLine]:
        """Dòng đề nghị kho của các lượt thương mại đang chờ xuất ở một kho."""
        return list(self.db.execute(
            select(StockRequestLine)
            .join(LuotXuatThuongMaiDong, LuotXuatThuongMaiDong.stock_request_line_id == StockRequestLine.id)
            .join(LuotXuatThuongMai, LuotXuatThuongMai.id == LuotXuatThuongMaiDong.luot_id)
            .where(LuotXuatThuongMai.kho_id == kho_id, LuotXuatThuongMai.trang_thai == LXTM_CHO_XUAT,
                   StockRequestLine.hang_id.in_(list(hang_ids)))).scalars())

    def luot_thuong_mai(self, phieu_id: int) -> list[LuotXuatThuongMai]:
        return list(self.db.execute(
            select(LuotXuatThuongMai).where(LuotXuatThuongMai.phieu_giao_hang_id == phieu_id)).scalars())
