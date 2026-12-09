"""Nghi mặt giả (spec 2026-12-09-cham-cong-nghi-mat-gia-design.md).

Luật nhãn chạy ở CI (không OpenCV). Phần chạy mô hình MiniFASNet thật chỉ chạy khi máy có OpenCV.
"""
from __future__ import annotations

import importlib.util

import pytest

from app.khuon_mat import may_chu, so_khop, xu_ly
from app.khuon_mat.mo_hinh import KetQuaDoc, cat_vung
from app.models.attendance import (
    MAT_DUNG, MAT_KHONG_CHAC, MAT_KHONG_DUNG, MAT_KHONG_RO, MAT_NGHI_GIA, AttendanceLog,
)
from app.repositories.attendance_repo import AttendanceRepository
from app.repositories.loc_don_nhan_su import LocDon
from app.services import don_anh_cham_cong
from tests.test_khuon_mat_so_khop import (  # noqa: F401
    GOC, Doc, _cac_mau, _luot, _mau, _nv, _xem, truc, vec,
)
from tests.test_khuon_mat_so_khop import db, kho  # noqa: F401

GIA = 0.05
THAT = 0.95


@pytest.fixture(autouse=True)
def _bat_nhan(monkeypatch):
    """Nhãn đang tạm tắt ở máy chủ thật; test luật nhãn thì bật lên."""
    monkeypatch.setattr(so_khop, "GAN_NHAN_MAT_GIA", True)


class DocCoDiem(Doc):
    """`doc_mat` giả có thêm điểm mặt thật theo byte của ảnh."""

    def __init__(self, bang, diem: dict[bytes, float | None]):
        super().__init__(bang)
        self.diem = diem

    def __call__(self, jpeg: bytes) -> KetQuaDoc:
        kq = super().__call__(jpeg)
        kq.mat_that = self.diem.get(jpeg)
        return kq


# --- luật nhãn ---------------------------------------------------------------------------------


@pytest.mark.parametrize("goc", [MAT_DUNG, MAT_KHONG_CHAC])
def test_diem_thap_thanh_nghi_mat_gia(goc):
    kl = so_khop.xet_mat_that(so_khop.KetLuan(goc, 0.8, lam_mau=True), GIA)
    assert (kl.ket_qua, kl.diem, kl.lam_mau) == (MAT_NGHI_GIA, 0.8, False)


def test_khong_dung_mat_giu_nguyen():
    goc = so_khop.KetLuan(MAT_KHONG_DUNG, 0.1, giong=7)
    assert so_khop.xet_mat_that(goc, GIA) is goc


@pytest.mark.parametrize("diem", [None, so_khop.NGUONG_MAT_GIA, THAT])
def test_khong_co_diem_hoac_du_diem_thi_giu_nguyen(diem):
    goc = so_khop.KetLuan(MAT_DUNG, 0.9)
    assert so_khop.xet_mat_that(goc, diem) is goc


# --- tiến trình so mặt -------------------------------------------------------------------------


def test_giong_mau_nhung_mat_gia_thi_gan_nhan_va_luu_diem(db, kho):
    a = _nv(db)
    _mau(db, kho, a, b"ma", GOC)
    luot = _luot(db, kho, a, b"x")
    xu_ly.xu_ly_mot_viec(db, DocCoDiem({b"x": GOC}, {b"x": GIA}))
    dong = _xem(db, luot)
    assert (dong.mat_ket_qua, dong.mat_that_diem) == (MAT_NGHI_GIA, pytest.approx(GIA))
    assert dong.mat_diem == pytest.approx(1.0)


def test_mat_that_thi_van_dung_va_van_luu_diem(db, kho):
    a = _nv(db)
    _mau(db, kho, a, b"ma", GOC)
    luot = _luot(db, kho, a, b"x")
    xu_ly.xu_ly_mot_viec(db, DocCoDiem({b"x": GOC}, {b"x": THAT}))
    dong = _xem(db, luot)
    assert (dong.mat_ket_qua, dong.mat_that_diem) == (MAT_DUNG, pytest.approx(THAT))


def test_luot_dau_mat_gia_khong_thanh_anh_mau(db, kho):
    luot = _luot(db, kho, _nv(db), b"x")
    xu_ly.xu_ly_mot_viec(db, DocCoDiem({b"x": GOC}, {b"x": GIA}))
    assert _xem(db, luot).mat_ket_qua == MAT_NGHI_GIA
    assert _cac_mau(db) == []


