"""Công nợ phải thu theo NGƯỜI LIÊN HỆ — chỉ In Hà Phương, cờ `loc_theo_lien_he`
(docs/design-ha-phuong-30-11-2026.md phần 2, mục "Công nợ phải thu theo người liên hệ").

Nợ của một người = tổng còn nợ của các hoá đơn thuộc đơn có `contact_id` của người đó. Phiếu thu đã trừ vào
hoá đơn / cọc của đơn nào thì giảm nợ người của đơn đó, nên không cần ghi người liên hệ lên phiếu thu. Tiền
khách đang để (chưa trừ vào hoá đơn nào) là phần chung của công ty, không chia cho ai. Hạn mức, số ngày cho
nợ, người phụ trách vẫn theo khách.

Dòng con chỉ dựng khi màn xem ẢNH CHỤP (kỳ kết thúc hôm nay): kỳ đã qua thì dòng khách đọc số dư cuối kỳ của
sổ 131 theo khách, sổ đó không tách theo người nên dòng con không cộng lại bằng dòng khách được.
"""
from __future__ import annotations

from datetime import date
from types import SimpleNamespace

from ..phan_he import LOC_THEO_LIEN_HE, tat

CHUA_GHI = "Chưa ghi người liên hệ"


def bat() -> bool:
    return not tat(LOC_THEO_LIEN_HE)


def _aging_rong() -> dict[str, dict[str, int]]:
    from .accounting_service import _aging_rong as goc

    return goc()


def ro_tuoi(so_ngay_tre: int) -> str:
    from .accounting_service import ro_tuoi as goc

    return goc(so_ngay_tre)


def _muc(cid, lh) -> dict:
    return {
        "contact_id": lh, "code": None, "ten": CHUA_GHI if lh is None else None, "sdt": None,
        "active": True, "invoice_count": 0, "total_due": 0, "overdue_amount": 0, "no_han_amount": 0,
        "aging": _aging_rong(), "received_in_period": 0, "ban_trong_ky": 0,
        "thu_gan_nhat_ngay": None, "thu_gan_nhat_tien": 0,
    }


def dong_con(
    repo, rows: list[dict], *, hom_nay: date, thu_dong: list[tuple], lan_thu: list[tuple] | None,
    ky: tuple[date, date] | None,
) -> dict[int | None, list[dict]]:
    """`{customer_id: [dòng con]}` từ các dòng hoá đơn của `receivable_rows` (mang `contact_id` của đơn).

    `thu_dong` = `repo.thu_cong_no_theo_dong(...)` của kỳ (đã thu trong kỳ), `lan_thu` =
    `repo.lan_thu_cuoi_cong_no()` (None = bỏ lần thu gần nhất), `ky` = (từ, đến) để cộng bán trong kỳ."""
    don_lh = {r["order_id"]: (r["customer_id"], r.get("contact_id")) for r in rows}
    hd_lh = {r["invoice_id"]: (r["customer_id"], r.get("contact_id")) for r in rows}
    phan_lh = {(r["invoice_id"], r["order_id"]): (r["customer_id"], r.get("contact_id")) for r in rows}
    hd_no: dict[tuple, set] = {}
    con: dict[tuple, dict] = {}

    def lay(cid, lh) -> dict:
        k = (cid, lh)
        if k not in con:
            con[k] = _muc(cid, lh)
        return con[k]

    for r in rows:
        m = lay(r["customer_id"], r.get("contact_id"))
        if ky is not None and ky[0] <= r["ngay_chung_tu"] <= ky[1]:
            m["ban_trong_ky"] += r["amount"]
        no = r["remaining_amount"]
        if no <= 0:
            continue
        # Đếm CHỨNG TỪ còn nợ của người này, không đếm phần.
        hd_no.setdefault((r["customer_id"], r.get("contact_id")), set()).add(r["invoice_id"])
        m["invoice_count"] = len(hd_no[(r["customer_id"], r.get("contact_id"))])
        m["total_due"] += no
        tre = (hom_nay - r["due_date"]).days if r["due_date"] is not None and r["due_date"] < hom_nay else 0
        if tre > 0:
            m["overdue_amount"] += no
        else:
            m["no_han_amount"] += no
        khoa = ro_tuoi(tre)
        m["aging"][khoa]["amount"] += no
        m["aging"][khoa]["count"] += 1

    for hd_id, don_id, tien in thu_dong:
        k = (phan_lh.get((hd_id, don_id)) or hd_lh.get(hd_id)) if hd_id is not None else don_lh.get(don_id)
        if k is not None:
            lay(*k)["received_in_period"] += int(tien)
    for hd_id, don_id, ngay, _, tien in lan_thu or []:
        k = (phan_lh.get((hd_id, don_id)) or hd_lh.get(hd_id)) if hd_id is not None else don_lh.get(don_id)
        if k is not None and k in con and con[k]["thu_gan_nhat_ngay"] is None:
            con[k]["thu_gan_nhat_ngay"] = ngay
            con[k]["thu_gan_nhat_tien"] = int(tien)

    ten = repo.lien_he_theo_ids({lh for (_, lh) in con if lh is not None})
    ra: dict[int | None, list[dict]] = {}
    for (cid, lh), m in con.items():
        if not (m["total_due"] or m["received_in_period"] or m["ban_trong_ky"]):
            continue
        if lh is not None:
            c = ten.get(lh)
            m["code"], m["ten"], m["sdt"], m["active"] = (
                (c.code, c.name, c.phone, c.active) if c else (None, f"Người liên hệ #{lh}", None, True))
        ra.setdefault(cid, []).append(m)
    for ds in ra.values():
        # Người có tên trước theo nợ giảm dần, "Chưa ghi" cuối.
        ds.sort(key=lambda m: (m["contact_id"] is None, -m["total_due"], m["ten"] or ""))
    return ra


