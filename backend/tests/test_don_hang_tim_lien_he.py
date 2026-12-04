"""Ô tìm của Đơn hàng bán tìm được theo NGƯỜI LIÊN HỆ và SỐ ĐIỆN THOẠI — chỉ In Hà Phương, cờ
`loc_theo_lien_he` (docs/superpowers/plans/2026-12-04-tim-don-theo-nguoi-lien-he.md).

- Khớp tên / mã người liên hệ trong danh bạ (qua `contact_id`), tên chụp trên đơn, số điện thoại so theo chữ số.
- `DH004` (mã đơn) không bị coi là điện thoại.
- Tắt cờ (Sao Việt Nhật): tìm theo người liên hệ không ra đơn, item không mang `lien_he_*`.
- Đếm tab khớp danh sách; số câu SQL của một lần gọi list không tăng theo số dòng.
"""
from __future__ import annotations

import pytest
from sqlalchemy import event

from app.config import settings
from app.db import SessionLocal, engine
from app.models.customer import Customer, CustomerContact
from app.models.order import Order, OrderLine, STATUS_ORDERED
from app.repositories.tim_khong_dau import like_so_dien_thoai, so_dien_thoai
from tests.test_ke_toan_cong_no_theo_ky import _headers


@pytest.fixture
def bat_co(monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "loc_theo_lien_he")


def _dung(suffix: str) -> dict:
    """Khách có hai người liên hệ. Đơn A ghi Hùng (danh bạ), đơn B ghi Mai, đơn C không ghi người nhưng có
    bản chụp tên/điện thoại, đơn D không có gì."""
    with SessionLocal() as db:
        kh = Customer(code=f"KH-TL-{suffix}", name=f"Khach tim lien he {suffix}", payment_term_days=30,
                      credit_limit=0)
        db.add(kh)
        db.flush()
        hung = CustomerContact(customer_id=kh.id, name="Đỗ Văn Hùng", phone="0243 791 5504",
                               is_primary=True, code=f"KH-TL-{suffix}-LH01")
        mai = CustomerContact(customer_id=kh.id, name="Vũ Thị Mai", phone="0902.111.222",
                              is_primary=False, code=f"KH-TL-{suffix}-LH02")
        db.add_all([hung, mai])
        db.flush()
        don = {}
        for ten, lh, ten_chup, sdt_chup in (
            ("A", hung.id, "Hùng cũ", None),
            ("B", mai.id, None, None),
            ("C", None, "Lê Quang Thắng", "(0988) 333-444"),
            ("D", None, None, None),
        ):
            o = Order(order_no=f"DH-TL-{suffix}-{ten}", customer_id=kh.id, status=STATUS_ORDERED,
                      contact_id=lh, delivery_contact_name=ten_chup, delivery_contact_phone=sdt_chup)
            o.lines.append(OrderLine(description="Hộp", qty=10, don_vi_tinh="cái", line_total=1000,
                                     vat_pct_estimate=0))
            db.add(o)
            db.flush()
            don[ten] = o.id
        db.commit()
        return {"kh": kh.id, "hung": hung.id, "mai": mai.id, **don}


def _tim(client, h, q, **kw) -> list[dict]:
    r = client.get("/api/orders", headers=h, params={"q": q, "size": 200, **kw})
    assert r.status_code == 200, r.text
    return r.json()["items"]


def _ma(items, suffix) -> set[str]:
    """Chỉ các đơn của bài này (đuôi A-D), bỏ đơn nền."""
    return {i["order_no"].rsplit("-", 1)[1] for i in items if f"-{suffix}-" in i["order_no"]}


def test_helper_chi_coi_la_dien_thoai_khi_du_chu_so_va_khong_co_chu():
    assert so_dien_thoai("0243.791.5504") == "02437915504"
    assert so_dien_thoai("+84 (24) 3791-5504") == "842437915504"
    assert so_dien_thoai("7915504") == "7915504"
    assert so_dien_thoai("DH004") is None
    assert so_dien_thoai("123") is None
    assert so_dien_thoai("0243 abc 5504") is None
    assert so_dien_thoai("") is None and so_dien_thoai(None) is None
    assert like_so_dien_thoai(Order.delivery_contact_phone, "DH004") is None


def test_tim_theo_ten_khong_dau_ma_va_ten_chup_cu(client, bat_co):
    h = _headers(client)
    k = _dung("T1")
    assert _ma(_tim(client, h, "Do Van Hung"), "T1") == {"A"}            # tên danh bạ, không dấu
    assert _ma(_tim(client, h, "vu thi"), "T1") == {"B"}
    assert _ma(_tim(client, h, "KH-TL-T1-LH02"), "T1") == {"B"}           # mã người liên hệ
    assert _ma(_tim(client, h, "quang thang"), "T1") == {"C"}             # tên chụp trên đơn
    # Danh bạ đổi tên: đơn vẫn tìm được bằng tên cũ đã chụp, và bằng tên mới.
    with SessionLocal() as db:
        db.get(CustomerContact, k["hung"]).name = "Đỗ Hùng Mới"
        db.commit()
    assert _ma(_tim(client, h, "hung cu"), "T1") == {"A"}
    assert _ma(_tim(client, h, "hung moi"), "T1") == {"A"}


