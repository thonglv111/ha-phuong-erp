"""Lập phiếu thu cho hóa đơn bán: khóa hóa đơn TRƯỚC khi tính phần còn phải thu (01/01/2027).

SQLite của test bỏ qua FOR UPDATE nên kiểm câu khóa và thứ tự gọi; khóa thật là việc của Postgres."""
from __future__ import annotations

import pytest

from app.repositories.accounting_repo import AccountingRepository
from app.services.accounting_service import AccountingService
from tests.test_ban_hang_cho_thu_chi import _ghi_hd, _thu_hd
from tests.test_payables_api import _headers, _hom_nay
from tests.test_sales_invoices_api import _sales_order


@pytest.fixture
def so_goi(monkeypatch):
    goi: list = []
    khoa, tinh = AccountingRepository.khoa_hoa_don_ban, AccountingService._receivable_rows
    monkeypatch.setattr(AccountingRepository, "khoa_hoa_don_ban",
                        lambda self, ids: (goi.append(("khoa", sorted(ids))), khoa(self, ids))[1])
    monkeypatch.setattr(AccountingService, "_receivable_rows",
                        lambda self, *a, **k: (goi.append(("tinh",)), tinh(self, *a, **k))[1])
    return goi


def test_cau_khoa():
    from sqlalchemy.dialects import postgresql

    cau = str(AccountingRepository.cau_khoa_hoa_don_ban([3, 1]).compile(dialect=postgresql.dialect()))
    assert cau.rstrip().endswith("FOR UPDATE") and "ORDER BY sales_invoices.id" in cau


def test_phieu_le_khoa_truoc_khi_tinh(client, so_goi):
    h = _headers(client)
    don, _kh = _sales_order(total=1_000_000, suffix="KH1")
    hd = _ghi_hd(client, h, don, "KH-1", 600_000)
    so_goi.clear()
    _thu_hd(client, h, hd["id"], 600_000)
    assert so_goi[0] == ("khoa", [hd["id"]]) and ("tinh",) in so_goi[1:]


def test_phieu_gop_khoa_moi_hoa_don_truoc_khi_tinh(client, so_goi):
    h = _headers(client)
    don, _kh = _sales_order(total=1_000_000, suffix="KH2")
    a = _ghi_hd(client, h, don, "KH-2A", 300_000)
    b = _ghi_hd(client, h, don, "KH-2B", 400_000)
    so_goi.clear()
    r = client.post("/api/accounting/payment-receipts/gop", headers=h, json={
        "receipt_method": "cash", "receipt_date": _hom_nay().isoformat(), "payer_name": "Khách",
        "lines": [{"sales_invoice_id": b["id"], "amount": 400_000}, {"sales_invoice_id": a["id"], "amount": 300_000}]})
    assert r.status_code == 201, r.text
    assert so_goi[0] == ("khoa", sorted([a["id"], b["id"]])) and ("tinh",) in so_goi[1:]
