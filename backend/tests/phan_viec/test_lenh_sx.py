"""Khâu lập lệnh: việc còn mở tới khi lệnh XUỐNG XƯỞNG, người giữ là người phụ trách của lệnh.

Chốt đơn đủ cọc thì phần mềm tự sinh lệnh Nháp chưa giao, nên đo "dòng chưa có lệnh" là việc tự đóng ngay.
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select

from app.db import SessionLocal
from app.models.bai_ghep import BaiGhep, BaiGhepThanhVien
from app.models.lsx import Lsx
from app.models.order import STATUS_CANCELLED, Order, OrderLine
from app.models.phan_viec import CACH_AI_RANH, CACH_MOT_NGUOI, VIEC_CHO, VIEC_DA_GIAO, VIEC_HUY, VIEC_XONG, PhanViecSo
from app.models.user import User
from app.repositories.audit_repo import AuditLogRepository
from app.repositories.document_sequence_repo import DocumentSequenceRepository
from app.repositories.lsx_repo import LsxRepository
from app.repositories.rbac_repo import RoleRepository
from app.services.lsx_giao import LsxGiaoService
from app.services.lsx_service import LsxService
from app.services.phan_viec import may
from app.services.sequence_service import SequenceService
from tests.phan_viec.test_may_viec import _lam, _mot, _nguoi, _nhan, _sua, _viec
from tests.test_sales_invoices_api import _headers, _sales_order

KHAU = "lap_lenh_sx"


def _svc(db) -> LsxService:
    return LsxService(db, LsxRepository(db), AuditLogRepository(db), SequenceService(DocumentSequenceRepository(db)))


def _ke_hoach(*ten: str) -> list[int]:
    """Người của vai nhận việc, có quyền Thao tác ở Lệnh sản xuất (nhận được lệnh ở màn Lệnh)."""
    ra = [_nguoi(t) for t in ten]
    with SessionLocal() as db:
        RoleRepository(db).set_permission(role_id=ra[0][1], module_key="san_xuat", can_read=True, can_create=True,
                                          can_update=True, can_reassign=True, scope="all")
        db.commit()
    return [ra[0][1], *(i for i, _v in ra)]


def _don(suffix: str, so_dong: int = 1) -> tuple[int, list[int]]:
    don, _ = _sales_order(suffix=suffix)
    with SessionLocal() as db:
        goc = db.scalars(select(OrderLine).where(OrderLine.order_id == don)).first()
        for i in range(1, so_dong):
            cot = {c.name: getattr(goc, c.name) for c in OrderLine.__table__.columns if c.name != "id"}
            db.add(OrderLine(**{**cot, "description": f"Món {i + 1}"}))
        db.commit()
    return don, _dong(don)


def _dong(don: int) -> list[int]:
    with SessionLocal() as db:
        return list(db.scalars(select(OrderLine.id).where(OrderLine.order_id == don).order_by(OrderLine.id)))


def _xuong_san_xuat(don: int) -> list[int]:
    """Như chốt đơn đủ cọc: đơn chuyển sản xuất rồi phần mềm tự sinh lệnh cho mọi dòng."""
    _sua(Order, don, san_xuat_released_at=datetime.now(timezone.utc))
    with SessionLocal() as db:
        admin = db.query(User).filter_by(username="admin").first()
        kq = _svc(db).tu_sinh_cho_don(don, actor=admin)
        assert not kq["hong"], kq
    with SessionLocal() as db:
        return list(db.scalars(select(Lsx.id).where(Lsx.order_id == don).order_by(Lsx.order_line_id)))


def _phu_trach(lsx_id: int) -> int | None:
    with SessionLocal() as db:
        return db.get(Lsx, lsx_id).nguoi_phu_trach_id


def _giao_o_man_lenh(nguoi: int, lsx_ids=(), bai_ids=()) -> None:
    with SessionLocal() as db:
        LsxGiaoService(_svc(db)).giao(lsx_ids=list(lsx_ids), bai_ghep_ids=list(bai_ids), nguoi_nhan_id=nguoi,
                                      actor=db.get(User, nguoi), owner_ids=None, phu_trach_ids=None)


def _phat(client, lsx_id: int) -> None:
    _sua(Lsx, lsx_id, trang_thai="san_sang")  # kế hoạch bấm Sẵn sàng rồi mới phát được
    r = client.post(f"/api/xep-lich/phat-hanh/{lsx_id}", headers=_headers(client))
    assert r.status_code == 200, r.text


def _con_lai(viec_id: int) -> float:
    with SessionLocal() as db:
        return db.scalar(select(PhanViecSo.con).where(PhanViecSo.viec_id == viec_id))


def _admin() -> int:
    with SessionLocal() as db:
        return db.query(User).filter_by(username="admin").first().id


def test_don_tu_sinh_lenh_thi_viec_van_mo(client):
    vai, _a = _ke_hoach("kh1")
    _nhan("lenh_san_xuat", vai)
    don, _ = _don("LSX1")
    assert _viec(KHAU, don) == []  # chưa xuống sản xuất
    lenh = _xuong_san_xuat(don)
    assert len(lenh) == 1
    v = _mot(KHAU, don)
    assert (v.trang_thai, v.nguoi_id) == (VIEC_CHO, None)


def test_phat_mot_tren_hai_con_viec_phat_het_thi_xong_dung_nguoi_phat_thu_hoi_thi_mo_lai(client):
    vai, a = _ke_hoach("kh1")
    _nhan("lenh_san_xuat", vai, CACH_AI_RANH)
    don, _ = _don("LSX2", so_dong=2)
    mot, hai = _xuong_san_xuat(don)
    _lam(may.nhan, _mot(KHAU, don).id, a)

    _phat(client, mot)
    v = _mot(KHAU, don)
    assert (v.trang_thai, _con_lai(v.id)) == (VIEC_DA_GIAO, 1)
    _phat(client, hai)
    v = _mot(KHAU, don)
    assert (v.trang_thai, v.nguoi_id, v.nguoi_xong_id) == (VIEC_XONG, a, _admin())

    r = client.delete(f"/api/xep-lich/phat-hanh/{mot}?ly_do=thiếu khổ", headers=_headers(client))
    assert r.status_code == 200, r.text
    v = _mot(KHAU, don)
    assert (v.trang_thai, v.nguoi_id) == (VIEC_DA_GIAO, a)


def test_nhan_viec_thi_lenh_co_nguoi_phu_trach_tra_lai_thi_ve_chua_giao(client):
    vai, a = _ke_hoach("kh1")
    _nhan("lenh_san_xuat", vai, CACH_AI_RANH)
    don, _ = _don("LSX3")
    lsx, = _xuong_san_xuat(don)
    v = _mot(KHAU, don)

    _lam(may.nhan, v.id, a)
    assert _phu_trach(lsx) == a
    _lam(may.tra_lai, v.id, a, "Đang kẹt việc khác")
    assert _phu_trach(lsx) is None
    assert (_mot(KHAU, don).trang_thai, _mot(KHAU, don).nguoi_id) == (VIEC_CHO, None)


def test_giao_o_man_lenh_thi_viec_sang_nguoi_do(client):
    vai, a, b = _ke_hoach("kh1", "kh2")
    _nhan("lenh_san_xuat", vai)
    don, _ = _don("LSX4")
    lsx, = _xuong_san_xuat(don)

    _giao_o_man_lenh(a, lsx_ids=[lsx])
    assert (_mot(KHAU, don).trang_thai, _mot(KHAU, don).nguoi_id) == (VIEC_DA_GIAO, a)
    _giao_o_man_lenh(b, lsx_ids=[lsx])
    assert _mot(KHAU, don).nguoi_id == b


def test_hai_lenh_giao_hai_nguoi_thi_tach_theo_dong(client):
    vai, a, b = _ke_hoach("kh1", "kh2")
    _nhan("lenh_san_xuat", vai)
    don, (d1, d2) = _don("LSX5", so_dong=2)
    mot, hai = _xuong_san_xuat(don)

    _giao_o_man_lenh(a, lsx_ids=[mot])
    giu = {v.nguoi_id: v.dong_ids for v in _viec(KHAU, don)}
    assert giu == {a: [d1], None: [d2]}
    _giao_o_man_lenh(b, lsx_ids=[hai])
    assert {v.nguoi_id: (v.dong_ids, v.trang_thai) for v in _viec(KHAU, don)} == {
        a: ([d1], VIEC_DA_GIAO), b: ([d2], VIEC_DA_GIAO)}
    _phat(client, mot)
    assert {v.nguoi_id: v.trang_thai for v in _viec(KHAU, don)} == {a: VIEC_XONG, b: VIEC_DA_GIAO}


def test_nguoi_luon_nhan_thi_lenh_tu_sinh_cung_mang_nguoi_do(client):
    vai, a = _ke_hoach("kh1")
    _nhan("lenh_san_xuat", vai, CACH_MOT_NGUOI, a)
    don, _ = _don("LSX6")
    lsx, = _xuong_san_xuat(don)
    assert _mot(KHAU, don).nguoi_id == a and _phu_trach(lsx) == a


def test_lenh_trong_bai_ghep_thi_giao_o_bai(client):
    vai, a = _ke_hoach("kh1")
    _nhan("lenh_san_xuat", vai, CACH_AI_RANH)
    don1, _ = _don("LSX7")
    don2, _ = _don("LSX8")
    mot, = _xuong_san_xuat(don1)
    hai, = _xuong_san_xuat(don2)
    with SessionLocal() as db:
        bg = BaiGhep(ma="BG-PV-1", ten="Bài hai đơn")
        db.add(bg)
        db.flush()
        db.add_all([BaiGhepThanhVien(bai_ghep_id=bg.id, lsx_id=i) for i in (mot, hai)])
        db.commit()
        bai = bg.id

    _lam(may.nhan, _mot(KHAU, don1).id, a)
    with SessionLocal() as db:
        assert db.get(BaiGhep, bai).nguoi_phu_trach_id == a
    assert (_phu_trach(mot), _phu_trach(hai)) == (a, a)
    assert _mot(KHAU, don2).nguoi_id == a


def test_huy_don_thi_viec_huy(client):
    vai, _a = _ke_hoach("kh1")
    _nhan("lenh_san_xuat", vai)
    don, _ = _don("LSX9")
    _xuong_san_xuat(don)
    _sua(Order, don, status=STATUS_CANCELLED)
    assert _mot(KHAU, don).trang_thai == VIEC_HUY