_O_TIEN = ("invoice_count", "total_due", "overdue_amount", "no_han_amount", "received_in_period", "ban_trong_ky")


def loc_theo_tu(items: list[dict], tim: str) -> list[dict]:
    """Ô lọc "Người liên hệ" (gõ tên hoặc mã): chỉ còn khách có người khớp, số trên dòng khách là của
    (những) người khớp. Hạn mức, phụ trách giữ theo khách; tiền đang để không chia cho ai nên về 0."""
    tim = tim.strip().lower()
    ra = []
    for it in items:
        khop = [c for c in it.get("theo_lien_he") or []
                if c["contact_id"] is not None
                and (tim in (c["ten"] or "").lower() or tim in (c["code"] or "").lower())]
        if not khop:
            continue
        moi = dict(it)
        for k in _O_TIEN:
            moi[k] = sum(c[k] for c in khop)
        ro = _aging_rong()
        for c in khop:
            for khoa, o in c["aging"].items():
                ro[khoa]["amount"] += o["amount"]
                ro[khoa]["count"] += o["count"]
        moi["aging"] = ro
        ngay = [c for c in khop if c["thu_gan_nhat_ngay"] is not None]
        moi_nhat = max(ngay, key=lambda c: c["thu_gan_nhat_ngay"]) if ngay else None
        moi["thu_gan_nhat_ngay"] = moi_nhat["thu_gan_nhat_ngay"] if moi_nhat else None
        moi["thu_gan_nhat_tien"] = moi_nhat["thu_gan_nhat_tien"] if moi_nhat else 0
        moi["tien_dang_de"] = 0
        moi["cho_tra_lai"] = 0
        moi["vuot_han_muc"] = it["credit_limit"] > 0 and moi["total_due"] > it["credit_limit"]
        moi["vuot_bao_nhieu"] = max(0, moi["total_due"] - it["credit_limit"]) if it["credit_limit"] > 0 else 0
        if len(khop) == 1:
            moi["lien_he_ten"], moi["lien_he_sdt"] = khop[0]["ten"], khop[0]["sdt"]
        moi["theo_lien_he"] = khop
        ra.append(moi)
    return ra


