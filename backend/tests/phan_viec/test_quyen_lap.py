"""Nút "Làm" chỉ hiện khi người giữ việc đủ quyền lập chứng từ của khâu: mở ra rồi mới báo 403 là sai."""
from __future__ import annotations

import pytest

from app.db import SessionLocal
from app.models.phan_viec import CACH_MOT_NGUOI
from app.models.role import RolePermission
from app.models.user import User
from app.repositories.rbac_repo import RoleRepository
from app.services.phan_viec import xem
from app.services.rbac_service import AuthorizationService
from tests.phan_viec.test_may_viec import _bao_gia, _mot, _nguoi, _nhan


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
