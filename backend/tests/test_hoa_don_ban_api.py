"""API Hóa đơn bán (chứng từ bán gốc, 04/12/2026): ghi gộp nhiều đơn, luật ghi, huỷ, quyền, hàng chờ."""
from __future__ import annotations

from datetime import timedelta

import pytest
from sqlalchemy import text

from app.db import SessionLocal
from app.models.accounting import SalesInvoice
from app.models.customer import Customer
from app.models.order import Order, OrderLine, STATUS_ORDERED
from app.models.role import SCOPE_ALL
from app.services.accounting_service import _business_today as hom_nay
from tests.giao_hang_fixtures import giao_het
from tests.helpers_hoa_don_ban import ghi_chung_tu, ghi_hoa_don_don
from tests.thong_bao_helpers import dang_nhap, tao_nguoi


def _admin(client) -> dict[str, str]:
    r = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _khach(suffix: str, *, han: int | None = 30) -> int:
    with SessionLocal() as db:
        k = Customer(code=f"KH-HDB-{suffix}", name=f"Khách HDB {suffix}", payment_term_days=han)
        db.add(k)
        db.commit()
        return k.id


def _don(khach_id: int, suffix: str, dong: list[tuple[int, int, int]]) -> tuple[int, list[int]]:
    """`dong` = [(qty, line_total, vat%)]. Trả (id đơn, [id dòng đơn])."""
    with SessionLocal() as db:
        o = Order(order_no=f"DH-HDB-{suffix}", customer_id=khach_id, status=STATUS_ORDERED, ordered_at=None)
        for qty, tien, vat in dong:
            o.lines.append(OrderLine(description="Hộp in", qty=qty, don_vi_tinh="cái", line_total=tien,
                                     vat_pct_estimate=vat))
        db.add(o)
        db.commit()
        return o.id, [ln.id for ln in o.lines]


def test_ghi_gop_hai_don_mot_khach(client):
    h = _admin(client)
    kh = _khach("G")
    a, (la,) = _don(kh, "GA", [(10, 1000, 10)])
    b, (lb,) = _don(kh, "GB", [(4, 2000, 8)])
    ta, tb = giao_het(a), giao_het(b)

    r = ghi_chung_tu(client, h, kh, [(a, la, ta, None), (b, lb, tb, None)], so="0000101")
    assert r.status_code == 201, r.text
    hd = r.json()
    assert hd["loai"] == "goc" and hd["status"] == "issued" and hd["co_so"] is True
    assert hd["so_don"] == 2 and hd["so_dong"] == 2 and len(hd["don_hang"]) == 2
    assert hd["amount_vnd"] == 1100 + 2160
    assert [p["amount_vnd"] for p in hd["parts"]] == [1100, 2160]
    assert sum(p["amount_vnd"] for p in hd["parts"]) == hd["amount_vnd"]
    assert hd["tien_truoc_thue"] == 3000 and hd["tien_thue"] == 260
    assert hd["due_date"] == (hom_nay() + timedelta(days=30)).isoformat()
    assert hd["created_by_name"]            # tên người ghi do máy chủ gán
    assert hd["remaining_amount"] == hd["amount_vnd"] and hd["received_amount"] == 0
    # Mỗi dòng hàng điền sẵn tiền máy tính, lịch sử có dòng ghi.
    assert {l["thanh_tien"] for l in hd["lines"]} == {1100, 2160}
    assert [x["action"] for x in hd["lich_su"]] == ["create_chung_tu_ban"]
    # Chi tiết đọc lại khớp; danh sách lọc theo đơn thấy chứng từ.
    assert client.get(f"/api/hoa-don-ban/{hd['id']}", headers=h).json()["parts"] == hd["parts"]
    ds = client.get("/api/hoa-don-ban/", params={"order_id": b}, headers=h).json()
    assert ds["total"] == 1 and ds["items"][0]["id"] == hd["id"] and "facets" in ds
    # Phần của đơn B không bị đơn A kéo: phiếu thu cho A không đổi nợ B (phần là đơn vị theo dõi).
    with SessionLocal() as db:
        inv = db.get(SalesInvoice, hd["id"])
        assert len(inv.parts) == 2


