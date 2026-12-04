"""Dữ liệu chứng từ bán (04/12/2026): giá trị theo cặp (dòng đơn, lượt), dựng phần theo đơn, migration
chuyển hóa đơn cũ, chuỗi rỗng thành NULL."""
from __future__ import annotations

from datetime import date

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.db_migrations import _migrate_chung_tu_ban
from app.models.accounting import (
    SalesInvoice,
    SalesInvoiceLine,
    SalesInvoicePart,
)
from app.models.customer import Customer
from app.models.order import Order, OrderLine, STATUS_ORDERED
from app.repositories.delivery_repo import DeliveryRepository
from app.services.accounting_service import _order_total_with_vat
from app.services.chi_ck_ke import ck_ke_luot
from app.services.hoa_don_ban.gia_tri_luot import GiaTriDong, gia_tri_theo_dong_luot
from app.services.hoa_don_ban.phan import dung_lai_phan
from app.services.hoa_don_theo_giao import gia_tri_luot_giao
from tests.conftest import phien_da_seed
from tests.giao_hang_fixtures import giao_het


@pytest.fixture
def db():
    yield from phien_da_seed()


def _don(db, suffix: str, dong: list[dict], *, khach: Customer | None = None, contact_id=None) -> Order:
    if khach is None:
        khach = Customer(code=f"KH-CT-{suffix}", name=f"Khách chứng từ {suffix}", payment_term_days=30)
        db.add(khach)
        db.flush()
    don = Order(order_no=f"DH-CT-{suffix}", customer_id=khach.id, status=STATUS_ORDERED, ordered_at=None,
                contact_id=contact_id)
    for d in dong:
        don.lines.append(OrderLine(description="Hộp", qty=d["qty"], don_vi_tinh="cái",
                                   line_total=d["tien"], vat_pct_estimate=d.get("vat", 0),
                                   chiet_khau=d.get("ck"), ke_gia=d.get("ke")))
    db.add(don)
    db.commit()
    return don


def test_gia_tri_theo_dong_luot_khop_tong_cu(db):
    # Số lẻ cố ý: mọi dòng làm tròn khác nhau theo cộng dồn.
    don = _don(db, "A", [
        {"qty": 3, "tien": 1001, "vat": 8, "ck": 10, "ke": 7},
        {"qty": 7, "tien": 2503, "vat": 10, "ck": 100, "ke": 31},
        {"qty": 5, "tien": 999, "vat": 0, "ck": 17},
    ])
    l1, l2, l3 = (ln.id for ln in don.lines)
    t1 = giao_het(don.id, {l1: 1, l2: 3, l3: 2})
    t2 = giao_het(don.id, {l1: 2, l2: 2})
    t3 = giao_het(don.id, {l2: 2, l3: 3})

    ket_qua = gia_tri_theo_dong_luot(db, don.id)
    assert all(isinstance(v, GiaTriDong) for v in ket_qua.values())
    assert {k[2] for k in ket_qua} == {t1, t2, t3}
    assert {k[1] for k in ket_qua} == {"trip"}

    db.expire_all()
    don = db.get(Order, don.id)
    trips = DeliveryRepository(db).luot_khach_da_nhan_cua_don(don.id)
    cu = gia_tri_luot_giao(don, trips)
    ck_ke = ck_ke_luot(don, trips)
    for r in cu:
        dong = [v for k, v in ket_qua.items() if k[2] == r["trip_id"]]
        assert sum(v.thanh_tien for v in dong) == r["gia_tri"]
        assert (sum(v.chiet_khau for v in dong), sum(v.ke_gia for v in dong)) == ck_ke[r["trip_id"]]
        assert all(v.tien_thue == v.thanh_tien - v.tien_truoc_thue for v in dong)
    # Giao đủ: tổng các lượt của đơn bằng đúng tổng đơn gồm VAT, và qty từng dòng bằng số đã giao.
    assert sum(v.thanh_tien for v in ket_qua.values()) == _order_total_with_vat(don)
    assert sum(v.qty_giao for k, v in ket_qua.items() if k[0] == l2) == 7
    assert ket_qua[(l1, "trip", t2)].qty_giao == 2
    assert (l3, "trip", t2) not in ket_qua  # dòng không có trong lượt thì không có khoá


