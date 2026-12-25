"""G5 Phiếu giao hàng: số máy chủ trả thêm cho màn danh sách và ngăn xem phiếu."""
from __future__ import annotations

from tests.phieu_giao_hang.test_g2_lap_xac_nhan import (  # noqa: F401 — `h` là fixture
    GOC, _don, _khach, _lap, _nguoi, h,
)
from tests.phieu_giao_hang.test_g3_kho import _gui, _xem, _xuat
from tests.phieu_giao_hang.test_g4_doc import KHOA_TIEN, _ghi_hd, _mot


def test_bo_loc_chi_liet_khach_kho_nguoi_lap_trong_pham_vi(client, h):
    kh1, _o, _l, p1 = _mot(client, h)
    kh2, _o2, _l2, _p2 = _mot(client, h, gui=False)
    r = client.get(f"{GOC}/bo-loc", headers=h)
    assert r.status_code == 200, r.text
    ra = r.json()
    assert {x["id"] for x in ra["khach"]} == {kh1, kh2}
    assert [x["id"] for x in ra["kho"]] == [p1["kho_id"]] and ra["kho"][0]["ten"]
    assert len(ra["nguoi_lap"]) == 1 and ra["nguoi_lap"][0]["ten"]


def test_chi_tiet_co_lo_so_giao_da_lap_hoa_don_va_dai_tong_quan(client, h):
    kh, o, lid, p = _mot(client, h)
    _xuat(client, h, p, (o, 10))
    _ghi_hd(client, h, kh, o, lid, 4, p, so="G50001")
    ra = _xem(client, h, p)
    d = ra["dong"][0]
    assert (d["so_giao"], d["da_ghi"]) == (10, 4)
    assert d["lo"] and all(isinstance(x, str) and x for x in d["lo"])
    assert "khach_ma_so_thue" in ra and "khach_dia_chi" in ra
    assert ra["orders"][0]["thuong_mai"] is False
    tq = ra["tong_quan"]
    assert tq["so_mat_hang"] == 1
    assert (tq["hoa_don"]["tien_da_ghi"], tq["hoa_don"]["tien_con_lai"]) == (4000, 6000)
    assert [c["ma"] for c in tq["hoa_don"]["chung_tu"]] and tq["thu"] == {"da_thu": 0, "tong": 4000}


def test_chi_tiet_thieu_xem_tien_khong_co_so_tien_nao(client, h):
    kh, o, lid, p = _mot(client, h)
    _xuat(client, h, p, (o, 10))
    _ghi_hd(client, h, kh, o, lid, 4, p, so="G50002")
    h2 = _nguoi("g5_mu_tien", {"phieu_giao_hang": dict(can_read=True)})
    r = client.get(f"{GOC}/{p['id']}", headers=h2)
    assert r.status_code == 200, r.text
    ra = r.json()
    tq = ra["tong_quan"]
    assert "thu" not in tq and "tien_da_ghi" not in tq["hoa_don"] and "tien_con_lai" not in tq["hoa_don"]
    assert ra["dong"][0]["da_ghi"] == 4
    for khoa in KHOA_TIEN + ("da_thu", "tien_da_ghi", "tien_con_lai"):
        assert f'"{khoa}"' not in r.text, khoa


def test_tick_tung_mon_da_len_xe(client, h):
    _kh, _o, _lid, p = _mot(client, h)
    dong = p["dong"][0]["id"]
    r = client.post(f"{GOC}/{p['id']}/len-xe", headers=h, json={"dong_id": dong, "len_xe": True})
    assert r.status_code == 200, r.text
    assert r.json()["dong"][0]["gio_len_xe"] and r.json()["ban_sua"] == p["ban_sua"]
    r = client.post(f"{GOC}/{p['id']}/len-xe", headers=h, json={"dong_id": dong, "len_xe": False})
    assert r.json()["dong"][0]["gio_len_xe"] is None
    chi_xem = _nguoi("g5_chi_xem", {"phieu_giao_hang": dict(can_read=True)})
    r = client.post(f"{GOC}/{p['id']}/len-xe", headers=chi_xem, json={"dong_id": dong, "len_xe": True})
    assert r.status_code == 403, r.text
