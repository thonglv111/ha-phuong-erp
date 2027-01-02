"""Đơn bán bị hủy sau khi lệnh đã xuống xưởng (01/01/2027): không mở thêm công đoạn, việc làm dở vẫn khép."""
from __future__ import annotations

import pytest

from app.models.lsx import TT_DA_PHAT_HANH, Lsx
from app.models.order import STATUS_CANCELLED, Order
from app.models.san_xuat import CV_HOAN_THANH, CV_TAM_DUNG
from app.repositories.san_xuat_vat_tu_repo import SanXuatVatTuRepository
from app.services.san_xuat import board, san_luong, thuc_thi, vat_tu_de_nghi, xuong
from app.services.san_xuat.don_huy import cau_don_huy
from tests.test_sx_vat_tu_de_nghi import _T0, _dang_kho, _kh_service
from tests.test_san_xuat_xuong import (  # noqa: F401
    _mot_cv, _nguoi, admin, bat_xuong, customer, db, lsx_svc, orders,
)


def _huy_don(db, cv) -> Order:
    o = db.get(Order, db.get(Lsx, cv.lsx_id).order_id)
    o.status = STATUS_CANCELLED
    db.get(Lsx, cv.lsx_id).trang_thai = TT_DA_PHAT_HANH
    db.commit()
    return o


def _dong_xin(db, cv, sl=None) -> list[dict]:
    return [{"hang_loai": k["hang_loai"], "hang_id": k["hang_id"], **_dang_kho(k), "dvt": k["dvt"],
             "sl_yeu_cau": k["sl"] if sl is None else sl}
            for k in _kh_service(db).nhu_cau_cua_cong_viec(cv)]


def test_don_huy_chan_bat_dau_va_bao_o_man_xuong(db, orders, lsx_svc, admin, customer, bat_xuong):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer)
    qd = _nguoi(db, "qd_huy", can_update=True)
    assert not xuong.chi_tiet(db, qd, cv.lsx_id)["don_da_huy"]
    o = _huy_don(db, cv)
    with pytest.raises(ValueError, match=f"Đơn {o.order_no} đã hủy"):
        thuc_thi.bat_dau(db, user=qd, cong_viec_id=cv.id)
    assert xuong.chi_tiet(db, qd, cv.lsx_id)["don_da_huy"]
    [dong] = [d for d in xuong.danh_sach(db, qd, xuong.Loc())["items"] if d["lsx_id"] == cv.lsx_id]
    assert dong["don_da_huy"]
    assert o.order_no in board.chi_tiet_cong_viec(db, admin, None, cong_viec_id=cv.id, chi_xem=True)["don_da_huy"]


def test_viec_lam_do_van_ghi_duoc_va_ket_thuc_duoc(db, orders, lsx_svc, admin, customer, bat_xuong):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer)
    qd = _nguoi(db, "qd_do", can_update=True)
    kt = _nguoi(db, "kt_do", can_record_output=True)
    thuc_thi.bat_dau(db, user=qd, cong_viec_id=cv.id)
    _huy_don(db, cv)
    assert san_luong.tao_batch(db, user=kt, cong_viec_id=cv.id, tong=5, tot=5, hong=0, tu_giao=False)["batch_id"]
    cv.trang_thai = CV_TAM_DUNG
    db.commit()
    with pytest.raises(ValueError, match="đã hủy"):
        thuc_thi.bat_dau(db, user=qd, cong_viec_id=cv.id)            # tạm dừng rồi thì không chạy tiếp
    thuc_thi.ket_thuc(db, user=qd, cong_viec_id=cv.id)
    db.refresh(cv)
    assert cv.trang_thai == CV_HOAN_THANH


def test_viec_chung_cua_bai_chi_chan_khi_moi_don_deu_huy(db, monkeypatch):
    from types import SimpleNamespace as NS

    from app.repositories.san_xuat_repo import SanXuatRepository

    cv = NS(lsx_id=None, bai_ghep_id=3, nhom_id=None)
    don = [("DH1", STATUS_CANCELLED), ("DH2", "confirmed")]
    monkeypatch.setattr(SanXuatRepository, "don_cua_viec", lambda self, _cv: don)
    assert cau_don_huy(db, cv) is None                               # DH2 còn sống, tờ in vẫn phải chạy
    don[1] = ("DH2", STATUS_CANCELLED)
    assert cau_don_huy(db, cv).startswith("Đơn DH1, DH2 đã hủy")
    don[1] = (None, None)                                            # lệnh không gắn đơn
    assert cau_don_huy(db, cv) is None


def test_don_huy_khong_xin_vat_tu_cho_buoc_chua_bat_dau(db, orders, lsx_svc, admin, customer, bat_xuong):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer)
    o = _huy_don(db, cv)
    lines = _dong_xin(db, cv)
    with pytest.raises(ValueError, match=f"Đơn {o.order_no} đã hủy, công đoạn này chưa bắt đầu"):
        vat_tu_de_nghi.tao(db, user=admin, cong_viec_id=cv.id, can_luc=_T0, lines=lines)
    assert not SanXuatVatTuRepository(db).cac_de_nghi(cv.id)


def test_don_huy_buoc_dang_lam_van_xin_them_duoc(db, orders, lsx_svc, admin, customer, bat_xuong):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer)
    qd = _nguoi(db, "qd_xin", can_update=True)
    thuc_thi.bat_dau(db, user=qd, cong_viec_id=cv.id)
    _huy_don(db, cv)
    ra = vat_tu_de_nghi.tao(db, user=admin, cong_viec_id=cv.id, can_luc=_T0, lines=_dong_xin(db, cv))
    assert ra["stock_request_id"]


def test_don_huy_khong_tang_de_nghi_cu_cua_buoc_chua_bat_dau(db, orders, lsx_svc, admin, customer, bat_xuong):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer)
    ra = vat_tu_de_nghi.tao(db, user=admin, cong_viec_id=cv.id, can_luc=_T0, lines=_dong_xin(db, cv))
    _huy_don(db, cv)
    sua = dict(user=admin, cong_viec_id=cv.id, de_nghi_id=ra["de_nghi_id"], can_luc=_T0)
    with pytest.raises(ValueError, match="chưa bắt đầu"):
        vat_tu_de_nghi.sua(db, lines=_dong_xin(db, cv), **sua)
    # Đưa về 0 để rút đề nghị đã gửi thì vẫn được.
    vat_tu_de_nghi.sua(db, lines=_dong_xin(db, cv, sl=0), **sua)
