"""Hàng chờ "Đã nhận chưa có hóa đơn" của Hóa đơn mua (04/12/2026, spec §11.10).

Luật canh ở đây:
1. Đợt đã nhận mà chưa ghi hóa đơn hiện trong hàng chờ, gom theo nhà cung cấp.
2. Ghi một phần vẫn còn, với giá trị còn lại; ghi đủ thì nhà cung cấp rụng.
3. Huỷ hóa đơn thì đợt quay lại.
4. Dòng dịch vụ không ảnh hưởng hàng chờ.
5. Hàng chờ có kênh thông báo `hoa_don_mua` (chấm không số).
"""
from __future__ import annotations

from tests.test_hoa_don_mua_api import URL, _dot_1000, _hang, _tao
from tests.test_payables_api import _headers


def _cho(client, headers) -> dict[int, dict]:
    r = client.get(f"{URL}/hang-cho", headers=headers)
    assert r.status_code == 200, r.text
    return {x["supplier_id"]: x for x in r.json()}


def test_dot_nhan_chua_ghi_hien_trong_hang_cho(client):
    headers = _headers(client)
    ncc, dl, _, _ = _dot_1000(client, headers, "NCC Cho 1")
    cho = _cho(client, headers)
    dong = cho[ncc["id"]]
    assert dong["supplier_name"] == "NCC Cho 1"
    assert dong["so_dot"] == 1
    assert dong["gia_tri_chua_ghi"] == 2_200_000
    assert dong["dong_dot_ids"] == [dl]
    assert dong["ngay_nhan_som_nhat"]


def test_ghi_mot_phan_van_con_ghi_du_thi_rung(client):
    headers = _headers(client)
    ncc, dl, _, _ = _dot_1000(client, headers, "NCC Cho 2")
    _tao(client, headers, ncc["id"], [_hang(dl, 400)], so="A")
    con = _cho(client, headers)[ncc["id"]]
    assert con["so_dot"] == 1
    assert con["gia_tri_chua_ghi"] == 2_200_000 - 880_000  # 600 / 1000 tờ còn lại

    _tao(client, headers, ncc["id"], [_hang(dl, 600)], so="B")
    assert ncc["id"] not in _cho(client, headers)


def test_huy_hoa_don_thi_dot_quay_lai(client):
    headers = _headers(client)
    ncc, dl, _, _ = _dot_1000(client, headers, "NCC Cho 3")
    hd = _tao(client, headers, ncc["id"], [_hang(dl, 1000)], so="A")
    assert ncc["id"] not in _cho(client, headers)
    r = client.post(f"{URL}/{hd['id']}/huy", json={"reason": "Nhập nhầm"}, headers=headers)
    assert r.status_code == 200, r.text
    quay = _cho(client, headers)[ncc["id"]]
    assert quay["gia_tri_chua_ghi"] == 2_200_000


def test_dong_dich_vu_khong_anh_huong_hang_cho(client):
    headers = _headers(client)
    ncc, dl, _, _ = _dot_1000(client, headers, "NCC Cho 4")
    _tao(
        client, headers, ncc["id"],
        [{"kind": "dich_vu", "dien_giai": "Cước", "qty": 1, "don_gia": 100_000, "vat_pct": 0}],
        so="DV", truoc=100_000, tong=100_000,
    )
    assert _cho(client, headers)[ncc["id"]]["gia_tri_chua_ghi"] == 2_200_000


def test_hang_cho_khop_dong_chua_ghi_cua_man_ghi(client):
    """Hàng chờ và Bước 1 của ngăn ghi dùng chung một công thức: giá trị khớp từng đồng."""
    headers = _headers(client)
    ncc, dl, _, _ = _dot_1000(client, headers, "NCC Cho 5")
    _tao(client, headers, ncc["id"], [_hang(dl, 333)], so="A")
    dong = client.get(f"{URL}/dong-chua-ghi", params={"supplier_id": ncc["id"]}, headers=headers).json()
    assert _cho(client, headers)[ncc["id"]]["gia_tri_chua_ghi"] == sum(d["thanh_tien_goi_y"] for d in dong)


def test_kenh_thong_bao_hoa_don_mua_hop_le():
    from app.services.thong_bao_man import KENH, kenh_hop_le

    assert "hoa_don_mua" in KENH and kenh_hop_le("hoa_don_mua")
