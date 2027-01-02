"""Ô "Xuất từ kho" lúc lập phiếu xuất: yêu cầu ghi kho nào thì gợi ý kho đó, kho đó hết hàng mới gợi ý kho
nhiều hàng nhất (DNX00491 ghi Vật tư cửa hàng mà chọn sẵn Vật tư xưởng nên ghi sổ bị chặn)."""
from types import SimpleNamespace

import pytest

from app.services.stock_request_service import StockRequestService

HANG = ("vat_tu", 7)


@pytest.mark.parametrize("kho_yeu_cau, ton, mong", [
    (4, {4: 5.0, 2: 900.0}, 4),
    (4, {2: 900.0}, 2),
    (4, {4: 0.0, 2: 900.0}, 2),
    (None, {4: 5.0, 2: 900.0}, 2),
    (4, {}, None),
])
def test_goi_y_kho_theo_yeu_cau(kho_yeu_cau, ton, mong):
    lots = SimpleNamespace(on_hand_by_kho=lambda hangs: {h: dict(ton) for h in hangs})
    svc = StockRequestService(SimpleNamespace(db=None), lots, None, None)
    dong = SimpleNamespace(hang_loai=HANG[0], hang_id=HANG[1], dai=None, rong=None, dinh_luong=None, kho_giay_id=None)
    assert svc.goi_y_kho_xuat(SimpleNamespace(kho_id=kho_yeu_cau, lines=[dong])) == mong
