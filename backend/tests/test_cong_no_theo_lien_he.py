"""Công nợ phải thu và tổng quan khách theo NGƯỜI LIÊN HỆ — chỉ In Hà Phương, cờ `loc_theo_lien_he`
(docs/design-ha-phuong-30-11-2026.md phần 2).

- Dòng khách mở ra từng người; nợ của người = hoá đơn của các đơn ghi người đó; các dòng con cộng lại bằng
  dòng khách. Phiếu thu trừ vào hoá đơn của đơn nào thì giảm nợ người của đơn đó.
- Ngăn công nợ một khách lọc được theo người (kể cả "Chưa ghi"), tiền đang để không chia cho ai.
- Tổng quan khách (thống kê, lịch sử đơn, đếm tab) lọc được theo người.
- Tắt cờ (Sao Việt Nhật): tham số bị bỏ qua, không có dòng con.
"""
from __future__ import annotations

import pytest

from app.config import settings
from app.db import SessionLocal
from app.models.customer import Customer, CustomerContact
from app.models.order import Order, OrderLine, STATUS_ORDERED
from tests.test_cong_no_bang_du_cot import _hoa_don, _thu
from tests.test_ke_toan_cong_no_theo_ky import _headers, _hom_nay


@pytest.fixture
def bat_co(monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "loc_theo_lien_he")


def _khach_ba_don(suffix: str) -> dict:
    """Khách có hai người liên hệ: đơn A (Hùng) 600k, đơn B (Mai) 300k, đơn C (chưa ghi người) 100k."""
    with SessionLocal() as db:
        kh = Customer(code=f"KH-LH-{suffix}", name=f"Khach lien he {suffix}", payment_term_days=30,
                      credit_limit=0)
        db.add(kh)
        db.flush()
        hung = CustomerContact(customer_id=kh.id, name="Đỗ Văn Hùng", phone="0901", is_primary=True,
                               code=f"KH-LH-{suffix}-LH01")
        mai = CustomerContact(customer_id=kh.id, name="Vũ Thị Mai", phone="0902", is_primary=False,
                              code=f"KH-LH-{suffix}-LH02")
        db.add_all([hung, mai])
        db.flush()
        don = {}
        for ten, tien, lh in (("A", 600_000, hung.id), ("B", 300_000, mai.id), ("C", 100_000, None)):
            o = Order(order_no=f"DH-LH-{suffix}-{ten}", customer_id=kh.id, status=STATUS_ORDERED,
                      contact_id=lh)
            o.lines.append(OrderLine(description="Hộp", qty=100, don_vi_tinh="cái", line_total=tien,
                                     vat_pct_estimate=0))
            db.add(o)
            db.flush()
            don[ten] = o.id
        db.commit()
        return {"kh": kh.id, "hung": hung.id, "mai": mai.id, **don}


def _hd_ba_don(client, h, k, suffix) -> dict:
    return {t: _hoa_don(client, h, k[t], f"LH{suffix}-{t}") for t in "ABC"}


def _dong_khach(client, h, kh, **params) -> dict | None:
    hn = _hom_nay()
    r = client.get("/api/accounting/receivables", headers=h,
                   params={"tu_ngay": hn.replace(day=1).isoformat(), "den_ngay": hn.isoformat(), **params})
    assert r.status_code == 200, r.text
    return next((x for x in r.json()["items"] if x["customer_id"] == kh), None)


def test_dong_con_cong_lai_bang_dong_khach_va_thu_giam_dung_nguoi(client, bat_co):
    h = _headers(client)
    k = _khach_ba_don("C1")
    hd = _hd_ba_don(client, h, k, "C1")
    _thu(client, h, hd["A"], 200_000)

    d = _dong_khach(client, h, k["kh"])
    assert d["total_due"] == 400_000 + 300_000 + 100_000
    con = {c["contact_id"]: c for c in d["theo_lien_he"]}
    assert set(con) == {k["hung"], k["mai"], None}
    assert con[k["hung"]]["total_due"] == 400_000
    assert con[k["hung"]]["received_in_period"] == 200_000
    assert con[k["hung"]]["code"] == "KH-LH-C1-LH01"
    assert con[k["mai"]]["total_due"] == 300_000
    assert con[None]["total_due"] == 100_000 and con[None]["ten"] == "Chưa ghi người liên hệ"
    assert sum(c["total_due"] for c in d["theo_lien_he"]) == d["total_due"]
    # "Chưa ghi" đứng cuối.
    assert d["theo_lien_he"][-1]["contact_id"] is None


