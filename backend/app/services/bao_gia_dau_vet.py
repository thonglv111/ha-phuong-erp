"""Dấu vết nội dung báo giá nháp (01/01/2027): hai người cùng sửa một bản thì người lưu sau được báo,
và nhật ký kể đúng số nào đã đổi.

`moc_sua` là dấu của NỘI DUNG, không phải giờ sửa cuối: `quotes.updated_at` nhích cả khi người soạn chỉ mở
xem quyết định duyệt, và lại không nhích khi chỉ dòng hàng đổi. Giá vốn, markup không vào dấu và không vào
nhật ký vì người thiếu quyền xem vốn cũng đọc được hai chỗ này."""
from __future__ import annotations

import hashlib
import json

from .dinh_dang import so_vn


def _so(x) -> float:
    return round(float(x or 0), 2)


def _chu(x) -> str:
    return (x or "").strip()


def chup(quote, version) -> dict:
    """Ảnh chụp các ô người dùng sửa được của bản nháp, giá trị đã chuẩn hóa để so được với nhau."""
    dong = sorted(version.items, key=lambda i: (i.line_no or 0, i.id or 0)) if version is not None else []
    return {
        "khach_id": quote.customer_id, "khach": _chu(quote.customer_name_snapshot),
        "lien_he": quote.contact_id, "dia_chi": _chu(quote.delivery_address),
        "han": quote.valid_until.isoformat() if quote.valid_until else "",
        "dieu_khoan": _chu(quote.terms_text), "ghi_chu": _chu(quote.customer_note),
        "noi_bo": _chu(quote.internal_note),
        "dong": [{
            "ten": _chu(i.product_name), "sl": _so(i.quantity), "dvt": _chu(i.unit), "ban": _so(i.selling_price),
            "ck": _so(i.discount_amount), "ck_pct": _so(i.discount_percent), "ke": _so(i.ke_gia),
            "vat": _so(i.vat_percent), "dien_giai": _chu(i.dien_giai), "ghi_chu": _chu(i.note),
        } for i in dong],
    }


def moc_sua(quote, version) -> str:
    """Chuỗi màn gửi lại lúc lưu: khác với bản đang có nghĩa là đã có người lưu chen vào giữa."""
    return hashlib.sha1(json.dumps(
        [version.id if version is not None else None, chup(quote, version)],
        ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:20]


def _ngay(iso: str) -> str:
    return "/".join(reversed(iso.split("-"))) if iso else "trống"


_O_SO = (("sl", "số lượng", ""), ("ban", "giá bán", " đ"), ("ck", "chiết khấu", " đ"), ("ke", "kê", " đ"),
         ("vat", "VAT", "%"))


def _theo_ten(dong: list[dict]) -> dict[tuple[str, int], dict]:
    """Ghép dòng cũ với dòng mới theo tên; trùng tên thì theo lần xuất hiện."""
    dem: dict[str, int] = {}
    ra = {}
    for d in dong:
        dem[d["ten"]] = dem.get(d["ten"], 0) + 1
        ra[(d["ten"], dem[d["ten"]])] = d
    return ra


def ke_doi(cu: dict, moi: dict) -> str:
    """Kể phần đã đổi giữa hai ảnh chụp, `""` nếu không đổi gì."""
    y: list[str] = []
    if cu["khach_id"] != moi["khach_id"]:
        y.append(f"khách hàng {cu['khach'] or 'trống'} thành {moi['khach'] or 'trống'}")
    truoc, sau = _theo_ten(cu["dong"]), _theo_ten(moi["dong"])
    for k, m in sau.items():
        c = truoc.get(k)
        if c is None:
            y.append(f"thêm {m['ten']} số lượng {so_vn(m['sl'])} giá bán {so_vn(m['ban'])} đ")
            continue
        o = [f"{nhan} {so_vn(c[f])}{dv} thành {so_vn(m[f])}{dv}" for f, nhan, dv in _O_SO if c[f] != m[f]]
        if c["dvt"] != m["dvt"]:
            o.append(f"đơn vị {c['dvt']} thành {m['dvt']}")
        o += [f"sửa {nhan}" for f, nhan in (("dien_giai", "diễn giải"), ("ghi_chu", "ghi chú")) if c[f] != m[f]]
        if o:
            y.append(f"{m['ten']} {', '.join(o)}")
    y += [f"bỏ {c['ten']}" for k, c in truoc.items() if k not in sau]
    if cu["han"] != moi["han"]:
        y.append(f"hạn hiệu lực {_ngay(cu['han'])} thành {_ngay(moi['han'])}")
    if cu["khach_id"] == moi["khach_id"] and cu["lien_he"] != moi["lien_he"]:
        y.append("đổi người liên hệ")
    y += [f"sửa {nhan}" for f, nhan in (("dia_chi", "địa chỉ giao"), ("dieu_khoan", "điều khoản"),
                                        ("ghi_chu", "ghi chú cho khách"), ("noi_bo", "ghi chú nội bộ"))
          if cu[f] != moi[f]]
    return "; ".join(y)


def cau_da_luu(audit, quote, actor) -> str:
    """Câu báo cho người lưu sau: ai vừa lưu, lúc nào, và phải làm gì tiếp."""
    from .gio_xuong import ve_gio_xuong

    cuoi = audit.lan_cuoi(target=f"quote:{quote.id}", action="update_quote")
    if cuoi is None:
        ai = "Báo giá này vừa được sửa ở nơi khác"
    else:
        ten = "Bạn" if cuoi.actor_user_id == actor.id else (cuoi.actor_name_luc_do or "Người khác")
        noi = " ở cửa sổ khác" if cuoi.actor_user_id == actor.id else ""
        ai = f"{ten} vừa lưu báo giá này{noi} lúc {ve_gio_xuong(cuoi.created_at):%H:%M}"
    return f"{ai} nên phần đang sửa chưa được lưu. Bấm Tải lại để lấy bản mới rồi sửa tiếp."