def khach_co_nguoi_khop(repo, tim: str) -> set[int]:
    """Khách có người liên hệ khớp chữ gõ (tên hoặc mã), cùng luật khớp với `loc_theo_tu`."""
    tim = tim.strip().lower()
    return {cid for cid, ten, ma in repo.lien_he_ten_ma_theo_khach()
            if tim in (ten or "").lower() or tim in (ma or "").lower()}


def khop(contact_id: int | None, lien_he: int) -> bool:
    """Chứng từ của `contact_id` thuộc lựa chọn `lien_he` (-1 = chưa ghi người liên hệ)."""
    return contact_id is None if lien_he == -1 else contact_id == lien_he


def so_chi_tiet(repo, *, doi_tuong_id: int, lien_he: int, tu_ngay: date, den_ngay: date) -> dict:
    """Sao kê của MỘT người liên hệ: hoá đơn của các đơn của người đó (Nợ) và phần tiền phiếu thu đã trừ
    vào hoá đơn / cọc của các đơn đó (Có). Dư đầu kỳ, dư cuối kỳ là của người đó. Phiếu hoàn tiền khách
    và tiền đang để chưa trừ vào hoá đơn nào là phần chung, không vào sao kê theo người."""
    from . import bao_cao_cong_no as bc

    hoa_don, phieu, khach_don, ma_khach, _hoan = bc._nap_phai_thu(repo, den_ngay=den_ngay, mat=False, dong=True)
    hoa_don = [hd for hd in hoa_don if hd.customer_id == doi_tuong_id]
    lh_don = repo.lien_he_cua_don({hd.order_id for hd in hoa_don}
                                  | {ln.order_id for p in phieu for ln in getattr(p, "lines", []) if ln.order_id}
                                  | {p.order_id for p in phieu if p.order_id})
    don_hd = {hd.id: hd.order_id for hd in hoa_don}
    hoa_don = [hd for hd in hoa_don if khop(lh_don.get(hd.order_id), lien_he)]

    def don_cua(hd_id, don_id, hd_obj=None):
        # Dòng thu mang sẵn đơn của phần; chỉ phiếu cũ không có dòng mới phải suy từ chứng từ.
        if don_id is not None:
            return don_id
        return don_hd.get(hd_id) if hd_id is not None else None

    giu = []
    for p in phieu:
        if bc._khach_cua_phieu_thu(p, khach_don) != doi_tuong_id:
            continue
        dong = getattr(p, "lines", None) or []
        if dong:
            tien = sum(int(ln.amount_vnd or 0) for ln in dong
                       if khop(lh_don.get(don_cua(ln.sales_invoice_id, ln.order_id, ln.sales_invoice)), lien_he))
        else:
            tien = int(p.amount_vnd) if khop(lh_don.get(don_cua(p.sales_invoice_id, p.order_id)), lien_he) else 0
        if tien:
            q = SimpleNamespace(**vars(p))
            q.amount_vnd = tien
            giu.append((p, q))
    repo.nap_mat_phieu_thu([p for p, _ in giu])
    for p, q in giu:   # nạp mặt phiếu vào bản gốc rồi chép sang bản đã cắt tiền
        for k, v in vars(p).items():
            if k != "amount_vnd":
                setattr(q, k, v)
    so = bc._so_chi_tiet(
        bc._chung_tu_phai_thu(hoa_don, [q for _, q in giu], khach_don, ma_khach, (), den_ngay),
        doi_tuong_id=doi_tuong_id, tu_ngay=tu_ngay, den_ngay=den_ngay,
        tk=bc.TK_PHAI_THU, tieu_de="SỔ CHI TIẾT CÔNG NỢ PHẢI THU", ten_khong_gan=bc.KHONG_GAN_TEN_THU,
    )
    if not so.get("ma"):
        k = ma_khach.get(doi_tuong_id)
        so["ma"], so["ten"] = (k.code, k.name) if k else (so.get("ma"), so["ten"])
    if lien_he == -1:
        so["lien_he_ten"] = CHUA_GHI
    else:
        c = repo.lien_he_theo_ids({lien_he}).get(lien_he)
        so["lien_he_ten"] = c.name if c else None
    return so
