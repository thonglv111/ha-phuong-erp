"""Thu cọc hay hủy phiếu cọc đổi đèn "Chưa đủ cọc" ở màn Xếp lịch đang mở: phải báo cho màn đó."""
from __future__ import annotations

from app.realtime import hub
from tests.test_cham_do_don_hang import _bao_gia_da_chot, admin


def test_thu_va_huy_coc_deu_bao_man_xep_lich(client, monkeypatch):
    ha = admin(client)
    d = client.post("/api/orders", json={"source_type": "bao_gia", "quotation_id": _bao_gia_da_chot(),
                                         "deposit_pct": 50}, headers=ha).json()
    su_kien: list[str] = []
    monkeypatch.setattr(hub, "gui", lambda ev, **_kw: su_kien.append(ev["type"]))

    r = client.post(f"/api/orders/{d['id']}/deposit-receipts",
                    json={"receipt_method": "cash", "amount": 500_000}, headers=ha)
    assert r.status_code == 200, r.text
    assert "xep_lich_changed" in su_kien

    su_kien.clear()
    phieu = client.get("/api/accounting/payment-receipts", headers=ha).json()["items"][0]
    r = client.post(f"/api/accounting/payment-receipts/{phieu['id']}/cancel",
                    json={"reason": "Thu nhầm"}, headers=ha)
    assert r.status_code == 200, r.text
    assert "xep_lich_changed" in su_kien
