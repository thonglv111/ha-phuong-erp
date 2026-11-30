"""Chọn hàng của KHÁCH KHÁC ở ô tên sản phẩm phiếu tính giá — chỉ In Hà Phương, cờ `chep_hang_khach_khac`
(docs/design-ha-phuong-30-11-2026.md phần 1). Chọn là chép cấu hình, không gắn mã."""
from __future__ import annotations

import pytest

from app.config import settings
from app.db import SessionLocal
from app.models.vat_lieu_kho import VatTuInAn
from tests.test_nhom_dung_chung_kd import _QUYEN, _h, _sale_own
from tests.test_pham_vi_kd_e2e2510 import _khach

_CAU_HINH = [{"loai_thanh_phan": "to_roi", "ten": "Phiếu gửi xe", "so_luong": 0}]


@pytest.fixture
def bat(monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "chep_hang_khach_khac")


def _tp(ma: str, ten: str, cid: int, cau_hinh=_CAU_HINH) -> int:
    s = SessionLocal()
    try:
        tp = VatTuInAn(ma=ma, ten=ten, la_thanh_pham=True, customer_id=cid, don_gia=0,
                       cau_hinh_tai_ban=cau_hinh)
        s.add(tp)
        s.commit()
        return tp.id
    finally:
        s.close()


def _goi_y(client, tok, cid, q):
    r = client.get(f"/api/phieu-tinh-gia/san-pham-tai-ban?customer_id={cid}&q={q}&khach_khac=true",
                   headers=_h(tok))
    assert r.status_code == 200, r.text
    return r.json()


def test_tim_thay_hang_khach_khac_trong_pham_vi(client, bat):
    uid, tok = _sale_own("kk01", **_QUYEN)
    a = _khach("KK01A", uid)
    b = _khach("KK01B", uid)
    tp_b = _tp("TP-KK01", "Phiếu gửi xe", b)
    _tp("TP-KK01R", "Phiếu gửi xe rỗng", b, cau_hinh=[])  # chưa có cấu hình ⇒ bỏ
    _tp("TP-KK01A", "Phiếu gửi xe của A", a)              # hàng của chính khách đầu phiếu ⇒ bỏ
    ds = _goi_y(client, tok, a, "phieu gui")
    assert [x["ma"] for x in ds] == ["TP-KK01"]
    assert ds[0]["khach_ten"] == "Khách KK01B" and ds[0]["cua_khach_khac"] is True
    ct = client.get(f"/api/phieu-tinh-gia/san-pham-tai-ban/{tp_b}?customer_id={a}&khach_khac=true",
                    headers=_h(tok))
    assert ct.status_code == 200, ct.text
    assert ct.json()["khach_ten"] == "Khách KK01B" and len(ct.json()["thanh_phans"]) == 1


def test_go_rong_khong_tra_gi(client, bat):
    uid, tok = _sale_own("kk02", **_QUYEN)
    a = _khach("KK02A", uid)
    _tp("TP-KK02", "Hộp", _khach("KK02B", uid))
    assert _goi_y(client, tok, a, "") == []


def test_co_tat_thi_rong_va_404(client, monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "")
    uid, tok = _sale_own("kk03", **_QUYEN)
    a = _khach("KK03A", uid)
    tp_b = _tp("TP-KK03", "Tem nhãn", _khach("KK03B", uid))
    assert _goi_y(client, tok, a, "tem") == []
    r = client.get(f"/api/phieu-tinh-gia/san-pham-tai-ban/{tp_b}?customer_id={a}&khach_khac=true",
                   headers=_h(tok))
    assert r.status_code == 404


def test_khach_ngoai_pham_vi_khong_lot(client, bat):
    uid_a, tok_a = _sale_own("kk04_a", **_QUYEN)
    uid_c, _ = _sale_own("kk04_c", **_QUYEN)
    a = _khach("KK04A", uid_a)
    tp_c = _tp("TP-KK04", "Lịch bàn", _khach("KK04C", uid_c))
    assert _goi_y(client, tok_a, a, "lich") == []
    r = client.get(f"/api/phieu-tinh-gia/san-pham-tai-ban/{tp_c}?customer_id={a}&khach_khac=true",
                   headers=_h(tok_a))
    assert r.status_code == 404