def test_dung_lai_phan_hai_don(db):
    khach = Customer(code="KH-CT-P", name="Khách gộp", payment_term_days=30)
    db.add(khach)
    db.flush()
    don_a = _don(db, "PA", [{"qty": 10, "tien": 1000, "vat": 10}], khach=khach, contact_id=11)
    don_b = _don(db, "PB", [{"qty": 4, "tien": 2000, "vat": 8, "ck": 40, "ke": 20}], khach=khach, contact_id=22)
    la, lb = don_a.lines[0].id, don_b.lines[0].id
    ta, tb = giao_het(don_a.id), giao_het(don_b.id)
    ka, kb = gia_tri_theo_dong_luot(db, don_a.id), gia_tri_theo_dong_luot(db, don_b.id)
    ga, gb = ka[(la, "trip", ta)], kb[(lb, "trip", tb)]

    hd = SalesInvoice(customer_id=khach.id, customer_name_snapshot=khach.name, amount_vnd=0,
                      ngay_chung_tu=date(2026, 12, 4), ngay_tinh_han=date(2026, 12, 4),
                      ke_thue_tndn_pct=20.0)
    db.add(hd)
    db.flush()
    for don, lid, tid, g in ((don_a, la, ta, ga), (don_b, lb, tb, gb)):
        db.add(SalesInvoiceLine(
            sales_invoice_id=hd.id, kind="hang", order_id=don.id, order_line_id=lid,
            delivery_trip_id=tid, qty=g.qty_giao, don_gia=g.don_gia, vat_pct=g.vat_pct,
            tien_truoc_thue=g.tien_truoc_thue, tien_thue=g.tien_thue, thanh_tien=g.thanh_tien,
            chiet_khau=g.chiet_khau, ke_gia=g.ke_gia))
    db.add(SalesInvoiceLine(sales_invoice_id=hd.id, kind="khac", order_id=don_a.id, dien_giai="Cước",
                            tien_truoc_thue=50, thanh_tien=50))
    parts = dung_lai_phan(db, hd)
    db.commit()

    assert [p.order_id for p in parts] == sorted([don_a.id, don_b.id])
    pa = next(p for p in parts if p.order_id == don_a.id)
    pb = next(p for p in parts if p.order_id == don_b.id)
    assert pa.amount_vnd == ga.thanh_tien + 50 == 1150 and pa.contact_id == 11
    assert pb.amount_vnd == gb.thanh_tien == 2160 and pb.contact_id == 22
    assert (pb.chiet_khau, pb.ke_gia, pb.ke_thue_tndn) == (40, 20, 4)
    assert hd.amount_vnd == pa.amount_vnd + pb.amount_vnd == 3310
    assert hd.tien_truoc_thue + hd.tien_thue == hd.amount_vnd
    assert (sum(p.chiet_khau for p in parts), sum(p.ke_gia for p in parts), sum(p.ke_thue_tndn for p in parts)) == (40, 20, 4)

    # Dựng lại nhiều lần vẫn đúng hai phần (không nhân đôi, không đụng unique).
    dung_lai_phan(db, hd)
    db.commit()
    assert db.query(SalesInvoicePart).filter_by(sales_invoice_id=hd.id).count() == 2
    # Xoá một dòng của đơn B ⇒ phần B biến mất.
    for ln in list(hd.lines):
        if ln.order_id == don_b.id:
            hd.lines.remove(ln)
    dung_lai_phan(db, hd)
    db.commit()
    assert [p.order_id for p in hd.parts] == [don_a.id]
    assert hd.amount_vnd == 1150


def test_chung_tu_cu_tu_co_cot_bat_buoc(db):
    """Chứng từ khai ngày chứng từ và hạn: loại mặc định `goc`, khách giữ nguyên (máy không còn đoán từ đơn)."""
    don = _don(db, "CU", [{"qty": 1, "tien": 100}])
    hd = SalesInvoice(customer_id=don.customer_id, invoice_symbol="1C26T", invoice_number="9",
                      invoice_date=date(2026, 12, 1), ngay_chung_tu=date(2026, 12, 1),
                      ngay_tinh_han=date(2026, 12, 1), amount_vnd=100, customer_name_snapshot="x")
    db.add(hd)
    db.commit()
    assert hd.customer_id == don.customer_id
    assert (hd.ngay_chung_tu, hd.ngay_tinh_han, hd.loai) == (date(2026, 12, 1), date(2026, 12, 1), "goc")


# --- Migration ---------------------------------------------------------------------------------

