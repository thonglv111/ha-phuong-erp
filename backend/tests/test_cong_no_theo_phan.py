"""Công nợ phải thu đọc PHẦN (chứng từ, đơn) — Task 3 của Hóa đơn bán / mua (04/12/2026).

Mỗi phần (chứng từ, đơn) là một khoản nợ riêng: cọc cấn FIFO theo ĐƠN nên cọc đơn A không bao giờ trừ nợ
đơn B dù cùng một chứng từ; thu vượt nợ của phần đi vào quỹ tiền của đơn (tổng thu = nợ + quỹ); phiếu thu
phải chỉ đúng cặp (đơn, chứng từ); hoa hồng và CK / kê tính theo phần, ngày hoa hồng đếm từ `ngay_tinh_han`.
"""
from __future__ import annotations

from datetime import date

from app.db import SessionLocal
from app.models.accounting import (
    PAYMENT_RECEIPT_RECEIVED,
    RECEIPT_SOURCE_SALES_INVOICE,
    PaymentReceipt,
    PaymentReceiptLine,
    PhieuChiCkKe,
    SalesInvoice,
    SalesInvoiceLine,
)
from app.models.customer import Customer
from app.models.order import STATUS_ORDERED, Order, OrderLine
from app.repositories.accounting_repo import AccountingRepository
from app.services.accounting_service import _business_today as hom_nay
from app.services.accounting_service import receivable_rows
from app.services.ban_hang_cho_thu_chi import tien_cua_don
from app.services.hoa_hong_service import HoaHongService
from tests.giao_hang_fixtures import giao_het
from tests.helpers_hoa_don_ban import ghi_chung_tu, tao_chung_tu_orm
from tests.test_hoa_don_ban_api import _admin, _don, _khach
from tests.test_hoa_hong_kinh_doanh import _sales
from tests.test_sales_invoices_api import _add_deposit


def _thu(client, h, hd_id: int, tien: int, *, order_id: int | None = None, ngay: date | None = None):
    body = {"payer_name": "Khách", "receipt_method": "cash", "receipt_date": (ngay or hom_nay()).isoformat(),
            "amount": tien, "content": "Thu tiền hàng"}
    if order_id is not None:
        body["order_id"] = order_id
    return client.post(f"/api/accounting/sales-invoices/{hd_id}/receipts", json=body, headers=h)


def _gop(client, h, lines: list[dict]):
    return client.post("/api/accounting/payment-receipts/gop", headers=h, json={
        "lines": lines, "receipt_method": "cash", "receipt_date": hom_nay().isoformat()})


def _rows(kh: int, **kw) -> dict[int, dict]:
    """`{order_id: dòng công nợ}` của khách — mỗi dòng là một PHẦN."""
    with SessionLocal() as db:
        return {r["order_id"]: r for r in receivable_rows(AccountingRepository(db), customer_id=kh, **kw)}


def _hai_don_gop(client, h, suffix: str, *, tien_a: int = 1_000_000, tien_b: int = 1_000_000):
    kh = _khach(suffix)
    a, (la,) = _don(kh, f"{suffix}A", [(10, tien_a, 0)])
    b, (lb,) = _don(kh, f"{suffix}B", [(10, tien_b, 0)])
    r = ghi_chung_tu(client, h, kh, [(a, la, giao_het(a), None), (b, lb, giao_het(b), None)],
                     so=f"CT-{suffix}")
    assert r.status_code == 201, r.text
    return kh, a, b, r.json()


def test_coc_chi_can_phan_cua_don(client):
    h = _admin(client)
    kh, a, b, hd = _hai_don_gop(client, h, "P1")
    _add_deposit(a, 300_000)

    ds = client.get(f"/api/accounting/receivables/{kh}", headers=h)
    assert ds.status_code == 200, ds.text
    theo_don = {i["order_id"]: i for i in ds.json()["items"]}
    # Hai phần của CÙNG một chứng từ, mỗi phần một dòng, có `part_id` riêng.
    assert theo_don[a]["invoice_id"] == theo_don[b]["invoice_id"] == hd["id"]
    assert theo_don[a]["part_id"] != theo_don[b]["part_id"]
    assert theo_don[a]["deposit_offset_amount"] == 300_000 and theo_don[a]["remaining_amount"] == 700_000
    # Cọc đơn A không trừ nợ đơn B (điểm dễ vỡ 1).
    assert theo_don[b]["deposit_offset_amount"] == 0 and theo_don[b]["remaining_amount"] == 1_000_000
    # Màn tổng hợp đếm CHỨNG TỪ còn nợ, không đếm phần.
    tong = client.get("/api/accounting/receivables", headers=h).json()
    muc = next(i for i in tong["items"] if i["customer_id"] == kh)
    assert muc["invoice_count"] == 1 and muc["total_due"] == 1_700_000


