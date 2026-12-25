"""Nút "Làm" chỉ hiện khi người giữ việc đủ quyền lập chứng từ của khâu: mở ra rồi mới báo 403 là sai."""
from __future__ import annotations


import pytest

from app.db import SessionLocal
from app.models.order import Order
from app.models.quotation import Quote
from app.models.phan_viec import CACH_AI_RANH, CACH_MOT_NGUOI
from app.models.role import RolePermission
from app.models.stock_request import REQ_APPROVED, StockRequest, StockRequestLine
from app.models.user import User
from app.repositories.rbac_repo import RoleRepository
from app.services.phan_viec import cau_hinh, xem
from app.services.rbac_service import AuthorizationService
from tests.giao_hang_fixtures import giao_het
from tests.test_payables_api import _headers, _needed_date, _supplier
from tests.phan_viec.test_may_viec import _bao_gia, _mot, _nguoi, _nhan, _sales_order, _sua


def _cap(vai_id: int, module: str, **o) -> None:
    with SessionLocal() as db:
        db.add(RolePermission(role_id=vai_id, module_key=module, scope="all", **o))
        db.commit()


def _lam_duoc(viec_id: int, nguoi: int) -> bool:
    with SessionLocal() as db:
        the = xem.mot_viec(db, db.get(User, nguoi), AuthorizationService(RoleRepository(db)), viec_id)
    return the["actions"]["create"]


@pytest.mark.parametrize("quyen,duoc", [({}, False), ({"can_read": True}, False), ({"can_create": True}, True)])
def test_lap_don_ban_can_quyen_lap_don(client, quyen, duoc):
    ai, vai = _nguoi("sale")
    _nhan("don_hang_ban", vai, CACH_MOT_NGUOI, ai)
    if quyen:
        _cap(vai, "don_hang_ban", **quyen)
    viec = _mot("lap_don_ban", _bao_gia("BG-Q-1"))
    assert viec.nguoi_id == ai

    assert _lam_duoc(viec.id, ai) is duoc


def test_lap_don_ban_phai_thay_duoc_chinh_bao_gia_do(client):
    """Cửa `POST /api/orders` đọc phạm vi Đơn hàng bán trên báo giá: ngoài phạm vi là "Không tìm thấy báo giá"."""
    ai, vai = _nguoi("sale")
    _nhan("don_hang_ban", vai, CACH_MOT_NGUOI, ai)
    with SessionLocal() as db:
        db.add(RolePermission(role_id=vai, module_key="don_hang_ban", scope="own", can_read=True, can_create=True))
        db.commit()
    bid = _bao_gia("BG-Q-2")
    viec = _mot("lap_don_ban", bid)

    assert _the_cua(viec.id, ai)["missing"] == ["Xem báo giá này ở Đơn hàng bán"] and not _lam_duoc(viec.id, ai)
    _sua(Quote, bid, salesperson_id=ai)
    assert _the_cua(viec.id, ai)["missing"] == [] and _lam_duoc(viec.id, ai)


def _nguon_hoa_don() -> int:
    don, _ = _sales_order(total=1_000_000, suffix="Q-HD")
    with SessionLocal() as db:
        dong = db.get(Order, don).lines[0].id
    giao_het(don, {dong: 100})
    return don


def _nguon_phieu_kho() -> int:
    with SessionLocal() as db:
        yc = StockRequest(ma="YC-Q-1", loai="XUAT", trang_thai=REQ_APPROVED, nguoi_tao_id=1)
        yc.lines.append(StockRequestLine(hang_loai="vat_tu", hang_id=1, dvt="kg", sl_de_nghi=10, sl_duyet=8))
        db.add(yc)
        db.commit()
        return yc.id


def _nguon_phieu_thu() -> int:
    don, _ = _sales_order(total=1_000_000, suffix="Q-PT")
    _sua(Order, don, deposit_pct=30)
    return don


@pytest.mark.parametrize("khau,loai,module,tao_nguon", [
    ("lap_hoa_don_ban", "hoa_don_ban", "hoa_don_ban", _nguon_hoa_don),
    ("lap_phieu_kho", "phieu_kho", "kho", _nguon_phieu_kho),
    ("lap_phieu_thu", "phieu_thu", "phieu_thu", _nguon_phieu_thu),
])
@pytest.mark.parametrize("quyen,duoc", [
    ({"can_create": True}, False),  # màn lập đọc dữ liệu của chính phân hệ: thiếu quyền xem là 403
    ({"can_read": True, "can_create": True}, True),
])
def test_lap_chung_tu_can_quyen_xem_va_lap(client, khau, loai, module, tao_nguon, quyen, duoc):
    ai, vai = _nguoi("kt3")
    _cap(vai, module, **quyen)
    if khau == "lap_phieu_thu":  # thu cọc còn phải xem được chính đơn đó
        _cap(vai, "don_hang_ban", can_read=True)
    _nhan(loai, vai, CACH_MOT_NGUOI, ai)

    assert _lam_duoc(_mot(khau, tao_nguon()).id, ai) is duoc


