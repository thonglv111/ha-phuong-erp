"""`GET /api/phan-viec/items/{id}/road`: đường đi quanh một việc cho ngăn việc."""
from __future__ import annotations

from tests.phan_viec.test_api_phan_viec import _ban, _get, _post
from tests.phan_viec.test_may_viec import _bao_gia, _mot


def test_nguoi_tra_lai_khong_phai_nguoi_chia_thi_het_thay_con_nguoi_chia_thay_ai_tra_va_vi_sao(client):
    n = _ban()
    v = _mot("lap_don_ban", _bao_gia("BG-DUONG-1"))
    _post(client, n["truong"], "/items/dispatch", {"itemIds": [v.id], "userId": n["a"]})

    duong = _get(client, n["a"], f"/items/{v.id}/road")
    assert duong["mode"] == "dispatch" and duong["returned"] is None
    assert duong["source"] == {"submitter": None, "approvers": [], "approvedAt": None}

    _post(client, n["a"], f"/items/{v.id}/return", {"reason": "thiếu địa chỉ"})
    _get(client, n["a"], f"/items/{v.id}", ma=404)
    _get(client, n["a"], f"/items/{v.id}/road", ma=404)

    tra = _get(client, n["truong"], f"/items/{v.id}/road")["returned"]
    assert (tra["by"]["id"], tra["reason"]) == (n["a"], "thiếu địa chỉ")
    assert tra["at"]


def test_nguoi_ngoai_khong_doc_duoc_duong(client):
    n = _ban()
    v = _mot("lap_don_ban", _bao_gia("BG-DUONG-2"))
    _get(client, n["ngoai"], f"/items/{v.id}/road", ma=404)
    assert _get(client, n["truong"], f"/items/{v.id}/road")["next"] is not None