def test_khong_ro_mat_thi_khong_co_diem(db, kho):
    luot = _luot(db, kho, _nv(db), b"x")
    xu_ly.xu_ly_mot_viec(db, DocCoDiem({b"x": None}, {b"x": GIA}))
    dong = _xem(db, luot)
    assert (dong.mat_ket_qua, dong.mat_that_diem) == (MAT_KHONG_RO, None)


def test_mo_hinh_chong_gia_hong_thi_so_nhu_cu(db, kho):
    a = _nv(db)
    _mau(db, kho, a, b"ma", GOC)
    luot = _luot(db, kho, a, b"x")
    xu_ly.xu_ly_mot_viec(db, DocCoDiem({b"x": GOC}, {}))
    dong = _xem(db, luot)
    assert (dong.mat_ket_qua, dong.mat_that_diem) == (MAT_DUNG, None)


def test_loi_bao_luc_chup_khong_noi_ve_mat_that(db, kho):
    """Người chụp không được biết máy nghi mặt giả, kẻo chỉnh tới khi lọt."""
    a = _nv(db)
    assert may_chu.so_ngay(db, a, b"x", DocCoDiem({b"x": GOC}, {b"x": GIA})) == "chua_co_mau"
    _mau(db, kho, a, b"ma", GOC)
    assert may_chu.so_ngay(db, a, b"y", DocCoDiem({b"y": GOC}, {b"y": GIA})) == "dung"


# --- nhân sự lọc, đếm, giữ ảnh ------------------------------------------------------------------


def test_loc_va_dem_nhan_nghi_mat_gia(db, kho):
    a = _nv(db)
    nghi = _luot(db, kho, a, b"x", gui=False)
    _luot(db, kho, a, b"y", gui=False)
    db.get(AttendanceLog, nghi).mat_ket_qua = MAT_NGHI_GIA
    db.commit()
    repo = AttendanceRepository(db)
    dong, tong = repo.loc_logs(employee_ids=None, loc=LocDon(), q=None, limit=10, offset=0,
                               nhan=[MAT_NGHI_GIA])
    assert (tong, [d.id for d in dong]) == (1, [nghi])
    assert repo.dem_nhan_logs(employee_ids=None, loc=LocDon(), q=None)[MAT_NGHI_GIA] == 1


def test_anh_nghi_mat_gia_giu_dai():
    assert MAT_NGHI_GIA in don_anh_cham_cong.KET_QUA_GIU_DAI


# --- cắt vùng và mô hình thật -------------------------------------------------------------------


def test_cat_vung_rong_quanh_khung_mat():
    assert cat_vung(320, 320, (120, 120, 80, 80), 2.7) == (52, 52, 268, 268)


def test_cat_vung_anh_nho_thi_bot_do_rong_va_khong_ra_ngoai_anh():
    x1, y1, x2, y2 = cat_vung(320, 320, (0, 10, 100, 100), 4.0)
    assert (x1, y1) == (0, 0) and x2 <= 319 and y2 <= 319


@pytest.mark.skipif(importlib.util.find_spec("cv2") is None, reason="máy không có OpenCV")
def test_mo_hinh_that_cho_xac_suat():
    """Chạy ở tiến trình riêng: nạp OpenCV vào tiến trình pytest làm hỏng bài kiểm "web không cần OpenCV"."""
    import subprocess
    import sys
    from pathlib import Path

    ma = "\n".join([
        "import numpy as np",
        "from app.khuon_mat import mo_hinh",
        "assert len(mo_hinh.nap_mat_that()) == 2",
        "anh = np.random.default_rng(0).integers(0, 255, (320, 320, 3), dtype=np.uint8)",
        "d = mo_hinh.diem_mat_that(anh, (110, 100, 100, 120))",
        "assert d is not None and 0.0 <= d <= 1.0, d",
    ])
    kq = subprocess.run([sys.executable, "-c", ma], cwd=Path(__file__).resolve().parents[1],
                        capture_output=True, text=True, timeout=120)
    assert kq.returncode == 0, kq.stderr


def test_nhan_tam_tat_thi_chi_ghi_diem(db, kho, monkeypatch):
    monkeypatch.setattr(so_khop, "GAN_NHAN_MAT_GIA", False)
    a = _nv(db)
    _mau(db, kho, a, b"ma", GOC)
    luot = _luot(db, kho, a, b"x")
    xu_ly.xu_ly_mot_viec(db, DocCoDiem({b"x": GOC}, {b"x": GIA}))
    dong = _xem(db, luot)
    assert (dong.mat_ket_qua, dong.mat_that_diem) == (MAT_DUNG, pytest.approx(GIA))
