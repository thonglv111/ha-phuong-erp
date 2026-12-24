"""Gói D2: luồng ban đầu dựng đúng bằng cách đang duyệt, chứng từ đang chờ được mở lượt."""
from __future__ import annotations

import pytest
from sqlalchemy import func, select

from app.config import settings
from app.db import SessionLocal
from app.models.duyet import DuyetLuong, DuyetLuongBan, DuyetLuot, DuyetViec
from app.models.module_notification import ModuleNotification
from app.models.purchase import PR_PENDING, PurchaseRequest
from app.models.quotation import Quote, STATUS_PENDING_APPROVAL
from app.models.role import RolePermission
from app.models.user import User
from app.repositories.quotation_repo import QuotationRepository
from app.repositories.rbac_repo import DepartmentRepository, RoleRepository
from app.repositories.user_repo import UserRepository
from app.security import hash_password
from app.services.duyet import dang_ky, luong_ban_dau, may
from app.services.rbac_service import AuthorizationService
from app.services.purchase_service import PurchaseService
from app.services.quotation_service import QuotationService
from tests.duyet.test_bao_gia_don_mua import _bg, _don
from tests.test_quotation_approval import _h, _token

BAN = {"sao_viet_nhat": ("", ""), "ha_phuong": ("thuong_mai", "duyet_don_mua")}


@pytest.fixture
def admin(client):
    return _h(_token(client))


def _ban(monkeypatch, ten: str) -> None:
    bat, tat = BAN[ten]
    monkeypatch.setattr(settings, "phan_he_bat", bat)
    monkeypatch.setattr(settings, "phan_he_tat", tat)


def _dung(**kw) -> list[str]:
    with SessionLocal() as db:
        xong = luong_ban_dau.dung_luong(db, **kw)
        db.commit()
        return xong


def _to_chuc() -> dict[str, int]:
    """Cây Khối > Tổ, thêm phòng Khác; vai duyệt đủ ba phạm vi, mỗi vai một người ở từng phòng."""
    with SessionLocal() as db:
        phong_kho, vai_kho, nguoi_kho = DepartmentRepository(db), RoleRepository(db), UserRepository(db)
        khoi = phong_kho.create(name="Khối X")
        to = phong_kho.create(name="Tổ X")
        to.parent_id = khoi.id
        khac = phong_kho.create(name="Phòng Khác")
        db.commit()
        phong = {"khoi": khoi.id, "to": to.id, "khac": khac.id}
        nguoi = {}
        for pham_vi in ("all", "department", "own"):
            vai = vai_kho.create(name=f"Duyệt {pham_vi}", department_id=khoi.id)
            vai_kho.set_permission(role_id=vai.id, module_key="bao_gia", can_read=True, scope=pham_vi,
                                   can_approve_exception=True)
            vai_kho.set_permission(role_id=vai.id, module_key="ke_toan", can_read=True, scope=pham_vi,
                                   can_approve=True)
            for ten, ma_phong in phong.items():
                u = nguoi_kho.create(username=f"{pham_vi}_{ten}", name=f"{pham_vi}_{ten}",
                                     password_hash=hash_password("matkhau123"))
                nguoi_kho.set_assignment(u, department_id=ma_phong, role_id=vai.id, is_active=True)
                nguoi[f"{pham_vi}_{ten}"] = u.id
        db.commit()
        return nguoi


def _cho(model, ma: int, chu: int) -> None:
    """Chứng từ đang chờ duyệt như trước khi có bộ máy: chỉ đổi trạng thái, không có lượt."""
    with SessionLocal() as db:
        obj = db.get(model, ma)
        if model is Quote:
            obj.status, obj.salesperson_id, obj.customer_id, obj.created_by = STATUS_PENDING_APPROVAL, chu, None, chu
        else:
            obj.status, obj.created_by_user_id = PR_PENDING, chu
        db.commit()


def _duyet_cu(model, ma: int) -> set[int]:
    """Ai bấm được nút duyệt cũ: đúng ô quyền của route, rồi đúng phép kiểm phạm vi của service."""
    with SessionLocal() as db:
        authz = AuthorizationService(RoleRepository(db))
        obj, ra = db.get(model, ma), set()
        for u in db.scalars(select(User).where(User.is_active.is_(True))):
            if model is Quote:
                if authz.can(u, "bao_gia", "approve_exception") and QuotationRepository(db).can_access(
                        quote=obj, scope=authz.scope_for(u, "bao_gia"), actor=u):
                    ra.add(u.id)
            elif authz.can(u, "ke_toan", "approve"):
                svc = PurchaseService.__new__(PurchaseService)
                svc.authz, svc.users = authz, UserRepository(db)
                if svc._co_duoc_xem(obj, u):
                    ra.add(u.id)
        return ra


def _duyet_moi(khoa: str, ma: int) -> set[int]:
    with SessionLocal() as db:
        return set(db.scalars(select(DuyetViec.nguoi_id).join(DuyetLuot, DuyetLuot.id == DuyetViec.luot_id).where(
            DuyetLuot.loai == khoa, DuyetLuot.ban_ghi_id == ma, DuyetViec.trang_thai == "pending")))


def _mo() -> None:
    with SessionLocal() as db:
        may.mo_luot_ton_dong(db)


