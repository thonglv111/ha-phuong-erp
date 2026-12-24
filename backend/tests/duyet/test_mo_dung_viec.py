"""Chuông mở đúng việc trong Hộp thư: nhắc hạn không làm một việc hiện hai lần, việc đã quyết vẫn mở được."""
from test_hop_thu import _dem, _gui, _gui_len, _luong, _tin, _xem, w  # noqa: F401


def _chuong(w, h) -> dict:
    r = w.c.get("/api/module-notifications/chuong", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def test_nhac_han_gop_vao_mot_dong_va_dan_toi_dung_viec(w):
    _luong(w, w.a)
    _gui(w, 1)
    [v] = _xem(w, w.h_a)["items"]
    _tin(w.a, loai="duyet_nhac_han", ma="Chứng từ thử CT1")
    [dong] = _chuong(w, w.h_a)["dong"]
    assert dong["dich"]["params"] == {"viec": v["taskId"]}
    assert dong["chua_xem"] and len(dong["ma_tin"]) == 2

    _gui_len(w, w.h_a, "/da-doc", {"ids": dong["ma_tin"]})
    assert [d["chua_xem"] for d in _chuong(w, w.h_a)["dong"]] == [False]
    assert _xem(w, w.h_a)["items"][0]["unread"] is False
    # Đọc rồi việc vẫn chờ, số vẫn là 1 ở cả hai nơi.
    assert _chuong(w, w.h_a)["chua_xem"] == _dem(w, w.h_a)["total"] == 1


def test_mo_thang_mot_viec_ke_ca_da_quyet_va_chi_cua_minh(w):
    _luong(w, w.a)
    _gui(w, 1)
    [v] = _xem(w, w.h_a)["items"]
    duong = f"/api/hop-thu/dong?viec={v['taskId']}"
    assert w.c.get(duong, headers=w.h_a).json()["status"] == "pending"
    assert w.c.get(duong, headers=w.h_b).status_code == 404
    assert w.c.post(f"/api/duyet/tasks/{v['taskId']}/approve", headers=w.h_a, json={}).status_code == 200
    r = w.c.get(duong, headers=w.h_a)
    assert r.status_code == 200, r.text
    assert (r.json()["status"], r.json()["key"]) == ("approved", v["key"])


def test_tin_ket_qua_mo_dung_tin(w):
    ma = _tin(w.a, loai="duyet_ket_qua_duyet", ma="Chứng từ thử CT9")
    [dong] = _chuong(w, w.h_a)["dong"]
    assert dong["dich"]["params"] == {"tin": f"moi:{ma}"}
    r = w.c.get(f"/api/hop-thu/dong?tin=moi:{ma}", headers=w.h_a)
    assert r.status_code == 200, r.text
    assert (r.json()["kind"], r.json()["noticeIds"]) == ("notice", [f"moi:{ma}"])
    assert w.c.get(f"/api/hop-thu/dong?tin=moi:{ma}", headers=w.h_b).status_code == 404
