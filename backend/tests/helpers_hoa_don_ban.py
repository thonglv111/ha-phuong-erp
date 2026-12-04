"""Dựng chứng từ bán qua API mới `POST /api/hoa-don-ban/` cho các test cần hóa đơn bán (04/12/2026).

Đường cũ `POST /api/accounting/sales-invoices` trả 410. Hai hàm:

* `ghi_chung_tu(client, headers, customer_id, dong, ...)`: ghi chứng từ gộp, `dong` là danh sách
  `(order_id, order_line_id, trip_id, qty)` (trip_id là chuyến giao; muốn lượt xuất thương mại thì
  truyền `("tm", luot_id)`). Trả `Response` — test tự kiểm mã trạng thái.
* `ghi_hoa_don_don(client, headers, order_id, number=..., amount=None, ...)`: cùng ý nghĩa với payload
  của đường cũ (một đơn, một lượt; `amount` bỏ trống = phần còn chưa ghi của lượt). Máy chủ không nhận
  số tiền gõ tay, nên `amount` nhỏ hơn phần còn lại được dựng bằng số lượng và đơn giá tương ứng.
"""
from __future__ import annotations

from datetime import date, timedelta

from app.db import SessionLocal
from app.models.accounting import SalesInvoice, SalesInvoiceLine
from app.models.order import Order
from app.services.accounting_service import _business_today
from app.services.hoa_don_ban.phan import dung_lai_phan


def _dong_json(order_id: int, order_line_id: int, luot, qty: int | None, don_gia: int | None = None) -> dict:
    d = {"kind": "hang", "order_id": order_id, "order_line_id": order_line_id}
    if isinstance(luot, tuple) and luot[0] == "tm":
        d["luot_xuat_tm_id"] = luot[1]
    else:
        d["delivery_trip_id"] = luot
    if qty is not None:
        d["qty"] = qty
    if don_gia is not None:
        d["don_gia"] = don_gia
    return d


def ghi_chung_tu(
    client, headers, customer_id: int, dong: list[tuple], *, so: str | None = None,
    ky_hieu: str | None = "1C26TSV", ngay_hoa_don: date | None = None,
    ngay_chung_tu: date | None = None, ghi_chu: str | None = None, dong_khac: list[dict] | None = None,
):
    """`so` None = bán không hóa đơn (bỏ cả ký hiệu và ngày)."""
    body: dict = {
        "customer_id": customer_id,
        "lines": [_dong_json(*d) for d in dong] + list(dong_khac or []),
    }
    if so:
        body["invoice_symbol"] = ky_hieu
        body["invoice_number"] = so
        body["invoice_date"] = (ngay_hoa_don or _business_today()).isoformat()
    if ngay_chung_tu:
        body["ngay_chung_tu"] = ngay_chung_tu.isoformat()
    if ghi_chu:
        body["ghi_chu"] = ghi_chu
    return client.post("/api/hoa-don-ban/", json=body, headers=headers)


def khach_cua_don(order_id: int) -> int:
    with SessionLocal() as db:
        return int(db.get(Order, order_id).customer_id)


