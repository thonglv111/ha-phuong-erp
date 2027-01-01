"""Hai người cùng sửa một báo giá nháp: người lưu sau được báo, không đè phần người trước; nhật ký kể số đã
đổi (01/01/2027)."""
from __future__ import annotations

import pytest

from tests.che_do_cu import che_do_ha_phuong  # noqa: F401
from tests.test_bao_gia_thuong_mai import _GHI, _bao_gia, _nguoi
from tests.test_don_thuong_mai import _admin, _hang, _khach
from tests.test_quotation_from_ptg import _h, _seed_ptg, _token


@pytest.fixture
def bat_tm(che_do_ha_phuong):
    """Bản cài có thương mại."""


def _nhat_ky(client, h, qid: int) -> list[str]:
    return [a["detail"] for a in client.get(f"/api/quotations/{qid}/activity", headers=h).json()["items"]
            if a["action"] == "update_quote"]


def _tao(client, h) -> dict:
    r = client.post("/api/quotations", json={"phieu_tinh_gia_id": _seed_ptg()}, headers=h)
    assert r.status_code == 201, r.text
    return r.json()


def _sua_gia(d: dict, gia: int, **them) -> dict:
    it = d["items"][0]
    return {"valid_until": d["valid_until"], "terms_text": d["terms_text"], "moc_sua": d["moc_sua"],
            "items": [{"id": it["id"], "margin_percent": 20, "manual_selling_price": gia}], **them}


def test_nguoi_luu_sau_khong_de_phan_nguoi_truoc(client):
    h1 = _h(_token(client))
    h2 = _nguoi("sua-sau", {"bao_gia": _GHI})
    d = _tao(client, h1)
    url = f"/api/quotations/{d['id']}"
    assert d["moc_sua"]
    assert client.put(url, json=_sua_gia(d, 12_000_000), headers=h1).status_code == 200

    r = client.put(url, json=_sua_gia(d, 10_000_000), headers=h2)        # còn cầm bản cũ
    assert r.status_code == 409 and "vừa lưu báo giá này" in r.json()["detail"]
    moi = client.get(url, headers=h2).json()
    assert moi["items"][0]["selling_price"] == 12_000_000                # phần người trước còn nguyên

    assert client.put(url, json=_sua_gia(moi, 10_000_000), headers=h2).status_code == 200   # tải lại rồi lưu


def test_chi_sua_dong_hang_cung_doi_moc_va_mo_lai_khong_doi(client):
    h = _h(_token(client))
    d = _tao(client, h)
    url = f"/api/quotations/{d['id']}"
    assert client.get(url, headers=h).json()["moc_sua"] == d["moc_sua"]
    r = client.put(url, json=_sua_gia(d, 11_000_000), headers=h).json()
    assert r["moc_sua"] != d["moc_sua"]
    assert client.get(url, headers=h).json()["moc_sua"] == r["moc_sua"]  # lưu tiếp bằng mốc vừa nhận được
    r2 = client.put(url, json=_sua_gia(r, 11_500_000), headers=h)
    assert r2.status_code == 200, r2.text


def test_khong_gui_moc_thi_nhu_cu(client):
    h = _h(_token(client))
    d = _tao(client, h)
    for t in ("Một", "Hai"):
        assert client.put(f"/api/quotations/{d['id']}", json={"terms_text": t}, headers=h).status_code == 200


def test_nhat_ky_ke_so_da_doi_khong_lo_gia_von(client):
    h = _h(_token(client))
    d = _tao(client, h)
    url = f"/api/quotations/{d['id']}"
    cu = int(d["items"][0]["selling_price"])
    r = client.put(url, json=_sua_gia(d, 12_000_000), headers=h).json()
    client.put(url, json=_sua_gia(r, 12_000_000, terms_text="Giao trong 5 ngày"), headers=h)
    [nk] = _nhat_ky(client, h, d["id"])                                  # hai lần lưu liền nhau chung một dòng
    assert f"giá bán {cu:,}".replace(",", ".") + " đ thành 12.000.000 đ" in nk
    assert nk.endswith("; sửa điều khoản")
    assert "markup" not in nk.lower() and "vốn" not in nk.lower()


def test_bao_gia_thuong_mai_cung_chan(client, bat_tm):
    h1 = _admin(client)
    h2 = _nguoi("tm-sua-sau", {"bao_gia_thuong_mai": _GHI, "hang_thuong_mai": {"can_read": True}})
    hid, dv = _hang(client, h1, "TM-DE1", gia=5000)
    kh = _khach(client, h1, "KH cùng sửa")
    d = _bao_gia(client, h1, kh, hid, dv)
    url = f"/api/thuong-mai/bao-gia/{d['id']}"

    def than(sl):
        return {"customer_id": kh, "moc_sua": d["moc_sua"],
                "lines": [{"hang_id": hid, "dvt": dv, "qty": sl, "vat_pct": 10}]}

    r = client.put(url, headers=h1, json=than(20))
    assert r.status_code == 200, r.text
    r2 = client.put(url, headers=h2, json=than(30))
    assert r2.status_code == 409 and "vừa lưu báo giá này" in r2.json()["detail"]
    assert client.get(f"/api/quotations/{d['id']}", headers=h1).json()["items"][0]["quantity"] == 20
    assert "số lượng 10 thành 20" in _nhat_ky(client, h1, d["id"])[0]
    assert client.put(url, headers=h2, json={**than(30), "moc_sua": r.json()["moc_sua"]}).status_code == 200


def test_cau_khoa_la_for_update():
    from sqlalchemy.dialects import postgresql

    from app.repositories.quotation_repo import QuotationRepository

    assert str(QuotationRepository.cau_khoa(1).compile(dialect=postgresql.dialect())).rstrip().endswith("FOR UPDATE")