def test_tim_theo_so_dien_thoai_co_va_khong_dau_cach_va_duoi_4_so(client, bat_co):
    h = _headers(client)
    _dung("T2")
    for q in ("0243 791 5504", "02437915504", "0243.791.5504", "7915504", "5504"):
        assert _ma(_tim(client, h, q), "T2") == {"A"}, q
    assert _ma(_tim(client, h, "0902111222"), "T2") == {"B"}              # danh bạ ghi có dấu chấm
    assert _ma(_tim(client, h, "0988333444"), "T2") == {"C"}              # bản chụp ghi có ngoặc, gạch
    assert _ma(_tim(client, h, "333"), "T2") == set()                     # < 4 chữ số: không phải điện thoại


def test_ma_don_khong_khop_nham_qua_dien_thoai(client, bat_co):
    h = _headers(client)
    _dung("T3")
    # `DH-TL-T3-A` chứa chữ ⇒ chỉ khớp theo mã đơn, đúng một đơn.
    assert _ma(_tim(client, h, "DH-TL-T3-A"), "T3") == {"A"}
    # Số thuần tuý không có trong điện thoại nào thì không ra đơn của bài này.
    assert _ma(_tim(client, h, "0004"), "T3") == set()


def test_tat_co_khong_tim_theo_nguoi_lien_he(client, monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "")
    h = _headers(client)
    _dung("T4")
    assert _ma(_tim(client, h, "Do Van Hung"), "T4") == set()
    assert _ma(_tim(client, h, "0243 791 5504"), "T4") == set()
    assert _ma(_tim(client, h, "tim lien he T4"), "T4") == {"A", "B", "C", "D"}   # tên khách vẫn tìm như cũ
    for i in _tim(client, h, "DH-TL-T4"):
        assert i["lien_he_ten"] is None and i["lien_he_sdt"] is None


def test_dem_tab_khop_danh_sach(client, bat_co):
    h = _headers(client)
    _dung("T5")
    for q in ("Do Van Hung", "0243 791 5504", "mai", "DH-TL-T5"):
        ds = _tim(client, h, q)
        r = client.get("/api/orders/stats", headers=h, params={"q": q})
        assert r.status_code == 200, r.text
        assert r.json()["all"] == len(ds), q
        r2 = client.get("/api/orders", headers=h, params={"q": q})
        assert r2.json()["total"] == len(ds), q


def test_item_mang_nguoi_lien_he_tu_danh_ba_hoac_ban_chup(client, bat_co):
    h = _headers(client)
    _dung("T6")
    it = {i["order_no"].rsplit("-", 1)[1]: i for i in _tim(client, h, "DH-TL-T6")}
    assert (it["A"]["lien_he_ten"], it["A"]["lien_he_sdt"]) == ("Đỗ Văn Hùng", "0243 791 5504")
    assert (it["B"]["lien_he_ten"], it["B"]["lien_he_sdt"]) == ("Vũ Thị Mai", "0902.111.222")
    assert (it["C"]["lien_he_ten"], it["C"]["lien_he_sdt"]) == ("Lê Quang Thắng", "(0988) 333-444")
    assert it["D"]["lien_he_ten"] is None and it["D"]["lien_he_sdt"] is None


def _so_cau_sql(client, h, q) -> int:
    dem = {"n": 0}

    def _ghi(*_a):
        dem["n"] += 1

    event.listen(engine, "before_cursor_execute", _ghi)
    try:
        assert client.get("/api/orders", headers=h, params={"q": q, "size": 200}).status_code == 200
    finally:
        event.remove(engine, "before_cursor_execute", _ghi)
    return dem["n"]


def test_so_cau_sql_khong_tang_theo_so_dong(client, bat_co):
    h = _headers(client)
    _dung("T7")
    q = "DH-TL-T7"
    it = _tim(client, h, q)
    assert len(it) == 4
    _so_cau_sql(client, h, q)                       # khởi động: nạp cache một lần
    truoc = _so_cau_sql(client, h, q)
    with SessionLocal() as db:
        kh = db.query(Customer).filter_by(code="KH-TL-T7").one()
        lh = db.query(CustomerContact).filter_by(customer_id=kh.id).first()
        for i in range(20):
            o = Order(order_no=f"DH-TL-T7-X{i:02d}", customer_id=kh.id, status=STATUS_ORDERED,
                      contact_id=lh.id if i % 2 else None, delivery_contact_name="Chụp")
            o.lines.append(OrderLine(description="Hộp", qty=1, don_vi_tinh="cái", line_total=1,
                                     vat_pct_estimate=0))
            db.add(o)
        db.commit()
    assert len(_tim(client, h, q)) == 24
    assert _so_cau_sql(client, h, q) == truoc