def test_o_loc_nguoi_lien_he_tren_danh_sach(client, bat_co):
    h = _headers(client)
    k = _khach_ba_don("C2")
    _hd_ba_don(client, h, k, "C2")
    d = _dong_khach(client, h, k["kh"], lien_he="mai")
    assert d is not None
    assert d["total_due"] == 300_000
    assert d["lien_he_ten"] == "Vũ Thị Mai"
    assert [c["contact_id"] for c in d["theo_lien_he"]] == [k["mai"]]
    # Gõ theo mã.
    assert _dong_khach(client, h, k["kh"], lien_he="C2-LH01")["total_due"] == 600_000
    assert _dong_khach(client, h, k["kh"], lien_he="khong ai ten nay") is None


def test_ngan_cong_no_mot_khach_loc_theo_nguoi(client, bat_co):
    h = _headers(client)
    k = _khach_ba_don("C3")
    hd = _hd_ba_don(client, h, k, "C3")
    _thu(client, h, hd["B"], 50_000)
    url = f"/api/accounting/receivables/{k['kh']}"

    tat_ca = client.get(url, headers=h).json()
    assert tat_ca["total_due"] == 950_000
    assert {c["contact_id"] for c in tat_ca["theo_lien_he"]} == {k["hung"], k["mai"], None}
    assert {i["lien_he_ten"] for i in tat_ca["items"]} == {"Đỗ Văn Hùng", "Vũ Thị Mai", None}

    mai = client.get(url, headers=h, params={"lien_he": k["mai"]}).json()
    assert mai["lien_he"] == k["mai"]
    assert mai["total_due"] == 250_000
    assert [i["order_id"] for i in mai["items"]] == [k["B"]]
    assert mai["lien_he_ten"] == "Vũ Thị Mai"
    assert mai["tien_dang_de"] == []
    # Danh sách người cho ô chọn vẫn đủ khi đang lọc.
    assert len(mai["theo_lien_he"]) == 3

    chua = client.get(url, headers=h, params={"lien_he": -1}).json()
    assert chua["total_due"] == 100_000
    assert [i["order_id"] for i in chua["items"]] == [k["C"]]

    # Sao kê theo người: Nợ chỉ hoá đơn đơn B, Có chỉ phần thu trừ vào hoá đơn đó.
    hn = _hom_nay().isoformat()
    sk = client.get(f"{url}/so-chi-tiet", headers=h,
                    params={"tu_ngay": hn, "den_ngay": hn, "lien_he": k["mai"]})
    assert sk.status_code == 200, sk.text
    sk = sk.json()
    assert sk["lien_he_ten"] == "Vũ Thị Mai"
    assert sk["ps_no"] == 300_000 and sk["ps_co"] == 50_000
    assert sk["cuoi_no"] - sk["cuoi_co"] == 250_000
    ca = client.get(f"{url}/so-chi-tiet", headers=h, params={"tu_ngay": hn, "den_ngay": hn}).json()
    assert ca["ps_no"] == 1_000_000 and ca.get("lien_he_ten") is None


def test_tong_quan_khach_loc_theo_nguoi(client, bat_co):
    h = _headers(client)
    k = _khach_ba_don("C4")
    base = f"/api/customers/{k['kh']}"

    def so_don(**p) -> int:
        r = client.get(f"{base}/orders", headers=h, params=p)
        assert r.status_code == 200, r.text
        return r.json()["tong_so"]

    assert so_don() == 3
    assert so_don(lien_he=k["hung"]) == 1
    assert so_don(lien_he=-1) == 1
    dem = client.get(f"{base}/dem-tab", headers=h, params={"lien_he": k["mai"]}).json()
    assert dem["so_don"] == 1
    tk = client.get(f"{base}/thong-ke", headers=h, params={"lien_he": k["mai"]})
    assert tk.status_code == 200, tk.text
    assert client.get(f"{base}/thong-ke", headers=h).json()["don"]["so_don"] == 3
    assert tk.json()["don"]["so_don"] == 1