def test_chan_khac_khach(client):
    h = _admin(client)
    k1, k2 = _khach("K1"), _khach("K2")
    a, (la,) = _don(k1, "KA", [(5, 500, 0)])
    b, (lb,) = _don(k2, "KB", [(5, 500, 0)])
    ta, tb = giao_het(a), giao_het(b)
    r = ghi_chung_tu(client, h, k1, [(a, la, ta, None), (b, lb, tb, None)], so="0000201")
    assert r.status_code == 422 and "cùng một khách" in r.json()["detail"]


def test_chan_vuot_so_da_giao(client):
    h = _admin(client)
    kh = _khach("V")
    a, (la,) = _don(kh, "VA", [(10, 1000, 0)])
    ta = giao_het(a, {la: 6})
    r = ghi_chung_tu(client, h, kh, [(a, la, ta, 7)], so="0000301")
    assert r.status_code == 422 and "vượt số đã giao" in r.json()["detail"]
    assert ghi_chung_tu(client, h, kh, [(a, la, ta, 4)], so="0000302").status_code == 201
    # Phần còn lại của lượt chỉ còn 2.
    r = ghi_chung_tu(client, h, kh, [(a, la, ta, 3)], so="0000303")
    assert r.status_code == 422 and "còn 2" in r.json()["detail"]
    r = ghi_chung_tu(client, h, kh, [(a, la, ta, 2)], so="0000304")
    assert r.status_code == 201
    # Ghi hết phần còn lại thì tổng các chứng từ khớp đúng giá trị đã giao (dồn lẻ về phần cuối).
    ds = client.get("/api/hoa-don-ban/", params={"order_id": a}, headers=h).json()
    assert sum(i["amount_vnd"] for i in ds["items"]) == 600


def test_ban_khong_so_van_sinh_no(client):
    h = _admin(client)
    kh = _khach("N")
    a, (la,) = _don(kh, "NA", [(10, 1000, 0)])
    ta = giao_het(a)
    r = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so=None, ghi_chu="Bán lẻ không xuất hóa đơn")
    assert r.status_code == 201, r.text
    hd = r.json()
    assert hd["co_so"] is False and hd["invoice_number"] is None and hd["invoice_symbol"] is None
    assert hd["invoice_date"] is None and hd["status"] == "issued"
    # Hạn trả tính từ ngày chứng từ.
    assert hd["ngay_tinh_han"] == hd["ngay_chung_tu"]
    assert hd["due_date"] == (hom_nay() + timedelta(days=30)).isoformat()
    assert hd["remaining_amount"] == 1000          # còn nợ như chứng từ có số
    sl = client.get("/api/hoa-don-ban/", params={"co_so": "false"}, headers=h).json()
    assert [i["id"] for i in sl["items"]] == [hd["id"]] and sl["facets"]["co_so"] == {"co": 0, "khong": 1}
    assert client.get("/api/hoa-don-ban/", params={"co_so": "true"}, headers=h).json()["total"] == 0


def test_dong_khac_chi_canh_bao(client):
    h = _admin(client)
    kh = _khach("D")
    a, (la,) = _don(kh, "DA", [(10, 1000, 0)])
    ta = giao_het(a)
    khac = {"kind": "khac", "order_id": a, "dien_giai": "Cước vận chuyển", "tien_truoc_thue": 300,
            "vat_pct": 10}
    # Dòng khác nằm trong trần: không cảnh báo. Tổng hàng + khác vượt tổng đơn: 201 kèm cảnh báo.
    r = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so="0000401", dong_khac=[khac])
    assert r.status_code == 201, r.text
    hd = r.json()
    assert hd["amount_vnd"] == 1000 + 330
    assert hd["canh_bao"] and "vượt tổng đơn" in hd["canh_bao"][0]
    assert {l["kind"] for l in hd["lines"]} == {"hang", "khac"}
    # Dòng khác thiếu diễn giải thì chặn.
    r = ghi_chung_tu(client, h, kh, [], dong_khac=[{**khac, "dien_giai": " "}], so="0000402")
    assert r.status_code == 422


