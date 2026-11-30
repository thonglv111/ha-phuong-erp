"""Cắt kỳ theo GIỜ VN, không theo 00:00 UTC.

Vỡ thật 30/11/2026 20:34 UTC (03:34 sáng 01/12 giờ VN): chuyến về kho, lịch sử đổi ca ghi lúc đó bị
xếp sang tháng 11, tiền khoán km tháng 12 ra 0. Bộ test cũ chỉ đỏ khi chạy đúng 0h–7h sáng giờ VN
ngày đầu tháng, nên ở đây khoá thẳng mốc cắt kỳ, chạy giờ nào cũng bắt được.
"""
from __future__ import annotations

from datetime import date, datetime, timezone

from app.repositories.employee_repo import EmployeeRepository
from app.repositories.loc_danh_sach import ngay_vn
from app.services.khoan_km_service import _bien_ky


def test_ky_luong_khoan_km_bat_dau_luc_0h_gio_vn():
    tu, den = _bien_ky(2026, 12)
    assert tu == datetime(2026, 11, 30, 17, 0, tzinfo=timezone.utc)
    assert den == datetime(2026, 12, 31, 17, 0, tzinfo=timezone.utc)


def test_loc_thang_lich_su_doi_ca_bat_dau_luc_0h_gio_vn():
    assert EmployeeRepository._day_start(date(2026, 12, 1)) == datetime(
        2026, 11, 30, 17, 0, tzinfo=timezone.utc)


def test_moc_utc_luc_3h_sang_vn_la_ngay_moi():
    # SQLite trả mốc không múi giờ (coi là UTC), Postgres trả mốc có múi giờ: cả hai cùng một ngày VN.
    assert ngay_vn(datetime(2026, 11, 30, 20, 34)) == date(2026, 12, 1)
    assert ngay_vn(datetime(2026, 11, 30, 20, 34, tzinfo=timezone.utc)) == date(2026, 12, 1)
    assert ngay_vn(datetime(2026, 11, 30, 16, 59, tzinfo=timezone.utc)) == date(2026, 11, 30)