def test_dieu_chinh_am_khong_mat_tien_thu(client):
    h = _admin(client)
    kh = _khach("P2")
    a, (la,) = _don(kh, "P2A", [(10, 1_000_000, 0)])
    ta = giao_het(a)
    r = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so="CT-P2")
    assert r.status_code == 201, r.text
    hd = r.json()
    assert _thu(client, h, hd["id"], 1_000_000).status_code == 201

    # Điều chỉnh giảm 200.000 SAU khi khách đã trả đủ: phần còn 800.000, tiền thừa không biến mất.
    with SessionLocal() as db:
        goc = db.query(SalesInvoiceLine).filter_by(sales_invoice_id=hd["id"]).one()
        tao_chung_tu_orm(
            db, customer_id=kh, loai="dieu_chinh", invoice_date=hom_nay(),
            dong=[{"order_id": a, "kind": "hang", "order_line_id": la, "delivery_trip_id": ta,
                   "goc_line_id": goc.id, "thanh_tien": -200_000, "tien_truoc_thue": -200_000}])
    with SessionLocal() as db:
        repo = AccountingRepository(db)
        phan = {r["order_id"]: r for r in receivable_rows(repo, customer_id=kh)}[a]
        assert phan["amount"] == 800_000 and phan["remaining_amount"] == 0
        assert phan["received_amount"] == 800_000
        quy = tien_cua_don(repo, [a])[0]
        # Tổng thu = nợ + quỹ: 1.000.000 = 800.000 đã trừ vào phần + 200.000 thừa, chờ trả lại khách.
        assert quy["dang_de"] == 200_000 and quy["con_lai"] == 200_000
        assert phan["received_amount"] + quy["dang_de"] == 1_000_000


def test_hoa_hong_theo_phan(client):
    h = _admin(client)
    emp, uid = _sales("P3", pct=0.05)
    with SessionLocal() as db:
        kh = Customer(code="KH-P3", name="Khách P3")
        db.add(kh)
        db.flush()
        bac = [{"den_ngay": 10, "pct": 0.10}, {"den_ngay": None, "pct": 0.05}]
        ids = []
        for ma, tien, ck in (("P3A", 1_000_000, 100_000), ("P3B", 2_000_000, 0)):
            o = Order(order_no=ma, customer_id=kh.id, status=STATUS_ORDERED, sale_user_id=uid, bac_hoa_hong=bac)
            o.lines.append(OrderLine(description="Hộp", qty=1, don_vi_tinh="cái", line_total=tien,
                                     vat_pct_estimate=10, chiet_khau=ck or None))
            db.add(o)
            db.flush()
            ids.append(o.id)
        db.commit()
        khach_id = kh.id
    a, b = ids
    with SessionLocal() as db:
        hd = tao_chung_tu_orm(
            db, customer_id=khach_id, invoice_symbol="1C26TP3", invoice_number="P3-1",
            invoice_date=date(2026, 8, 20), ngay_chung_tu=date(2026, 8, 20), ngay_tinh_han=date(2026, 8, 10),
            dong=[{"order_id": a, "thanh_tien": 1_100_000, "chiet_khau": 100_000},
                  {"order_id": b, "thanh_tien": 2_200_000}])
        hd_id = hd.id
    with SessionLocal() as db:
        db.add(PaymentReceipt(
            code="PT-P3-1", source_type=RECEIPT_SOURCE_SALES_INVOICE, order_id=a, customer_id=khach_id,
            payer_name="Khách", receipt_method="cash", status=PAYMENT_RECEIPT_RECEIVED,
            receipt_date=date(2026, 8, 25), amount=1_100_000, amount_vnd=1_100_000, content="Thu",
            lines=[PaymentReceiptLine(order_id=a, sales_invoice_id=hd_id, amount_vnd=1_100_000)]))
        db.commit()
    with SessionLocal() as db:
        khoan = HoaHongService(db).cac_khoan(date(2026, 8, 1), date(2026, 8, 31))
    assert [k["order_id"] for k in khoan] == [a]                # phần đơn B chưa thu đồng nào
    k = khoan[0]
    # Gốc = tiền thu × tỷ lệ trước VAT − CK của PHẦN A (không phải CK trải trên cả chứng từ).
    assert round(k["goc"]) == 900_000
    # Số ngày đếm từ ngày tính hạn (10/8), không phải ngày chứng từ (20/8): 15 ngày ⇒ bậc 5%.
    assert k["so_ngay"] == 15 and k["pct"] == 0.05
    assert round(k["tien"]) == 45_000