@pytest.mark.parametrize("chu", ["own_to", "own_khoi", "department_khac"])
def test_nguoi_duyet_truoc_va_sau_bang_nhau(client, admin, monkeypatch, chu):
    nguoi = _to_chuc()
    for ban in BAN:
        _ban(monkeypatch, ban)
        _dung(ghi_de=True)
        _ban(monkeypatch, "sao_viet_nhat")  # sau khi dựng, cờ không còn được đọc
        q = _bg(client, admin)
        _cho(Quote, q["id"], nguoi[chu])
        if ban == "sao_viet_nhat":
            d = _don(client, admin)
            _cho(PurchaseRequest, d["id"], nguoi[chu])
            _mo()
            cu, moi = _duyet_cu(PurchaseRequest, d["id"]), _duyet_moi("don_mua_hang", d["id"])
            # Khác duy nhất: phạm vi phòng của đơn mua cũ chỉ tính đúng phòng, bộ máy tính cả phòng cấp trên.
            them = {nguoi["department_khoi"]} if chu == "own_to" else set()
            assert cu <= moi and moi - cu == them
        else:
            # Hà Phương: chỉ báo giá đặc thù mới phải duyệt, ép đặc thù bằng giá trị.
            with SessionLocal() as db:
                from app.models.quotation import QuoteVersion

                v = db.get(QuoteVersion, db.get(Quote, q["id"]).current_version_id)
                v.subtotal_amount = v.final_amount = 2_000_000_000
                db.commit()
            _mo()
        assert _duyet_moi("bao_gia", q["id"]) == _duyet_cu(Quote, q["id"])
        assert _duyet_cu(Quote, q["id"]), "ca thử phải có người duyệt"


def test_mo_luot_khong_gui_chuong_va_chay_lai_khong_mo_them(client, admin):
    nguoi = _to_chuc()
    q, d = _bg(client, admin), _don(client, admin)
    _cho(Quote, q["id"], nguoi["own_to"])
    _cho(PurchaseRequest, d["id"], nguoi["own_to"])
    _dung(ghi_de=True)

    def dem():
        with SessionLocal() as db:
            return (db.scalar(select(func.count()).select_from(ModuleNotification)),
                    db.scalar(select(func.count()).select_from(DuyetLuot)))

    chuong, luot = dem()
    _mo()
    assert dem() == (chuong, luot + 2)
    _mo()
    assert dem() == (chuong, luot + 2)


def test_chay_lai_khong_ghi_de_luong_da_sua(client, admin):
    def ban(loai):
        with SessionLocal() as db:
            return db.scalar(select(DuyetLuong.ban_hien_tai).where(DuyetLuong.loai == loai))

    assert _dung() == []  # migration đã dựng khi khởi tạo DB
    truoc = ban("bao_gia")
    _dung(ghi_de=True)
    assert ban("bao_gia") == truoc + 1
    assert _dung() == [] and ban("bao_gia") == truoc + 1


def test_chua_co_vai_thi_la_truong_don_vi(client, admin):
    with SessionLocal() as db:
        for p in db.scalars(select(RolePermission)):
            p.can_approve_exception = p.can_approve = False
        db.commit()
    _dung(ghi_de=True)
    with SessionLocal() as db:
        for loai in ("bao_gia", "don_mua_hang"):
            so_do = db.scalars(select(DuyetLuongBan.so_do).join(DuyetLuong, DuyetLuong.id == DuyetLuongBan.luong_id)
                               .where(DuyetLuong.loai == loai, DuyetLuongBan.so_ban == DuyetLuong.ban_hien_tai)).one()
            assert [n["who"] for n in so_do["nodes"] if n["kind"] == "step"] == [[luong_ban_dau.NGUON_TRUONG_DON_VI]]


@pytest.mark.parametrize("ban", list(BAN))
def test_so_do_dung_ra_hop_le_voi_man_quy_trinh(client, admin, monkeypatch, ban):
    """Sơ đồ dựng ra phải lưu lại được nguyên vẹn ở màn Quy trình duyệt."""
    _to_chuc()
    _ban(monkeypatch, ban)
    _dung(ghi_de=True)
    for loai in ("bao_gia", "don_mua_hang"):
        luong = client.get(f"/api/duyet/types/{loai}/flow", headers=admin).json()
        so_do = luong["graph"]
        r = client.put(f"/api/duyet/types/{loai}/flow", headers=admin,
                       json={"definition": so_do, "expectedVersion": luong["version"], "active": True})
        assert r.status_code == 200, r.text
        assert client.get(f"/api/duyet/types/{loai}/flow", headers=admin).json()["graph"] == so_do


def test_gia_tri_cao_tinh_ca_phan_ke(client, admin, monkeypatch):
    """Mốc 1 tỷ soi số lên hoá đơn: giá bán trước VAT cộng phần kê, như cổng đặc thù."""
    q = _bg(client, admin)
    that = QuotationService.exception_eval
    monkeypatch.setattr(QuotationService, "exception_eval",
                        lambda self, quote: that(self, quote) | {"subtotal": 900_000_000, "ke_amount": 200_000_000.0})
    with SessionLocal() as db:
        assert dang_ky.lay("bao_gia").doc(db, db.get(Quote, q["id"])).gia_tri["truoc_vat"] == 1_100_000_000
