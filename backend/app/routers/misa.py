"""Nhập / xuất qua lại với MISA (docs/spec-dong-bo-misa.md, 30/11/2026).

Quyền đi theo đúng màn đang giữ dữ liệu: khách hàng theo `khach_hang`, NCC theo `nha_cung_cap`,
vật tư theo CẢ HAI danh mục `dm_giay` + `dm_vat_tu` (một file MISA chứa cả hai), số dư công nợ theo
`bao_cao_cong_no` mức "Sửa" — cùng cửa với khoá kỳ, vì nó đổi số đầu kỳ của sổ.

Xuất "Tổng hợp công nợ" không nằm ở đây: dùng lại `GET /api/accounting/reports/receivables.xlsx`
và `payables.xlsx` — hai file đó đã theo khuôn MISA.

Nhập: `mode=preview` chạy y lượt thật rồi rollback; `mode=commit` ghi. File sai khuôn ⇒ 422.
"""
from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import (
    get_authorization_service,
    get_customer_service,
    require_all_permissions,
    require_permission,
)
from ..models.role import SCOPE_ALL
from ..models.user import User
from ..phan_he import MISA, chan_khi_tat
from ..services import misa_dong_bo as db_misa
from ..services.rbac_service import AuthorizationService
from ..services.customer_service import CustomerService
from ..services.misa_excel import MEDIA_XLSX, MisaSaiKhuon
from ..tai_len import TRAN_EXCEL, doc_gioi_han

# Bản cài tắt phân hệ `misa` (In Hà Phương) ⇒ mọi đường 404, nút ở giao diện cũng ẩn theo `useTat`.
router = APIRouter(prefix="/api/misa", tags=["misa"], dependencies=[Depends(chan_khi_tat(MISA))])

MODULE_KHACH = "khach_hang"
MODULE_NCC = "nha_cung_cap"
MODULE_GIAY = "dm_giay"
MODULE_VAT_TU = "dm_vat_tu"
MODULE_BAO_CAO = "bao_cao_cong_no"

Db = Annotated[Session, Depends(get_db)]
Mode = Annotated[str, Query(pattern="^(preview|commit)$")]


class DongBaoOut(BaseModel):
    dong: int
    ly_do: str


class NhapMisaOut(BaseModel):
    hop_le: bool
    da_ghi: bool
    tong_dong: int
    tao_moi: int
    cap_nhat: int
    khong_doi: int
    loi: list[DongBaoOut]
    canh_bao: list[DongBaoOut]
    # Riêng số dư công nợ.
    ngay: date | None = None
    tong_no: int = 0
    tong_co: int = 0
    thay_cu: int = 0


def _ra(kq: db_misa.KetQua) -> NhapMisaOut:
    return NhapMisaOut(
        hop_le=kq.hop_le, da_ghi=kq.da_ghi, tong_dong=kq.tong_dong, tao_moi=kq.tao_moi,
        cap_nhat=kq.cap_nhat, khong_doi=kq.khong_doi,
        loi=[DongBaoOut(dong=b.dong, ly_do=b.ly_do) for b in kq.loi],
        canh_bao=[DongBaoOut(dong=b.dong, ly_do=b.ly_do) for b in kq.canh_bao],
        ngay=kq.ngay, tong_no=kq.tong_no, tong_co=kq.tong_co, thay_cu=kq.thay_cu,
    )


def _file(content: bytes, ten: str) -> Response:
    return Response(content=content, media_type=MEDIA_XLSX,
                    headers={"Content-Disposition": f'attachment; filename="{ten}"'})


def _chay(ham, *args, **kw) -> NhapMisaOut:
    try:
        return _ra(ham(*args, **kw))
    except MisaSaiKhuon as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from None


# --- khách hàng ---
@router.get("/khach-hang.xlsx")
def xuat_khach(
    svc: Annotated[CustomerService, Depends(get_customer_service)],
    authz: Annotated[AuthorizationService, Depends(get_authorization_service)],
    user: Annotated[User, Depends(require_permission(MODULE_KHACH, "read"))],
) -> Response:
    """Khách trong phạm vi người gọi — như nút Xuất Excel của màn Khách hàng."""
    khach = svc.list_scoped_all(scope=authz.scope_for(user, MODULE_KHACH) or "own", actor=user)
    return _file(db_misa.xuat_khach(khach), "Khach_hang.xlsx")