def ghi_hoa_don_don(
    client, headers, order_id: int, *, number: str, symbol: str | None = "1C26TSV",
    amount: int | None = None, delivery_trip_id: int | None = None, luot_xuat_tm_id: int | None = None,
    invoice_date: date | None = None,
):
    """Thay cho `POST /api/accounting/sales-invoices` cũ. Trả `Response` của API mới (JSON có `id`,
    `amount_vnd`, `remaining_amount`, `received_amount`, `due_date`, `status`, `invoice_number`)."""
    cid = khach_cua_don(order_id)
    r = client.get("/api/hoa-don-ban/luot-chua-ghi", params={"customer_id": cid}, headers=headers)
    assert r.status_code == 200, r.text
    luot_id, kind = (luot_xuat_tm_id, "tm") if luot_xuat_tm_id else (delivery_trip_id, "trip")
    nhom = [g for g in r.json() if g["order_id"] == order_id and (luot_id is None or (
        g["luot_id"] == luot_id and g["kind_luot"] == kind))]
    dong: list[dict] = []
    con_lai = amount
    for g in nhom:
        for d in g["dong"]:
            if con_lai is not None and con_lai <= 0:
                break
            ref = ("tm", g["luot_id"]) if g["kind_luot"] == "tm" else g["luot_id"]
            if con_lai is None or con_lai >= d["thanh_tien"]:
                dong.append(_dong_json(order_id, d["order_line_id"], ref, d["qty_con"]))
                if con_lai is not None:
                    con_lai -= d["thanh_tien"]
            else:
                vat = d["vat_pct"]
                gia = -(-con_lai * 100 // (100 + vat))   # trần: thành tiền ≥ phần cần
                dong.append(_dong_json(order_id, d["order_line_id"], ref, 1, don_gia=gia))
                con_lai = 0
        if amount is None and luot_id is None:
            break
    if not dong:
        # Không còn phần chưa ghi: gửi một dòng rỗng để máy chủ báo lỗi đúng chỗ.
        gia = {"kind": "hang", "order_id": order_id, "order_line_id": 0}
        return client.post("/api/hoa-don-ban/", headers=headers, json={
            "customer_id": cid, "lines": [gia], "invoice_symbol": symbol, "invoice_number": number})
    body = {"customer_id": cid, "lines": dong, "invoice_number": number,
            "invoice_date": (invoice_date or _business_today()).isoformat()}
    if invoice_date is not None:
        # Payload cũ chỉ có MỘT ngày (ngày hóa đơn) và nó vừa là ngày ghi nợ vừa là mốc tính hạn.
        body["ngay_chung_tu"] = invoice_date.isoformat()
    if symbol is not None:
        body["invoice_symbol"] = symbol
    return client.post("/api/hoa-don-ban/", headers=headers, json=body)


def ghi_theo_payload_cu(client, headers, payload: dict):
    """Nhận ĐÚNG payload của `POST /api/accounting/sales-invoices` cũ (order_id, invoice_symbol,
    invoice_number, invoice_date, delivery_trip_id | luot_xuat_tm_id, amount_vnd) và ghi bằng API mới —
    để test cũ chỉ đổi một dòng gọi mà giữ nguyên ý nghĩa assertion."""
    p = dict(payload)
    ngay = p.get("invoice_date")
    if not p.get("delivery_trip_id") and not p.get("luot_xuat_tm_id"):
        # Đường cũ bắt buộc chọn lượt; đường mới cũng không có dòng hàng nào không trỏ lượt.
        return client.post("/api/hoa-don-ban/", headers=headers, json={
            "customer_id": khach_cua_don(p["order_id"]), "invoice_number": p.get("invoice_number") or None,
            "invoice_symbol": p.get("invoice_symbol"),
            "lines": [{"kind": "hang", "order_id": p["order_id"], "order_line_id": 1}]})
    return ghi_hoa_don_don(
        client, headers, p["order_id"], number=p.get("invoice_number", ""), symbol=p.get("invoice_symbol"),
        amount=p.get("amount_vnd"), delivery_trip_id=p.get("delivery_trip_id"),
        luot_xuat_tm_id=p.get("luot_xuat_tm_id"),
        invoice_date=date.fromisoformat(ngay) if isinstance(ngay, str) else ngay,
    )


def tao_chung_tu_orm(
    db, *, customer_id: int, dong: list[dict], invoice_symbol: str | None = None,
    invoice_number: str | None = None, invoice_date: date | None = None,
    ngay_chung_tu: date | None = None, ngay_tinh_han: date | None = None, loai: str = "goc",
    status: str = "issued", payment_term_days: int | None = None, ke_thue_tndn_pct: float | None = None,
    customer_name: str = "Khách", het_hieu_luc_tu: date | None = None, thay_boi_id: int | None = None,
) -> SalesInvoice:
    """Dựng chứng từ bán bằng ORM (cho test cần số liệu mà không đi qua luật ghi của API): đầu + dòng,
    rồi `dung_lai_phan` dựng phần và tổng. `dong` = dict cột của `SalesInvoiceLine`, tối thiểu
    `order_id` + `thanh_tien`; không nêu `kind` thì là dòng `khac`, `tien_truoc_thue` mặc định = thành
    tiền. Commit; trả chứng từ (đã nạp phần)."""
    ngay = ngay_chung_tu or invoice_date or _business_today()
    han = ngay_tinh_han or invoice_date or ngay
    hd = SalesInvoice(
        customer_id=customer_id, customer_name_snapshot=customer_name, invoice_symbol=invoice_symbol,
        invoice_number=invoice_number, invoice_date=invoice_date, ngay_chung_tu=ngay, ngay_tinh_han=han,
        loai=loai, status=status, amount_vnd=0, payment_term_days_snapshot=payment_term_days,
        due_date=(han + timedelta(days=payment_term_days)) if payment_term_days is not None else None,
        ke_thue_tndn_pct=ke_thue_tndn_pct, het_hieu_luc_tu=het_hieu_luc_tu, thay_boi_id=thay_boi_id,
    )
    db.add(hd)
    db.flush()
    for d in dong:
        row = {"kind": "khac", "tien_thue": 0, "chiet_khau": 0, "ke_gia": 0, **d}
        row.setdefault("tien_truoc_thue", int(row["thanh_tien"]) - int(row["tien_thue"]))
        hd.lines.append(SalesInvoiceLine(**row))
    dung_lai_phan(db, hd)
    db.commit()
    return hd


def tao_hoa_don_orm(
    db, *, order_id: int, customer_id: int, amount_vnd: int, chiet_khau: int = 0, ke_gia: int = 0,
    ke_thue_tndn_pct: float | None = None, delivery_trip_id: int | None = None,
    luot_xuat_tm_id: int | None = None, **dau,
) -> SalesInvoice:
    """Chứng từ MỘT đơn một dòng `khac` — thay cho `SalesInvoice(order_id=..., amount_vnd=...)` của test
    cũ. `chiet_khau` / `ke_gia` đi vào dòng (nên vào phần). Các khoá còn lại như `tao_chung_tu_orm`."""
    dau.setdefault("customer_name", "Khách")
    if ke_gia and ke_thue_tndn_pct is None:
        ke_thue_tndn_pct = 20.0
    return tao_chung_tu_orm(
        db, customer_id=customer_id, ke_thue_tndn_pct=ke_thue_tndn_pct,
        dong=[{"order_id": order_id, "thanh_tien": amount_vnd, "chiet_khau": chiet_khau, "ke_gia": ke_gia,
               "delivery_trip_id": delivery_trip_id, "luot_xuat_tm_id": luot_xuat_tm_id}], **dau)