def test_dien_so_sau_khong_doi_han(client):
    h = _admin(client)
    kh = _khach("S", han=20)
    a, (la,) = _don(kh, "SA", [(10, 1000, 0)])
    ta = giao_het(a, {la: 5})
    tb = giao_het(a)
    ngay = hom_nay() - timedelta(days=10)
    r = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so=None, ngay_chung_tu=ngay)
    assert r.status_code == 201, r.text
    hd = r.json()
    han = (ngay + timedelta(days=20)).isoformat()
    assert hd["due_date"] == han and hd["ngay_tinh_han"] == ngay.isoformat()

    moi = hom_nay() - timedelta(days=2)
    r = client.patch(f"/api/hoa-don-ban/{hd['id']}", headers=h, json={
        "invoice_symbol": "1C26TSV", "invoice_number": "0000501", "invoice_date": moi.isoformat()})
    assert r.status_code == 200, r.text
    sau = r.json()
    assert sau["invoice_number"] == "0000501" and sau["invoice_date"] == moi.isoformat()
    assert sau["due_date"] == han and sau["ngay_tinh_han"] == ngay.isoformat()   # hạn giữ nguyên
    assert sau["ngay_chung_tu"] == ngay.isoformat()
    # Ký hiệu + số phải đi cùng nhau; trùng số chứng từ khác thì 409.
    assert client.patch(f"/api/hoa-don-ban/{hd['id']}", headers=h,
                        json={"invoice_number": ""}).status_code == 422
    r2 = ghi_chung_tu(client, h, kh, [(a, la, tb, None)], so="0000502")
    assert r2.status_code == 201
    r = client.patch(f"/api/hoa-don-ban/{r2.json()['id']}", headers=h,
                     json={"invoice_symbol": "1C26TSV", "invoice_number": "0000501"})
    assert r.status_code == 409
    # Sửa ghi chú; sửa dòng được khi chưa có phiếu thu.
    r = client.patch(f"/api/hoa-don-ban/{hd['id']}", headers=h, json={"ghi_chu": "Đã gọi khách"})
    assert r.status_code == 200 and r.json()["ghi_chu"] == "Đã gọi khách"
    acts = [x["action"] for x in r.json()["lich_su"]]
    assert acts == ["create_chung_tu_ban", "update_chung_tu_ban", "update_chung_tu_ban"]


def _phieu_thu(client, h, hd_id: int, so_tien: int):
    return client.post(f"/api/accounting/sales-invoices/{hd_id}/receipts", headers=h, json={
        "amount": so_tien, "receipt_date": hom_nay().isoformat(), "receipt_method": "cash",
        "payer_name": "Khách trả", "content": "Thu tiền hóa đơn"})