def _csdl_cu():
    """DB kiểu trước 0493: bảng đơn / giao tối thiểu và `sales_invoices` còn dáng một-đơn-một-hóa-đơn.
    Cột ký hiệu / số khai nullable vì SQLite không DROP NOT NULL (Postgres thì migration tự gỡ)."""
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.begin() as c:
        for ddl in (
            "CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, contact_id INTEGER, source_type VARCHAR(20))",
            "CREATE TABLE order_lines (id INTEGER PRIMARY KEY, order_id INTEGER, qty INTEGER, line_total INTEGER, "
            "vat_pct_estimate INTEGER, chiet_khau BIGINT, ke_gia BIGINT)",
            "CREATE TABLE delivery_requests (id INTEGER PRIMARY KEY, order_id INTEGER)",
            "CREATE TABLE delivery_trips (id INTEGER PRIMARY KEY, request_id INTEGER, trang_thai VARCHAR(20), "
            "thoi_gian_ket_thuc TIMESTAMP)",
            "CREATE TABLE delivery_trip_lines (id INTEGER PRIMARY KEY, trip_id INTEGER, order_line_id INTEGER, qty_giao INTEGER)",
            "CREATE TABLE luot_xuat_thuong_mai (id INTEGER PRIMARY KEY, order_id INTEGER, trang_thai VARCHAR(16), xuat_luc TIMESTAMP)",
            "CREATE TABLE luot_xuat_thuong_mai_dong (id INTEGER PRIMARY KEY, luot_id INTEGER, order_line_id INTEGER, qty_thuc INTEGER)",
            "CREATE TABLE sales_invoices (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, customer_id INTEGER, "
            "invoice_symbol VARCHAR(64), invoice_number VARCHAR(64), invoice_date DATE NOT NULL, "
            "amount_vnd BIGINT NOT NULL, customer_name_snapshot VARCHAR(255) NOT NULL DEFAULT 'x', "
            "delivery_trip_id INTEGER, luot_xuat_tm_id INTEGER, chiet_khau BIGINT NOT NULL DEFAULT 0, "
            "ke_gia BIGINT NOT NULL DEFAULT 0, ke_thue_tndn_pct FLOAT, ke_thue_tndn BIGINT NOT NULL DEFAULT 0, "
            "status VARCHAR(16) NOT NULL DEFAULT 'issued')",
            "CREATE UNIQUE INDEX uq_sales_invoice_symbol_number ON sales_invoices (invoice_symbol, invoice_number)",
            "INSERT INTO orders VALUES (1, 7, 3, NULL), (2, 8, NULL, 'thuong_mai')",
            "INSERT INTO order_lines VALUES (10, 1, 10, 1000, 10, NULL, NULL), (11, 1, 10, 2000, 10, NULL, NULL), "
            "(20, 2, 5, 500, 0, NULL, NULL)",
            "INSERT INTO delivery_requests VALUES (1, 1)",
            "INSERT INTO delivery_trips VALUES (1, 1, 'thanh_cong', '2026-12-01 10:00:00')",
            "INSERT INTO delivery_trip_lines VALUES (1, 1, 10, 4), (2, 1, 11, 10)",
            "INSERT INTO luot_xuat_thuong_mai VALUES (1, 2, 'da_xuat', '2026-12-02 09:00:00')",
            "INSERT INTO luot_xuat_thuong_mai_dong VALUES (1, 1, 20, 5)",
            # A: gắn chuyến giao, tiền đúng giá trị lượt (440 + 2200) kèm chiết khấu 50, kê 30 (thuế 6).
            "INSERT INTO sales_invoices (id, order_id, customer_id, invoice_symbol, invoice_number, invoice_date, amount_vnd, "
            "delivery_trip_id, chiet_khau, ke_gia, ke_thue_tndn_pct, ke_thue_tndn) VALUES "
            "(1, 1, NULL, '1C26T', '001', '2026-12-01', 2640, 1, 50, 30, 20.0, 6)",
            # B: không gắn lượt, ký hiệu và số là chuỗi rỗng.
            "INSERT INTO sales_invoices (id, order_id, customer_id, invoice_symbol, invoice_number, invoice_date, amount_vnd) "
            "VALUES (2, 1, 7, '', '', '2026-12-03', 500000)",
            # C: gắn chuyến nhưng người ghi đã sửa tiền khác giá trị lượt ⇒ một dòng khác.
            "INSERT INTO sales_invoices (id, order_id, customer_id, invoice_symbol, invoice_number, invoice_date, amount_vnd, "
            "delivery_trip_id) VALUES (3, 1, 7, '1C26T', '003', '2026-12-04', 100, 1)",
            # D: đơn thương mại gắn lượt xuất (số rỗng, ký hiệu có).
            "INSERT INTO sales_invoices (id, order_id, customer_id, invoice_symbol, invoice_number, invoice_date, amount_vnd, "
            "luot_xuat_tm_id) VALUES (4, 2, 8, '1C26TM', '', '2026-12-02', 500, 1)",
        ):
            c.execute(text(ddl))
    return engine


def _chay_migration(engine) -> None:
    with Session(engine) as s:
        _migrate_chung_tu_ban(s)


