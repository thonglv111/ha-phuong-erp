"""Giao từng phần: tiền các phiếu cộng lại đúng bằng tiền đơn, mọi chỗ bày cùng một số."""
from __future__ import annotations

from tests.phieu_giao_hang.test_g2_lap_xac_nhan import (  # noqa: F401 — `h` là fixture
    GOC, _don, _khach, _lap, h,
)
from tests.phieu_giao_hang.test_g8_ck_thue import _ghi_dong


def test_ba_lan_giao_cong_lai_bang_tien_don(client, h):
    kh = _khach()
    o, (line,) = _don(kh, ("Hop", 10, None))
    _ghi_dong(line, line_total=10_001)
    ds = [_lap(client, h, kh, (o, line, so)) for so in (3, 3, 4)]
    chi_tiet = [client.get(f"{GOC}/{p['id']}", headers=h).json() for p in ds]
    assert [p["dong"][0]["thanh_tien"] for p in chi_tiet] == [3000, 3001, 4000]
    assert [p["tam_tinh"] for p in chi_tiet] == [3000, 3001, 4000]
    tren_luoi = {d["id"]: d["tam_tinh"] for d in client.get(GOC, headers=h).json()["items"]}
    assert [tren_luoi[p["id"]] for p in ds] == [3000, 3001, 4000]

    # Màn đang soạn tính từ số máy chủ đưa: lập mới thì tính cả ba phiếu, sửa phiếu 2 thì chỉ phiếu 1.
    def hang(**q):
        return client.get(f"{GOC}/hang-cua-don", headers=h, params={"order_ids": [o], **q}).json()[0]

    assert (hang()["tien_dat"], hang()["so_dat"], hang()["so_truoc"]) == (10_001, 10, 10)
    assert hang(phieu_id=ds[1]["id"])["so_truoc"] == 3