def test_huy_da_thu_tien_ve_quy_don(client):
    h = _admin(client)
    kh = _khach("H")
    a, (la,) = _don(kh, "HA", [(10, 1000, 0)])
    ta = giao_het(a)
    hd = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so="0000601").json()
    r = _phieu_thu(client, h, hd["id"], 400)
    assert r.status_code == 201, r.text
    assert client.get(f"/api/hoa-don-ban/{hd['id']}", headers=h).json()["received_amount"] == 400

    # Thiếu lý do thì chặn; huỷ được dù khách đã trả.
    assert client.post(f"/api/hoa-don-ban/{hd['id']}/huy", headers=h, json={"reason": " "}).status_code == 422
    r = client.post(f"/api/hoa-don-ban/{hd['id']}/huy", headers=h, json={"reason": "Nhập nhầm"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "cancelled" and r.json()["cancel_reason"] == "Nhập nhầm"
    assert r.json()["cancelled_by_name"]
    assert client.post(f"/api/hoa-don-ban/{hd['id']}/huy", headers=h, json={"reason": "x"}).status_code == 409
    # Sửa dòng không còn: chứng từ đã huỷ.
    assert client.patch(f"/api/hoa-don-ban/{hd['id']}", headers=h, json={"ghi_chu": "y"}).status_code == 409

    # Tiền đã thu về quỹ của đơn: ghi lại chứng từ mới thì 400 đã cấn từ quỹ, không mất.
    moi = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so="0000602")
    assert moi.status_code == 201, moi.text
    assert moi.json()["received_amount"] == 400 and moi.json()["remaining_amount"] == 600


def test_quyen_doc_moi_thay_tien(client):
    h = _admin(client)
    kh = _khach("Q")
    a, (la,) = _don(kh, "QA", [(10, 1000, 0)])
    ta = giao_het(a)
    hd = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so="0000701").json()

    tao_nguoi("khong_quyen_hdb", {"phieu_thu": dict(can_read=True, scope=SCOPE_ALL)})
    tao_nguoi("chi_xem_hdb", {"hoa_don_ban": dict(can_read=True, scope=SCOPE_ALL)})
    k = dang_nhap(client, "khong_quyen_hdb")
    # Không có quyền đọc module: 403 cả bản ghi, mọi đường đọc.
    assert client.get("/api/hoa-don-ban/", headers=k).status_code == 403
    assert client.get(f"/api/hoa-don-ban/{hd['id']}", headers=k).status_code == 403
    assert client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": kh}, headers=k).status_code == 403
    assert client.get("/api/hoa-don-ban/hang-cho", headers=k).status_code == 403
    x = dang_nhap(client, "chi_xem_hdb")
    # Có quyền đọc thì thấy tiền; không có quyền tạo / sửa / huỷ thì bị chặn.
    chi_tiet = client.get(f"/api/hoa-don-ban/{hd['id']}", headers=x)
    assert chi_tiet.status_code == 200 and chi_tiet.json()["amount_vnd"] == 1000
    assert client.get("/api/hoa-don-ban/", headers=x).json()["items"][0]["amount_vnd"] == 1000
    assert ghi_chung_tu(client, x, kh, [(a, la, ta, None)], so="0000702").status_code == 403
    assert client.patch(f"/api/hoa-don-ban/{hd['id']}", headers=x, json={"ghi_chu": "x"}).status_code == 403
    assert client.post(f"/api/hoa-don-ban/{hd['id']}/huy", headers=x, json={"reason": "x"}).status_code == 403
    # Đường ghi cũ đã gỡ.
    r = client.post("/api/accounting/sales-invoices", headers=h, json={})
    assert r.status_code == 410 and "Hóa đơn bán" in r.json()["detail"]


def test_hang_cho_rung_khi_ghi_du(client):
    h = _admin(client)
    kh = _khach("W")
    a, (la, lb) = _don(kh, "WA", [(10, 1000, 0), (4, 400, 0)])
    ta = giao_het(a)
    luot = client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": kh}, headers=h).json()
    assert len(luot) == 1 and luot[0]["luot_id"] == ta and luot[0]["kind_luot"] == "trip"
    assert luot[0]["gia_tri_con"] == 1400 and {d["qty_con"] for d in luot[0]["dong"]} == {10, 4}
    cho = {c["customer_id"]: c for c in client.get("/api/hoa-don-ban/hang-cho", headers=h).json()}
    assert cho[kh]["so_luot"] == 1 and cho[kh]["so_don"] == 1 and cho[kh]["gia_tri_con"] == 1400

    # Ghi một phần: lượt còn phần chưa ghi.
    assert ghi_chung_tu(client, h, kh, [(a, la, ta, 10)], so="0000801").status_code == 201
    luot = client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": kh}, headers=h).json()
    assert [d["order_line_id"] for d in luot[0]["dong"]] == [lb] and luot[0]["gia_tri_con"] == 400
    # Ghi đủ thì lượt rụng khỏi hàng chờ.
    r = ghi_chung_tu(client, h, kh, [(a, lb, ta, None)], so="0000802")
    assert r.status_code == 201
    assert client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": kh}, headers=h).json() == []
    assert kh not in {c["customer_id"] for c in client.get("/api/hoa-don-ban/hang-cho", headers=h).json()}
    # Huỷ chứng từ thì phần đó quay lại hàng chờ.
    hd = client.get("/api/hoa-don-ban/", params={"order_id": a}, headers=h).json()["items"]
    gan = next(i for i in hd if i["invoice_number"] == "0000802")
    assert client.post(f"/api/hoa-don-ban/{gan['id']}/huy", headers=h, json={"reason": "ghi nhầm"}).status_code == 200
    luot = client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": kh}, headers=h).json()
    assert luot and luot[0]["gia_tri_con"] == 400