def _don_ck(client, kh: int, ma: str, tien: int, ck: int) -> tuple[int, int]:
    with SessionLocal() as db:
        o = Order(order_no=ma, customer_id=kh, status=STATUS_ORDERED)
        o.lines.append(OrderLine(description="Hộp", qty=10, don_vi_tinh="cái", line_total=tien,
                                 vat_pct_estimate=10, chiet_khau=ck or None))
        db.add(o)
        db.commit()
        return o.id, o.lines[0].id


def test_ck_ke_theo_phan_va_order_id(client):
    h = _admin(client)
    kh = _khach("P4")
    a, la = _don_ck(client, kh, "DH-P4A", 1_000_000, 100_000)
    b, lb = _don_ck(client, kh, "DH-P4B", 2_000_000, 0)
    r = ghi_chung_tu(client, h, kh, [(a, la, giao_het(a), None), (b, lb, giao_het(b), None)], so="CT-P4")
    assert r.status_code == 201, r.text
    hd = r.json()
    assert _thu(client, h, hd["id"], 1_100_000, order_id=a).status_code == 201   # thu đủ phần A
    assert _thu(client, h, hd["id"], 500_000, order_id=b).status_code == 201     # phần B mới thu một nửa

    cho = client.get("/api/accounting/ck-ke-cho-chi", headers=h).json()["items"]
    mine = [x for x in cho if x["sales_invoice_id"] == hd["id"]]
    # CK / kê đi theo PHẦN: chỉ phần A (đã thu đủ) lên hàng chờ, dòng mang `order_id`.
    assert [(x["order_id"], x["loai"], x["con"]) for x in mine] == [(a, "chiet_khau", 100_000)]

    body = {"loai": "chiet_khau", "voucher_type": "cash", "voucher_date": hom_nay().isoformat(),
            "dong": [{"sales_invoice_id": hd["id"], "amount": 100_000}]}
    # Chứng từ nhiều đơn: dòng chi phải nêu rõ đơn.
    assert client.post("/api/accounting/payment-vouchers/ck-ke", headers=h, json=body).status_code == 422
    body["dong"][0]["order_id"] = b
    assert client.post("/api/accounting/payment-vouchers/ck-ke", headers=h, json=body).status_code == 422
    body["dong"][0]["order_id"] = a
    ok = client.post("/api/accounting/payment-vouchers/ck-ke", headers=h, json=body)
    assert ok.status_code == 201, ok.text
    with SessionLocal() as db:
        dong = db.query(PhieuChiCkKe).filter_by(sales_invoice_id=hd["id"]).all()
        assert [(d.order_id, d.loai, int(d.amount_vnd)) for d in dong] == [(a, "chiet_khau", 100_000)]
        assert AccountingRepository(db).da_chi_ck_ke([hd["id"]]) == {(hd["id"], a, "chiet_khau"): 100_000}
    cho = client.get("/api/accounting/ck-ke-cho-chi", headers=h).json()["items"]
    assert not [x for x in cho if x["sales_invoice_id"] == hd["id"]]