def _the_cua(viec_id: int, nguoi: int) -> dict:
    with SessionLocal() as db:
        return xem.mot_viec(db, db.get(User, nguoi), AuthorizationService(RoleRepository(db)), viec_id)["item"]


def test_thu_coc_doi_xem_duoc_chinh_don_do(client):
    """Cửa thu cọc đọc phạm vi Đơn hàng bán: không thấy đơn thì bấm Lập phiếu thu báo "Không tìm thấy"."""
    ai, vai = _nguoi("thu")
    _nhan("phieu_thu", vai, CACH_MOT_NGUOI, ai)
    _cap(vai, "phieu_thu", can_read=True, can_create=True)
    don, _ = _sales_order(total=1_000_000, suffix="Q-COC")
    _sua(Order, don, deposit_pct=30)
    viec = _mot("lap_phieu_thu", don)

    assert _the_cua(viec.id, ai)["missing"] == ["Xem ở Đơn hàng bán"] and not _lam_duoc(viec.id, ai)
    with SessionLocal() as db:
        db.add(RolePermission(role_id=vai, module_key="don_hang_ban", scope="own", can_read=True))
        db.commit()
    assert _the_cua(viec.id, ai)["missing"] == ["Xem đơn này ở Đơn hàng bán"]
    with SessionLocal() as db:
        db.query(RolePermission).filter_by(role_id=vai, module_key="don_hang_ban").update({"scope": "all"})
        db.commit()
    assert _the_cua(viec.id, ai)["missing"] == [] and _lam_duoc(viec.id, ai)


def test_vai_nhan_phieu_thu_khong_xem_duoc_don_thi_canh_bao(client):
    _ai, vai = _nguoi("thu")
    _nhan("phieu_thu", vai, CACH_AI_RANH)
    _cap(vai, "phieu_thu", can_read=True, can_create=True)

    def canh_bao() -> list[str]:
        with SessionLocal() as db:
            return next(m for m in cau_hinh.nguoi_nhan(db)["modules"] if m["type"] == "phieu_thu")["warnings"]

    assert "cannotSeeOrder" in canh_bao()
    _cap(vai, "don_hang_ban", can_read=True)
    assert "cannotSeeOrder" not in canh_bao()


def test_the_viec_thu_tien_noi_con_thu_coc_hay_thu_hoa_don(client):
    ai, vai = _nguoi("thu")
    _nhan("phieu_thu", vai, CACH_MOT_NGUOI, ai)
    don, _ = _sales_order(total=1_000_000, suffix="Q-TOM")
    _sua(Order, don, deposit_pct=30)
    viec = _mot("lap_phieu_thu", don)
    assert _the_cua(viec.id, ai)["summary"]["depositOnly"] is False  # không xem được tiền thì không nói gì
    _cap(vai, "phieu_thu", can_read=True)
    tom = _the_cua(viec.id, ai)["summary"]
    assert (tom["amount"], tom["depositOnly"]) == (300_000, True)


def _yeu_cau_giay(client) -> int:
    h = _headers(client)
    _supplier(client, h, name="NCC Quyen Dat")
    r = client.post("/api/department-purchase-requests", json={
        "source_type": "kinh_doanh", "purpose": "Mua giấy", "needed_date": _needed_date(),
        "lines": [{"item_name": "Giấy Duplex", "unit": "tờ", "quantity": 500}],
    }, headers=h)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_dat_mua_can_quyen_lap_don_mua_va_thay_duoc_yeu_cau(client):
    """Form đơn mua dựng từ chính yêu cầu: không thấy yêu cầu phòng khác thì mở ra trống."""
    ai, vai = _nguoi("tm2")
    _nhan("don_mua_hang", vai, CACH_MOT_NGUOI, ai)
    yc = _yeu_cau_giay(client)
    viec = _mot("dat_mua", yc)
    with SessionLocal() as db:
        db.add(RolePermission(role_id=vai, module_key="thu_mua", scope="own", can_read=True))
        db.commit()
    assert _the_cua(viec.id, ai)["missing"] == ["Thêm ở Mua hàng", "Xem yêu cầu này ở Yêu cầu mua hàng"]

    with SessionLocal() as db:
        db.query(RolePermission).filter_by(role_id=vai, module_key="thu_mua").update({"can_create": True})
        db.add(RolePermission(role_id=vai, module_key="yeu_cau_mua_hang", scope="all", can_read=True))
        db.commit()
    assert _the_cua(viec.id, ai)["missing"] == [] and _lam_duoc(viec.id, ai)


def test_dai_viec_dat_mua_co_nguoi_lap_yeu_cau(client):
    ai, vai = _nguoi("tm3")
    _nhan("don_mua_hang", vai, CACH_MOT_NGUOI, ai)
    viec = _mot("dat_mua", _yeu_cau_giay(client))
    r = client.get(f"/api/phan-viec/items/{viec.id}/road", headers=_headers(client))
    assert r.status_code == 200, r.text
    assert r.json()["source"]["made"]["kind"] == "create"
