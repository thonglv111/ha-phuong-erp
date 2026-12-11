"""Xuất kho âm (Sao Việt Nhật) — docs/superpowers/plans/2026-12-11-xuat-kho-am.md.

Kho chưa nhập tồn vẫn xuất được giấy và vật tư. Phần xuất quá tồn là DÒNG phiếu xuất đã ghi sổ mà
`lot_id` trống; hàng về sau tự gắn lô vào. Cờ `xuat_kho_am` tắt thì mọi thứ y như cũ.
"""
from __future__ import annotations

from app.config import get_settings
from app.phan_he import tat


# --- Cờ bật ------------------------------------------------------------------

def test_co_xuat_kho_am_mac_dinh_tat(monkeypatch):
    monkeypatch.setattr(get_settings(), "phan_he_bat", "")
    monkeypatch.setattr(get_settings(), "xuat_kho_am", False)
    assert tat("xuat_kho_am") is True


def test_co_xuat_kho_am_bat_bang_env_rieng(monkeypatch):
    monkeypatch.setattr(get_settings(), "phan_he_bat", "")
    monkeypatch.setattr(get_settings(), "xuat_kho_am", True)
    assert tat("xuat_kho_am") is False
