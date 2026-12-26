"""Nhận hàng về kho mà đơn vị dòng đơn không có trong danh mục: câu báo phải chỉ đúng chỗ sửa.

Thành phẩm vừa đẻ trong chính lần ghi này bị hoàn tác theo, nên bảo người dùng mở nó ở Cấu hình
danh mục ▸ Thành phẩm là chỉ vào một món không tồn tại."""
from __future__ import annotations

import pytest

from app.db import SessionLocal
from app.services.san_xuat.kho import _he_so_cho_nhap
from app.services.thanh_pham_khai_bao import _khai_moi


def test_mon_vua_de_chua_co_don_vi_thi_bao_them_don_vi_vao_danh_muc(client):
    with SessionLocal() as db:
        tp = _khai_moi(db, customer_id=None, ten="Thẻ nhân viên", dvt="thẻ")
        with pytest.raises(ValueError) as e:
            _he_so_cho_nhap(db, None, tp, "to")
        assert str(e.value) == (
            "Đơn vị «thẻ» của dòng đơn «Thẻ nhân viên» chưa có trong danh mục nên chưa nhập kho được. "
            "Thêm đơn vị «thẻ» ở Cấu hình danh mục ▸ Đơn vị & quy đổi rồi làm lại."
        )


def test_mon_da_co_san_chua_khai_don_vi_thi_bao_khai_o_thanh_pham(client):
    with SessionLocal() as db:
        _khai_moi(db, customer_id=None, ten="Thẻ cũ", dvt="thẻ")
        db.commit()
    with SessionLocal() as db:
        from app.models.vat_lieu_kho import VatTuInAn

        tp = db.query(VatTuInAn).filter(VatTuInAn.ten == "Thẻ cũ").one()
        with pytest.raises(ValueError, match="khai ở Cấu hình danh mục ▸ Thành phẩm rồi gửi lại"):
            _he_so_cho_nhap(db, None, tp, "to")