def test_phieu_thu_sai_cap_don_chung_tu_bi_chan(client):
    h = _admin(client)
    kh, a, b, hd = _hai_don_gop(client, h, "P5")
    khac, (lk,) = _don(kh, "P5C", [(10, 500_000, 0)])           # đơn của cùng khách nhưng KHÔNG có phần

    # Phiếu thu lẻ: chứng từ nhiều đơn bắt buộc chọn đơn; đơn không thuộc chứng từ bị chặn.
    assert _thu(client, h, hd["id"], 100_000).status_code == 422
    assert _thu(client, h, hd["id"], 100_000, order_id=khac).status_code == 422
    # Không thu vượt phần: phần B chỉ nợ 1.000.000.
    assert _thu(client, h, hd["id"], 1_000_001, order_id=b).status_code == 422
    ok = _thu(client, h, hd["id"], 400_000, order_id=b)
    assert ok.status_code == 201, ok.text
    assert [(l["order_id"], l["sales_invoice_id"], l["amount"]) for l in ok.json()["lines"]] == [
        (b, hd["id"], 400_000)]

    # Phiếu thu gộp: cùng luật cặp (đơn, chứng từ).
    assert _gop(client, h, [{"sales_invoice_id": hd["id"], "amount": 10_000}]).status_code == 422
    assert _gop(client, h, [{"sales_invoice_id": hd["id"], "order_id": khac, "amount": 10_000}]).status_code == 422
    assert _gop(client, h, [{"sales_invoice_id": hd["id"], "order_id": b, "amount": 700_000}]).status_code == 422
    g = _gop(client, h, [{"sales_invoice_id": hd["id"], "order_id": a, "amount": 250_000},
                         {"sales_invoice_id": hd["id"], "order_id": b, "amount": 100_000}])
    assert g.status_code == 201, g.text
    assert sorted((l["order_id"], l["amount"]) for l in g.json()["lines"]) == [(a, 250_000), (b, 100_000)]
    # Nợ từng phần giảm đúng số của dòng thu trỏ vào nó.
    hien = _rows(kh)
    assert hien[a]["remaining_amount"] == 750_000 and hien[b]["remaining_amount"] == 500_000
    # Cùng một phần chọn hai lần trong một phiếu cũng bị chặn.
    assert _gop(client, h, [{"sales_invoice_id": hd["id"], "order_id": a, "amount": 1_000},
                            {"sales_invoice_id": hd["id"], "order_id": a, "amount": 1_000}]).status_code == 422


def test_bi_thay_the_tien_ve_quy_don(client):
    h = _admin(client)
    kh = _khach("P6")
    a, _ = _don(kh, "P6A", [(10, 1_000_000, 0)])
    with SessionLocal() as db:
        x = tao_chung_tu_orm(db, customer_id=kh, invoice_symbol="1C26TP6", invoice_number="X",
                             invoice_date=hom_nay(), dong=[{"order_id": a, "thanh_tien": 1_000_000}])
        x_id = x.id
        db.add(PaymentReceipt(
            code="PT-P6-1", source_type=RECEIPT_SOURCE_SALES_INVOICE, sales_invoice_id=x_id, customer_id=kh,
            payer_name="Khách", receipt_method="cash", status=PAYMENT_RECEIPT_RECEIVED,
            receipt_date=hom_nay(), amount=400_000, amount_vnd=400_000, content="Thu",
            lines=[PaymentReceiptLine(order_id=a, sales_invoice_id=x_id, amount_vnd=400_000)]))
        db.commit()
    assert _rows(kh)[a]["received_amount"] == 400_000            # còn là chứng từ sinh nợ

    with SessionLocal() as db:
        y = tao_chung_tu_orm(db, customer_id=kh, invoice_symbol="1C26TP6", invoice_number="Y",
                             invoice_date=hom_nay(), loai="thay_the",
                             dong=[{"order_id": a, "thanh_tien": 1_000_000}])
        gx = db.get(SalesInvoice, x_id)
        gx.status, gx.het_hieu_luc_tu, gx.thay_boi_id = "replaced", hom_nay(), y.id
        db.commit()
        y_id = y.id
    with SessionLocal() as db:
        repo = AccountingRepository(db)
        rows = receivable_rows(repo, customer_id=kh)
        # Chỉ chứng từ thay thế sinh nợ; tiền X đã thu về quỹ của ĐƠN và cấn vào Y.
        assert [(r["invoice_id"], r["order_id"]) for r in rows] == [(y_id, a)]
        assert rows[0]["deposit_offset_amount"] == 400_000 and rows[0]["direct_received_amount"] == 0
        assert rows[0]["remaining_amount"] == 600_000
        assert tien_cua_don(repo, [a]) == []                     # quỹ đã dùng hết, không có gì chờ trả lại
