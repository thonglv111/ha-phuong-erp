"""Dựng dịch vụ Phiếu giao hàng từ một phiên DB. Router, loại duyệt và khâu phân việc cùng gọi một chỗ."""
from __future__ import annotations

from sqlalchemy.orm import Session

from ...repositories.delivery_repo import DeliveryRepository
from ...repositories.employee_repo import EmployeeRepository
from ...repositories.order_repo import OrderRepository
from ...repositories.rbac_repo import DepartmentRepository
from ...repositories.user_repo import UserRepository
from ..delivery_service import DeliveryService
from . import PhieuGiaoHangService


def dung_yeu_cau_kho(db: Session):
    """Service YÊU CẦU KHO của chính họ — dựng đúng như `routers/kho_request.py` đang dựng.

    Giao hàng KHÔNG tự đẻ chứng từ; nó gọi đúng cửa mà mọi bộ phận khác gọi. Nhờ vậy luật kho
    (mặt hàng có thật, đơn vị đổi được, tạo là duyệt luôn) áp cho giao hàng miễn phí.
    """
    from ...repositories.don_vi_do_repo import DonViDoRepository
    from ...repositories.document_sequence_repo import DocumentSequenceRepository
    from ...repositories.stock_lot_repo import StockLotRepository, StockThresholdRepository
    from ...repositories.stock_request_repo import StockRequestRepository
    from ...repositories.vat_lieu_kho_repo import VatLieuKhoRepository
    from ..sequence_service import SequenceService
    from ..stock_request_service import StockRequestService
    from ..vat_lieu_kho_service import VatLieuKhoService

    return StockRequestService(
        StockRequestRepository(db),
        StockLotRepository(db),
        StockThresholdRepository(db),
        SequenceService(DocumentSequenceRepository(db)),
        hang=VatLieuKhoService(VatLieuKhoRepository(db), DonViDoRepository(db)),
    )


def xuat_kho_ngay(db: Session, req, *, actor) -> str | None:
    """Người xác nhận phiếu cũng giữ kho xuất (cờ `kho_gon`): lập và ghi sổ phiếu xuất luôn, không chờ ai bấm
    thêm. Gọi SAU commit của đề nghị. Trả câu lỗi khi không ghi sổ được (vd kỳ kho đã khóa): đề nghị vẫn nằm ở
    kho chờ làm như thường."""
    from ...routers.kho_voucher import get_service
    from ..delivery_notify import kho_ghi_so_hang_giao
    from ..stock_voucher_service import StockVoucherError
    from ..thuong_mai.don_thuong_mai import DonThuongMaiError
    from ..thuong_mai.luot_xuat import LuotXuatService

    req_id = req.id
    kho = get_service(db)
    try:
        LuotXuatService(db, request_service=kho.request_service, voucher_service=kho).ghi_so_ngay(
            req=req, actor=actor)
    except (DonThuongMaiError, StockVoucherError) as e:
        db.rollback()
        return str(e)
    kho_ghi_so_hang_giao(db, req_id, actor=actor)
    return None


def dung_dich_vu(db: Session) -> PhieuGiaoHangService:
    # DeliveryService KHÔNG nối kho: lên chuyến không tự gửi kho, phiếu gom thành một đề nghị.
    delivery = DeliveryService(DeliveryRepository(db), OrderRepository(db), EmployeeRepository(db),
                               UserRepository(db), DepartmentRepository(db))
    return PhieuGiaoHangService(db, delivery=delivery, stock_requests=dung_yeu_cau_kho(db))
