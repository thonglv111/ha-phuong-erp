"""Phân hệ lương tắt (In Hà Phương): ô Xem lương, Sửa lương của Hồ sơ nhân sự bị ẩn, nên tài khoản ngân hàng
đi theo ô Thao tác (sửa thẳng) và theo Quy trình duyệt (đề nghị). Lương bật thì giữ nguyên."""
import pytest

from app.config import settings
from app.db import SessionLocal
from app.models.employee import Employee
from app.models.profile_request import ProfileUpdateRequest
from app.models.role import SCOPE_ALL
from app.models.user import User
from app.services.duyet.loai.cap_nhat_ho_so import LOAI

from .thong_bao_helpers import admin, dang_nhap, tao_nguoi

THAO_TAC = dict(can_read=True, can_create=True, can_update=True, scope=SCOPE_ALL)


def _nhan_vien(client) -> int:
    uid = tao_nguoi("tk_hcns", {"nhan_su": THAO_TAC}, phong="Phòng thử tài khoản")
    with SessionLocal() as db:
        nv = Employee(code="NV-TK", full_name="Người thử", department_id=db.get(User, uid).department_id,
                      bank_account="111", bank_name="Ngân hàng cũ",
                      status="active")
        db.add(nv)
        db.commit()
        return nv.id


def _tai_khoan(nv: int) -> tuple:
    with SessionLocal() as db:
        o = db.get(Employee, nv)
        return o.bank_account, o.bank_name, o.pit_tax_code


@pytest.mark.parametrize("tat, sau", [("luong", ("222", "Ngân hàng cũ", None)), ("", ("111", "Ngân hàng cũ", None))])
def test_sua_thang_tai_khoan(client, monkeypatch, tat, sau):
    monkeypatch.setattr(settings, "phan_he_tat", tat)
    admin(client)
    nv = _nhan_vien(client)
    # Ô trống là "không thấy nên không đổi"; mã số thuế không phải tài khoản nên vẫn khóa.
    r = client.put(f"/api/employees/{nv}", headers=dang_nhap(client, "tk_hcns"),
                   json={"full_name": "Người thử", "bank_account": "222", "bank_name": "" if tat else "Mới", "pit_tax_code": "999"})
    assert r.status_code == 200, r.text
    assert _tai_khoan(nv) == sau


@pytest.mark.parametrize("tat, chan", [("luong", False), ("", True)])
def test_duyet_de_nghi_doi_tai_khoan(client, monkeypatch, tat, chan):
    monkeypatch.setattr(settings, "phan_he_tat", tat)
    admin(client)
    nv = _nhan_vien(client)
    with SessionLocal() as db:
        yc = ProfileUpdateRequest(employee_id=nv, changes={"bank_account": "333"})
        nguoi = db.query(User).filter_by(username="tk_hcns").one()
        assert bool(LOAI.canh_bao_duyet(db, yc, nguoi)) is chan