def test_tat_co_bo_qua_tham_so_va_khong_co_dong_con(client, monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "")
    h = _headers(client)
    k = _khach_ba_don("C5")
    _hd_ba_don(client, h, k, "C5")
    d = _dong_khach(client, h, k["kh"])
    assert d["theo_lien_he"] == []
    assert _dong_khach(client, h, k["kh"], lien_he="mai")["total_due"] == 1_000_000
    r = client.get(f"/api/accounting/receivables/{k['kh']}", headers=h, params={"lien_he": k["mai"]}).json()
    assert r["total_due"] == 1_000_000 and r["lien_he"] is None and r["theo_lien_he"] == []
    assert client.get(f"/api/customers/{k['kh']}/orders", headers=h,
                      params={"lien_he": k["hung"]}).json()["tong_so"] == 3


def test_o_loc_cong_no_co_danh_ba_nguoi_lien_he(client, bat_co):
    """Ô Lọc "Người liên hệ" của Công nợ phải thu chọn từ danh bạ (mã, tên, khách); lọc gửi mã."""
    h = _headers(client)
    k = _khach_ba_don("C6")
    _hd_ba_don(client, h, k, "C6")
    r = client.get("/api/accounting/receivables/lien-he", headers=h)
    assert r.status_code == 200, r.text
    ds = {c["ma"]: c for c in r.json()}
    assert ds["KH-LH-C6-LH02"] == {"ma": "KH-LH-C6-LH02", "ten": "Vũ Thị Mai", "khach": "Khach lien he C6"}
    assert _dong_khach(client, h, k["kh"], lien_he="KH-LH-C6-LH02")["total_due"] == 300_000


def test_tat_co_danh_ba_nguoi_lien_he_rong(client, monkeypatch):
    monkeypatch.setattr(settings, "phan_he_bat", "")
    h = _headers(client)
    _khach_ba_don("C7")
    r = client.get("/api/accounting/receivables/lien-he", headers=h)
    assert r.status_code == 200 and r.json() == []


def test_danh_sach_khach_cot_lien_he_chinh_doc_bang_lien_he(client):
    """Cột "Liên hệ chính" của danh sách khách là người liên hệ chính trong danh bạ, như đầu hồ sơ."""
    h = _headers(client)
    k = _khach_ba_don("C8")
    r = client.get("/api/customers", headers=h, params={"q": "Khach lien he C8"})
    assert r.status_code == 200, r.text
    dong = next(x for x in r.json()["items"] if x["id"] == k["kh"])
    assert (dong["contact_name"], dong["phone"]) == ("Đỗ Văn Hùng", "0901")


def test_dong_don_mang_ma_thanh_pham(client):
    """Tab Hàng hoá của đơn: dòng đã sinh thành phẩm của khách mang mã TP để hiện dưới tên hàng."""
    from app.models.vat_lieu_kho import VatTuInAn

    h = _headers(client)
    k = _khach_ba_don("C9")
    with SessionLocal() as db:
        o = db.get(Order, k["A"])
        tp = VatTuInAn(ma="TP-LH-C9", ten="Hộp", don_vi_gia="cai", customer_id=k["kh"], la_thanh_pham=True)
        db.add(tp)
        db.flush()
        o.lines[0].thanh_pham_id = tp.id
        db.commit()
    r = client.get(f"/api/orders/{k['A']}", headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["lines"][0]["ma_thanh_pham"] == "TP-LH-C9"
    assert client.get(f"/api/orders/{k['B']}", headers=h).json()["lines"][0]["ma_thanh_pham"] is None


def test_ky_da_qua_van_loc_theo_nguoi(client, bat_co):
    """Kỳ đã qua chưa chia số theo người, nhưng ô Lọc "Người liên hệ" vẫn thu bảng về khách có người đó."""
    from datetime import timedelta

    from app.repositories.accounting_repo import AccountingRepository
    from app.services import cong_no_lien_he

    h = _headers(client)
    k = _khach_ba_don("C10")
    _hd_ba_don(client, h, k, "C10")
    with SessionLocal() as db:
        co = cong_no_lien_he.khach_co_nguoi_khop(AccountingRepository(db), "kh-lh-c10-lh02")
    assert co == {k["kh"]}
    cuoi_thang_truoc = _hom_nay().replace(day=1) - timedelta(days=1)
    r = client.get("/api/accounting/receivables", headers=h, params={
        "tu_ngay": cuoi_thang_truoc.replace(day=1).isoformat(), "den_ngay": cuoi_thang_truoc.isoformat(),
        "ca_da_tra_het": "true", "lien_he": "KH-LH-C10-LH02"})
    assert r.status_code == 200, r.text
    assert {x["customer_id"] for x in r.json()["items"]} <= {k["kh"]}
