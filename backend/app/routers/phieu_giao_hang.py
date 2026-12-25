"""API Phiếu giao hàng. Lập + xác nhận = ô Lập phiếu (create); sửa + hủy = update; khách trả = handover; tiền = view_cost."""
from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_authorization_service, require_permission
from ..models.role import SCOPE_OWN
from ..models.user import User
from ..repositories.delivery_repo import DeliveryRepository
from ..repositories.employee_repo import EmployeeRepository
from ..repositories.order_repo import OrderRepository
from ..repositories.rbac_repo import DepartmentRepository
from ..repositories.user_repo import UserRepository
from ..services.delivery_service import DeliveryService
from ..services.phieu_giao_hang import (
    PhieuGiaoHangConflict, PhieuGiaoHangError, PhieuGiaoHangNotFound, PhieuGiaoHangService,
)
from ..services.rbac_service import AuthorizationService
from .delivery import _stock_request_service

MODULE = "phieu_giao_hang"

router = APIRouter(prefix="/api/phieu-giao-hang", tags=["phieu-giao-hang"])


def get_service(db: Annotated[Session, Depends(get_db)]) -> PhieuGiaoHangService:
    # DeliveryService KHÔNG nối kho: lên chuyến không tự gửi kho, phiếu gom thành một đề nghị.
    delivery = DeliveryService(DeliveryRepository(db), OrderRepository(db), EmployeeRepository(db),
                               UserRepository(db), DepartmentRepository(db))
    return PhieuGiaoHangService(db, delivery=delivery, stock_requests=_stock_request_service(db))


Service = Annotated[PhieuGiaoHangService, Depends(get_service)]
Db = Annotated[Session, Depends(get_db)]
Authz = Annotated[AuthorizationService, Depends(get_authorization_service)]
Reader = Annotated[User, Depends(require_permission(MODULE, "read"))]
Writer = Annotated[User, Depends(require_permission(MODULE, "create"))]
Editor = Annotated[User, Depends(require_permission(MODULE, "update"))]
Returner = Annotated[User, Depends(require_permission(MODULE, "handover"))]


class DongIn(BaseModel):
    order_id: int
    order_line_id: int
    so_luong: int


class PhieuIn(BaseModel):
    customer_id: int
    kho_id: int | None = None
    ngay_giao: date
    dia_chi: str = Field("", max_length=500)
    nguoi_nhan: str | None = Field(None, max_length=255)
    sdt_nguoi_nhan: str | None = Field(None, max_length=30)
    bien_so_xe: str | None = Field(None, max_length=30)
    ghi_chu: str | None = Field(None, max_length=1000)
    in_khong_tien: bool = False
    dong: list[DongIn] = Field(min_length=1, max_length=500)


class PhieuSuaIn(PhieuIn):
    ban: int


class BanIn(BaseModel):
    ban: int


class TraDongIn(BaseModel):
    dong_id: int
    so_luong: int = Field(gt=0)


class TraHangIn(BanIn):
    dong: list[TraDongIn] = Field(min_length=1, max_length=500)


class HuyIn(BanIn):
    ly_do: str = Field(max_length=500)


def _loi(e: PhieuGiaoHangError) -> HTTPException:
    ma = (status.HTTP_404_NOT_FOUND if isinstance(e, PhieuGiaoHangNotFound)
          else status.HTTP_409_CONFLICT if isinstance(e, PhieuGiaoHangConflict)
          else status.HTTP_400_BAD_REQUEST)
    return HTTPException(status_code=ma, detail=str(e))


def _scope(authz: AuthorizationService, user: User) -> str:
    return authz.scope_for(user, MODULE) or SCOPE_OWN


def _ghi(db: Session, lam):
    try:
        ra = lam()
        db.commit()
    except PhieuGiaoHangError as e:
        db.rollback()
        raise _loi(e) from None
    return ra


def _chi_tiet(svc, authz, user, phieu_id: int) -> dict:
    try:
        return svc.chi_tiet(phieu_id, actor=user, scope=_scope(authz, user),
                            xem_tien=authz.can(user, MODULE, "view_cost"))
    except PhieuGiaoHangError as e:
        raise _loi(e) from None


@router.get("/don-lay-duoc")
def don_lay_duoc(svc: Service, authz: Authz, user: Reader, khach_id: int | None = None,
                 q: str | None = Query(None, max_length=100), trang: int = Query(1, ge=1)) -> dict:
    return svc.don_lay_duoc(actor=user, scope=_scope(authz, user), khach_id=khach_id, q=q, trang=trang)


@router.get("/hang-cua-don")
def hang_cua_don(svc: Service, authz: Authz, user: Reader,
                 order_ids: list[int] = Query(..., max_length=100), kho_id: int | None = None) -> list[dict]:
    try:
        return svc.hang_cua_don(order_ids=order_ids, actor=user, scope=_scope(authz, user), kho_id=kho_id,
                                xem_tien=authz.can(user, MODULE, "view_cost"))
    except PhieuGiaoHangError as e:
        raise _loi(e) from None


@router.post("", status_code=status.HTTP_201_CREATED)
def lap(body: PhieuIn, svc: Service, db: Db, authz: Authz, user: Writer) -> dict:
    p = _ghi(db, lambda: svc.luu(id=None, data=body.model_dump(), ban=None, actor=user,
                                 scope=_scope(authz, user)))
    return _chi_tiet(svc, authz, user, p.id)


@router.get("/{phieu_id}")
def chi_tiet(phieu_id: int, svc: Service, authz: Authz, user: Reader) -> dict:
    return _chi_tiet(svc, authz, user, phieu_id)


@router.put("/{phieu_id}")
def sua(phieu_id: int, body: PhieuSuaIn, svc: Service, db: Db, authz: Authz, user: Editor) -> dict:
    _ghi(db, lambda: svc.luu(id=phieu_id, data=body.model_dump(), ban=body.ban, actor=user,
                             scope=_scope(authz, user)))
    return _chi_tiet(svc, authz, user, phieu_id)


@router.post("/{phieu_id}/xac-nhan")
def xac_nhan(phieu_id: int, body: BanIn, svc: Service, db: Db, authz: Authz, user: Writer) -> dict:
    _p, req = _ghi(db, lambda: svc.xac_nhan(phieu_id, ban=body.ban, actor=user, scope=_scope(authz, user)))
    svc.stock_requests.thong_bao_yeu_cau_moi(req)  # SAU commit, không thì kho chưa thấy đề nghị
    return _chi_tiet(svc, authz, user, phieu_id)


@router.post("/{phieu_id}/tra-hang")
def tra_hang(phieu_id: int, body: TraHangIn, svc: Service, db: Db, authz: Authz, user: Returner) -> dict:
    _p, req = _ghi(db, lambda: svc.tra_hang(phieu_id, dong=[d.model_dump() for d in body.dong], ban=body.ban,
                                             actor=user, scope=_scope(authz, user)))
    svc.stock_requests.thong_bao_yeu_cau_moi(req)
    return _chi_tiet(svc, authz, user, phieu_id)


@router.post("/{phieu_id}/huy")
def huy(phieu_id: int, body: HuyIn, svc: Service, db: Db, authz: Authz, user: Editor) -> dict:
    _ghi(db, lambda: svc.huy(phieu_id, ly_do=body.ly_do, ban=body.ban, actor=user, scope=_scope(authz, user)))
    return _chi_tiet(svc, authz, user, phieu_id)
