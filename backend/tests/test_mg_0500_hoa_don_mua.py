"""mg 0500/0501: chuyển số hoá đơn trên đợt giao sang chứng từ Hóa đơn mua (04/12/2026).

Dựng DB SQLite theo model MỚI, thêm lại ba cột hoá đơn cũ lên `purchase_deliveries`, rồi chạy
migration: mỗi cụm (NCC, ký hiệu, số) thành MỘT hoá đơn, tiền dòng do máy chia, ba cột cũ bị gỡ.
"""
from datetime import date

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (nạp mọi model vào metadata)
from app.db import Base
from app.db_migrations import MIGRATIONS, _migrate_chep_quyen_hoa_don_mua, _migrate_hoa_don_mua
from app.models.purchase import (
    PurchaseDelivery,
    PurchaseDeliveryLine,
    PurchaseRequest,
    PurchaseRequestLine,
    Supplier,
)


def _db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        ncc = Supplier(name="NCC Cũ")
        db.add(ncc)
        db.flush()
        po = PurchaseRequest(code="PMH-1", supplier_id=ncc.id)
        db.add(po)
        db.flush()
        dong = PurchaseRequestLine(
            purchase_request_id=po.id, item_name="Giấy", quantity=1000, expected_unit_price=2200,
            discount_percent=0, vat_percent=10,
        )
        db.add(dong)
        db.flush()
        for seq, sl in enumerate((300, 300, 400), 1):
            d = PurchaseDelivery(purchase_request_id=po.id, seq_no=seq, delivery_date=date(2026, 11, seq))
            db.add(d)
            db.flush()
            db.add(PurchaseDeliveryLine(delivery_id=d.id, purchase_request_line_id=dong.id, quantity=sl))
        db.commit()
    with engine.begin() as cn:
        for cot in ("invoice_symbol VARCHAR(64)", "invoice_number VARCHAR(64)", "invoice_date DATE"):
            cn.execute(text(f"ALTER TABLE purchase_deliveries ADD COLUMN {cot}"))
        # Đợt 1 + 2 chung một hoá đơn (cả hai ngày khác nhau), đợt 3 chưa có hoá đơn.
        cn.execute(text("UPDATE purchase_deliveries SET invoice_symbol='AA/26E', invoice_number='0001', "
                        "invoice_date='2026-11-05' WHERE seq_no IN (1, 2)"))
    return engine


def test_mg_0500_gom_cum_chia_tien_va_go_cot_cu():
    engine = _db()
    with Session(engine) as db:
        _migrate_hoa_don_mua(db)
    with engine.begin() as cn:
        hd = cn.execute(text(
            "SELECT id, invoice_symbol, invoice_number, invoice_date, tien_truoc_thue_go, tien_thue_go, "
            "tong_go, status FROM purchase_invoices")).all()
        assert len(hd) == 1
        _, ky, so, ngay, truoc, thue, tong, st = hd[0]
        assert (ky, so, str(ngay), st) == ("AA/26E", "0001", "2026-11-05", "issued")
        # 600 tờ × 2.200 × 1,1 = 1.452.000 (gồm VAT); ba số gõ = tổng tiền máy tính.
        assert tong == 1_452_000 and truoc + thue == tong
        dong = cn.execute(text(
            "SELECT kind, qty, thanh_tien FROM purchase_invoice_lines ORDER BY id")).all()
        assert [(k, float(q), t) for k, q, t in dong] == [("hang", 300.0, 726_000), ("hang", 300.0, 726_000)]
    cot = {c["name"] for c in inspect(engine).get_columns("purchase_deliveries")}
    assert not ({"invoice_symbol", "invoice_number", "invoice_date"} & cot)


def test_mg_0500_chay_lai_vo_hai():
    engine = _db()
    with Session(engine) as db:
        _migrate_hoa_don_mua(db)
    with Session(engine) as db:
        _migrate_hoa_don_mua(db)
    with engine.begin() as cn:
        assert cn.execute(text("SELECT COUNT(*) FROM purchase_invoices")).scalar() == 1
    ten = [t for t, _ in MIGRATIONS]
    assert "0500_hoa_don_mua" in ten and "0501_chep_quyen_hoa_don_mua" in ten


def test_mg_0501_chep_quyen_tu_thu_mua_va_idempotent():
    engine = _db()
    with engine.begin() as cn:
        cn.execute(text("INSERT INTO departments (id, code, name, created_at) VALUES (1, 'P', 'P', CURRENT_TIMESTAMP)"))
        cn.execute(text("INSERT INTO roles (id, name, department_id, created_at) VALUES (1, 'Mua', 1, CURRENT_TIMESTAMP), (2, 'Doc', 1, CURRENT_TIMESTAMP)"))
        cn.execute(text("INSERT INTO modules (key, label, created_at) VALUES ('thu_mua', 'Mua', CURRENT_TIMESTAMP)"))
        cn.execute(text(
            "INSERT INTO role_permissions (module_key, role_id, can_read, can_create, can_update, can_delete, scope) "
            "VALUES ('thu_mua', 1, 1, 1, 1, 0, 'all'), ('thu_mua', 2, 1, 0, 0, 0, 'all')"))
    for _ in range(2):
        with Session(engine) as db:
            _migrate_chep_quyen_hoa_don_mua(db)
    with engine.begin() as cn:
        rows = cn.execute(text(
            "SELECT role_id, can_read, can_create, can_update, can_delete, can_cancel FROM role_permissions "
            "WHERE module_key = 'hoa_don_mua'")).all()
        assert [tuple(r) for r in rows] == [(1, 1, 1, 1, 0, 1)]  # chỉ vai có Thao tác thu_mua
