"""Kế hoạch vật tư: hàng đang mua bù đúng ô sau khi quy đổi đơn vị mua ra đơn vị kho (mg 0521, task 5)."""
from __future__ import annotations

import pytest

from tests.test_ke_hoach_vat_tu import (  # noqa: F401
    KHO, MAI, _giay, _lenh, _nhom, _phieu_mua, customer, db, svc,
)


def _thieu(svc, g) -> float:
    return sum(d["thieu"] for d in _nhom(svc.can_doi(), g)["dong"])


def test_giay_dat_kg_bu_nhu_cau_to_cung_kho(db, svc, customer):
    g = _giay(db)
    _lenh(db, customer, ma="LSX-QD1", giay_id=g.id, so_to_nguyen=9_000, han=MAI)
    truoc = _thieu(svc, g)
    assert truoc == pytest.approx(9_000)
    _phieu_mua(db, hang=("giay", g.id), so_luong=1_000, unit="kg", ngay_ve=MAI)
    assert _thieu(svc, g) == pytest.approx(0, abs=1)      # 1.000 kg ≈ 9.444 tờ ≥ 9.000


def test_dat_mot_nua_con_thieu_phan_con_lai(db, svc, customer):
    g = _giay(db)
    _lenh(db, customer, ma="LSX-QD2", giay_id=g.id, so_to_nguyen=9_000, han=MAI)
    _phieu_mua(db, hang=("giay", g.id), so_luong=500, unit="kg", ngay_ve=MAI)
    thieu = _thieu(svc, g)
    assert 4_200 < thieu < 4_400                          # 9.000 − ~4.722 tờ