def test_danh_sach_tong_tien_chi_cong_chung_tu_con_hieu_luc_theo_bo_loc(client):
    h = _admin(client)
    kh = _khach("TT")
    a, (la,) = _don(kh, "TTA", [(10, 1000, 10)])
    b, (lb,) = _don(kh, "TTB", [(4, 2000, 0)])
    ta, tb = giao_het(a), giao_het(b)
    x = ghi_chung_tu(client, h, kh, [(a, la, ta, None)], so="0001001").json()
    y = ghi_chung_tu(client, h, kh, [(b, lb, tb, None)], so="0001002").json()
    assert (x["amount_vnd"], y["amount_vnd"]) == (1100, 2000)

    # Trang chỉ 1 dòng nhưng tổng là của cả hai chứng từ khớp bộ lọc.
    r = client.get("/api/hoa-don-ban/", params={"customer_id": kh, "size": 1}, headers=h).json()
    assert r["total"] == 2 and len(r["items"]) == 1 and r["tong_tien"] == 3100
    # Lọc theo đơn thì chỉ cộng chứng từ của đơn đó.
    assert client.get("/api/hoa-don-ban/", params={"order_id": a}, headers=h).json()["tong_tien"] == 1100
    # Chứng từ đã huỷ không tính; lọc đúng trạng thái huỷ thì tổng là 0.
    assert client.post(f"/api/hoa-don-ban/{y['id']}/huy", headers=h, json={"reason": "ghi nhầm"}).status_code == 200
    r = client.get("/api/hoa-don-ban/", params={"customer_id": kh}, headers=h).json()
    assert r["total"] == 2 and r["tong_tien"] == 1100
    huy = client.get("/api/hoa-don-ban/", params={"customer_id": kh, "trang_thai": "cancelled"}, headers=h).json()
    assert huy["total"] == 1 and huy["tong_tien"] == 0


def test_hang_cho_co_ngay_giao_som_nhat(client):
    h = _admin(client)
    kh = _khach("NS")
    a, _ = _don(kh, "NSA", [(10, 1000, 0)])
    b, _ = _don(kh, "NSB", [(5, 500, 0)])
    giao_het(a)
    giao_het(b)
    cho = {c["customer_id"]: c for c in client.get("/api/hoa-don-ban/hang-cho", headers=h).json()}
    luot = client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": kh}, headers=h).json()
    ngay = [l["ngay_giao"] for l in luot if l["ngay_giao"]]
    assert len(luot) == 2 and ngay
    # Ngày nhận sớm nhất của khách = nhỏ nhất trong các lượt chưa ghi (một trường, không nối chuỗi).
    assert cho[kh]["ngay_giao_som_nhat"] == min(ngay)