@router.post("/khach-hang", response_model=NhapMisaOut)
def nhap_khach(
    db: Db,
    svc: Annotated[CustomerService, Depends(get_customer_service)],
    authz: Annotated[AuthorizationService, Depends(get_authorization_service)],
    user: Annotated[User, Depends(require_all_permissions((MODULE_KHACH, "create"), (MODULE_KHACH, "update")))],
    file: UploadFile = File(...),
    mode: Mode = "preview",
) -> NhapMisaOut:
    pham_vi = authz.scope_for(user, MODULE_KHACH) or "own"
    ids = None if pham_vi == SCOPE_ALL else {
        k.id for k in svc.list_scoped_all(scope=pham_vi, actor=user)
    }
    return _chay(db_misa.nhap_khach, db, doc_gioi_han(file, TRAN_EXCEL, cho_rong=True),
                 actor=user, id_trong_pham_vi=ids, ghi=(mode == "commit"))


# --- nhà cung cấp ---
@router.get("/nha-cung-cap.xlsx")
def xuat_ncc(db: Db, _user: Annotated[User, Depends(require_permission(MODULE_NCC, "read"))]) -> Response:
    return _file(db_misa.xuat_ncc(db), "Nha_cung_cap.xlsx")


@router.post("/nha-cung-cap", response_model=NhapMisaOut)
def nhap_ncc(
    db: Db,
    user: Annotated[User, Depends(require_all_permissions((MODULE_NCC, "create"), (MODULE_NCC, "update")))],
    file: UploadFile = File(...),
    mode: Mode = "preview",
) -> NhapMisaOut:
    return _chay(db_misa.nhap_ncc, db, doc_gioi_han(file, TRAN_EXCEL, cho_rong=True),
                 actor=user, ghi=(mode == "commit"))


# --- danh mục vật tư (giấy + vật tư khác) ---
@router.get("/vat-tu.xlsx")
def xuat_vat_tu(
    db: Db,
    _user: Annotated[User, Depends(require_all_permissions((MODULE_GIAY, "read"), (MODULE_VAT_TU, "read")))],
    tu_ngay: date | None = None,
    den_ngay: date | None = None,
) -> Response:
    den = den_ngay or date.today()
    tu = tu_ngay or date(den.year, 1, 1)
    if tu > den:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Từ ngày phải trước đến ngày.")
    return _file(db_misa.xuat_vat_tu(db, tu_ngay=tu, den_ngay=den), "DANH MUC VAT TU.xlsx")


@router.post("/vat-tu", response_model=NhapMisaOut)
def nhap_vat_tu(
    db: Db,
    user: Annotated[User, Depends(require_all_permissions(
        (MODULE_GIAY, "create"), (MODULE_GIAY, "update"),
        (MODULE_VAT_TU, "create"), (MODULE_VAT_TU, "update"),
    ))],
    file: UploadFile = File(...),
    mode: Mode = "preview",
) -> NhapMisaOut:
    return _chay(db_misa.nhap_vat_tu, db, doc_gioi_han(file, TRAN_EXCEL, cho_rong=True),
                 actor=user, ghi=(mode == "commit"))


# --- số dư công nợ ---
@router.post("/so-du/{phan_he}", response_model=NhapMisaOut)
def nhap_so_du(
    db: Db,
    phan_he: str,
    user: Annotated[User, Depends(require_permission(MODULE_BAO_CAO, "update"))],
    file: UploadFile = File(...),
    mode: Mode = "preview",
) -> NhapMisaOut:
    if phan_he not in (db_misa.PHAN_HE_THU, db_misa.PHAN_HE_TRA):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không có phân hệ này.")
    return _chay(db_misa.nhap_so_du, db, doc_gioi_han(file, TRAN_EXCEL, cho_rong=True),
                 phan_he=phan_he, actor=user, ghi=(mode == "commit"))