def test_migration_hoa_don_cu_thanh_chung_tu():
    engine = _csdl_cu()
    _chay_migration(engine)
    _chay_migration(engine)  # idempotent
    with engine.connect() as c:
        dau = {r[0]: r for r in c.execute(text(
            "SELECT id, ngay_chung_tu, ngay_tinh_han, loai, customer_id, amount_vnd, tien_truoc_thue, tien_thue "
            "FROM sales_invoices ORDER BY id")).all()}
        dong = lambda hd: c.execute(text(  # noqa: E731
            "SELECT kind, order_line_id, delivery_trip_id, luot_xuat_tm_id, qty, thanh_tien, chiet_khau, ke_gia "
            "FROM sales_invoice_lines WHERE sales_invoice_id = :h ORDER BY id"), {"h": hd}).all()
        phan = lambda hd: c.execute(text(  # noqa: E731
            "SELECT order_id, contact_id, amount_vnd, chiet_khau, ke_gia, ke_thue_tndn "
            "FROM sales_invoice_parts WHERE sales_invoice_id = :h"), {"h": hd}).all()

        for hd, ngay in ((1, "2026-12-01"), (2, "2026-12-03"), (3, "2026-12-04"), (4, "2026-12-02")):
            assert (str(dau[hd][1]), str(dau[hd][2]), dau[hd][3]) == (ngay, ngay, "goc")
        assert dau[1][4] == 7 and dau[2][4] == 7  # khách lấy từ đơn khi đang NULL

        # A: hai dòng hàng theo giá trị từng dòng đơn của lượt, chiết khấu/kê giữ nguyên tổng.
        a = dong(1)
        assert [(r[0], r[1], r[2], r[4], r[5]) for r in a] == [("hang", 10, 1, 4, 440), ("hang", 11, 1, 10, 2200)]
        assert sum(r[6] for r in a) == 50 and sum(r[7] for r in a) == 30
        assert phan(1) == [(1, 3, 2640, 50, 30, 6)]
        assert dau[1][5] == 2640 and dau[1][6] + dau[1][7] == 2640

        # B: không lượt ⇒ một dòng khác trỏ đơn, tiền bằng tiền cũ.
        assert dong(2) == [("khac", None, None, None, None, 500000, 0, 0)]
        assert phan(2) == [(1, 3, 500000, 0, 0, 0)]
        # C: tiền khác giá trị lượt ⇒ dòng khác (không bịa số).
        assert dong(3) == [("khac", None, None, None, None, 100, 0, 0)]
        # D: đơn thương mại, dòng hàng trỏ lượt xuất.
        assert dong(4) == [("hang", 20, None, 1, 5, 500, 0, 0)]
        assert phan(4) == [(2, None, 500, 0, 0, 0)]
        assert c.execute(text("SELECT COUNT(*) FROM sales_invoice_lines")).scalar() == 5
        assert c.execute(text("SELECT COUNT(*) FROM sales_invoice_parts")).scalar() == 4


def test_so_rong_thanh_null():
    engine = _csdl_cu()
    _chay_migration(engine)
    with engine.begin() as c:
        rong = c.execute(text(
            "SELECT id, invoice_symbol, invoice_number FROM sales_invoices WHERE id IN (2, 4) ORDER BY id")).all()
        assert rong == [(2, None, None), (4, "1C26TM", None)]
        # Unique dựng lại vẫn bắt trùng cặp có số, nhưng cho nhiều dòng không số.
        c.execute(text(
            "INSERT INTO sales_invoices (order_id, customer_id, invoice_symbol, invoice_number, invoice_date, amount_vnd, "
            "ngay_chung_tu, ngay_tinh_han) VALUES (1, 7, NULL, NULL, '2026-12-05', 1, '2026-12-05', '2026-12-05')"))
        with pytest.raises(Exception):
            c.execute(text(
                "INSERT INTO sales_invoices (order_id, customer_id, invoice_symbol, invoice_number, invoice_date, "
                "amount_vnd, ngay_chung_tu, ngay_tinh_han) VALUES (1, 7, '1C26T', '001', '2026-12-05', 1, "
                "'2026-12-05', '2026-12-05')"))


def test_chuoi_rong_cua_orm_luu_null(db):
    don = _don(db, "RONG", [{"qty": 1, "tien": 100}])
    hd = SalesInvoice(customer_id=don.customer_id, customer_name_snapshot="x", amount_vnd=100,
                      invoice_symbol="", invoice_number="  ", ngay_chung_tu=date(2026, 12, 4),
                      ngay_tinh_han=date(2026, 12, 4))
    db.add(hd)
    db.commit()
    assert hd.invoice_symbol is None and hd.invoice_number is None
    hd2 = SalesInvoice(customer_id=don.customer_id, customer_name_snapshot="x", amount_vnd=1,
                       ngay_chung_tu=date(2026, 12, 4), ngay_tinh_han=date(2026, 12, 4))
    db.add(hd2)
    db.commit()  # hai chứng từ không số cùng tồn tại
    assert hd2.id != hd.id