def test_luot_thuong_mai_trong_luot_chua_ghi(client, monkeypatch):
    from app.config import settings
    from tests.test_don_thuong_mai import _admin as admin_tm, _hang
    from tests.test_luot_xuat_thuong_mai import _don_chot, _kho, _nhap

    monkeypatch.setattr(settings, "phan_he_bat", "thuong_mai")
    h = admin_tm(client)
    hid, dv = _hang(client, h, "TM-HDB", gia=10000)
    kho = _kho(client, h, "Kho CH HDB")
    _nhap(client, h, kho, hid, dv, 10, 6000)
    d = _don_chot(client, h, hid, dv, qty=4, kh="KH hóa đơn bán TM")
    ol = d["lines"][0]["id"]
    st = client.post(f"/api/thuong-mai/don/{d['id']}/xuat", headers=h, json={
        "kho_id": kho, "ghi_so": True, "lines": [{"order_line_id": ol, "qty": 1}]}).json()
    luot = st["luot"][0]
    with SessionLocal() as db:
        cid = db.get(Order, d["id"]).customer_id

    ds = client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": cid}, headers=h).json()
    assert [(g["kind_luot"], g["luot_id"], g["ma"], g["gia_tri_con"]) for g in ds] == [
        ("tm", luot["id"], luot["ma"], 10000)]
    # Ghi bằng lượt xuất (không dùng chuyến giao) ⇒ lượt rụng khỏi hàng chờ.
    r = ghi_chung_tu(client, h, cid, [(d["id"], ol, ("tm", luot["id"]), None)], so="0000901")
    assert r.status_code == 201, r.text
    assert r.json()["amount_vnd"] == 10000 and r.json()["lines"][0]["luot_xuat_tm_id"] == luot["id"]
    assert client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": cid}, headers=h).json() == []
    # Đơn thương mại mà trỏ chuyến giao thì chặn.
    r = ghi_chung_tu(client, h, cid, [(d["id"], ol, 999, 1)], so="0000902")
    assert r.status_code == 422


def test_migration_chep_quyen_hoa_don_ban(client):
    from app.db_migrations import _migrate_hoa_don_ban_quyen_ghi_chu

    with SessionLocal() as db:
        db.execute(text("DELETE FROM role_permissions WHERE module_key = 'hoa_don_ban'"))
        db.execute(text("DELETE FROM modules WHERE key = 'hoa_don_ban'"))
        vai = [r[0] for r in db.execute(text("SELECT id FROM roles ORDER BY id LIMIT 3")).all()]
        v_tao, v_huy, v_khong = vai
        db.execute(text("DELETE FROM role_permissions WHERE role_id IN (:a, :b, :c) AND module_key = 'phieu_thu'"),
                   {"a": v_tao, "b": v_huy, "c": v_khong})
        db.execute(text("INSERT INTO role_permissions (role_id, module_key, can_read, can_create, can_update, "
                        "can_delete, scope, can_cancel) VALUES (:r, 'phieu_thu', true, true, false, false, 'own', true)"),
                   {"r": v_tao})
        db.execute(text("INSERT INTO role_permissions (role_id, module_key, can_read, can_create, can_update, "
                        "can_delete, scope, can_cancel) VALUES (:r, 'phieu_thu', true, false, false, false, 'own', true)"),
                   {"r": v_huy})
        db.execute(text("INSERT INTO role_permissions (role_id, module_key, can_read, can_create, can_update, "
                        "can_delete, scope, can_cancel) VALUES (:r, 'phieu_thu', true, false, false, false, 'own', false)"),
                   {"r": v_khong})
        db.commit()

        def quyen(vid):
            row = db.execute(text("SELECT can_read, can_create, can_update, can_delete, scope, can_cancel "
                                  "FROM role_permissions WHERE role_id = :r AND module_key = 'hoa_don_ban'"),
                             {"r": vid}).first()
            return tuple(row) if row else None

        for _ in range(2):   # chạy lại không đẻ hàng trùng
            _migrate_hoa_don_ban_quyen_ghi_chu(db)
        assert db.execute(text("SELECT label FROM modules WHERE key = 'hoa_don_ban'")).scalar() == "Hóa đơn bán"
        assert quyen(v_tao) == (True, True, True, False, "all", True)      # Tạo phiếu thu ⇒ Xem/Tạo/Sửa (+Huỷ theo ô)
        assert quyen(v_huy) == (True, False, False, False, "all", True)    # chỉ Huỷ phiếu thu ⇒ Xem + Huỷ
        assert quyen(v_khong) is None
        # Vai không có quyền phiếu thu nào của ba vai thử thì không có dòng; mỗi vai tối đa MỘT dòng.
        assert db.execute(text("SELECT COUNT(*) FROM role_permissions WHERE module_key = 'hoa_don_ban' "
                               "AND role_id IN (:a, :b, :c)"), {"a": v_tao, "b": v_huy, "c": v_khong}).scalar() == 2
