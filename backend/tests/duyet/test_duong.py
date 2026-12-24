"""Đường đi của chứng từ: xem trước khi gửi, các vòng đã đi, phần đã sửa khi gửi lại."""
from app.db import SessionLocal
from app.models.user import User
from app.services.duyet import may

from test_api import _goi, _luu, w  # noqa: F401  (w là fixture)
from test_may import LOAI


def _so_do(w):
    def buoc(ma, ten, u, sau):
        return {"id": ma, "kind": "step", "title": ten, "next": sau, "who": [{"kind": "user", "userIds": [str(u)]}]}

    return {"schema": 2, "nodes": [
        {"id": "start", "kind": "start", "next": "s0"},
        buoc("s0", "Trưởng phòng", w.a, "c"),
        {"id": "c", "kind": "condition", "join": "cj",
         "rule": {"kind": "ranges", "field": "tong", "bounds": [100], "empty": "thap"},
         "branches": [{"key": "thap", "label": "Dưới 100", "active": True, "next": "cj"},
                      {"key": "cao", "label": "Từ 100", "active": True, "next": "s1"}]},
        buoc("s1", "Giám đốc", w.b, "cj"),
        {"id": "cj", "kind": "join", "of": "c", "next": "end"},
        {"id": "end", "kind": "end"},
    ]}


def _phieu(w, tong, hang=()):
    w.loai.them(1, lap=w.lap, tong=tong, phong=w.phong)
    w.loai.hang = {1: list(hang)}


def _gui(w, loi_nhan=None):
    with SessionLocal() as db:
        may.gui_duyet(db, LOAI, 1, actor=db.get(User, w.lap), loi_nhan=loi_nhan)
        db.commit()


def _tu_choi(w, **them):
    viec = _goi(w, "GET", "/tasks?view=pending", w.h_a)["items"][0]["taskId"]
    _goi(w, "POST", f"/tasks/{viec}/reject", w.h_a, json={"reason": "Sửa lại", **them})


def _xem(w, h=None, ma=200, **than):
    return _goi(w, "POST", "/route/preview", h or w.h_lap, ma, json={"type": LOAI, **than})


def _duong(w, h=None, ma=200):
    return _goi(w, "GET", f"/documents/{LOAI}/1/road", h or w.h_lap, ma)


def _cau_hoi(graph):
    return next(n for n in graph["nodes"] if n["kind"] == "condition")


def test_xem_truoc_nhanh_di_va_nhanh_khong_di(w):
    _luu(w, _so_do(w))
    cao = _xem(w, values={"tong": 500})["approval"]
    assert [(s["node"], s["status"]) for s in cao["steps"]] == [("s0", "waiting"), ("s1", "waiting")]
    assert cao["route"]["choices"] == {"c": "cao"} and cao["target"] == "review"
    assert [b["label"] for b in _cau_hoi(cao["graph"])["branches"]] == ["Dưới 100", "Từ 100"]
    assert cao["steps"][0]["groups"][0]["members"] == [
        {"id": str(w.a), "name": "api_a", "unit": {"id": str(w.phong), "title": "Phòng duyệt API", "head": False},
         "delegate": None}]
    thap = _xem(w, values={"tong": 5})
    assert [s["node"] for s in thap["approval"]["steps"]] == ["s0"] and thap["blocked"] is False
    assert thap["approval"]["route"]["choices"] == {"c": "thap"} and thap["fields"] == ["tong"]
    assert thap["submitter"]["id"] == str(w.lap) and thap["downstream"] == []
    # Đúng hàm của lúc gửi: gửi thật đi đúng các bước đã xem.
    _phieu(w, 500)
    _gui(w)
    assert [b["node"] for b in _duong(w)["rounds"][0]["levels"]] == ["s0", "s1"]


def test_xem_truoc_thieu_nguoi_duyet_thi_liet_ke(w):
    _luu(w, _so_do(w))
    with SessionLocal() as db:
        db.get(User, w.b).is_active = False
        db.commit()
    xem = _xem(w, values={"tong": 500})
    assert xem["blocked"] is True and [p["code"] for p in xem["problems"]] == ["APPROVERS_NOT_FOUND"]
    assert [(s["node"], s["status"]) for s in xem["approval"]["steps"]] == [("s0", "waiting"), ("s1", "error")]
    assert "Giám đốc" in xem["approval"]["steps"][1]["error"]["message"]


def test_nguoi_ngoai_nhan_404(w):
    _luu(w, _so_do(w))
    _phieu(w, 500)
    _gui(w)
    _xem(w, w.h_la, 404, values={"tong": 5})
    _xem(w, w.h_xem, 404, id="1")
    _xem(w, w.h_la, 404, id="1")
    _duong(w, w.h_la, 404)
    assert _xem(w, id="1")["approval"]


def test_ba_lan_gui_ke_loi_nhan_va_phan_da_sua(w):
    _luu(w, _so_do(w))
    _phieu(w, 500, [{"id": "1", "ten": "Giấy", "don_vi": "tờ", "so_luong": 10, "don_gia": 5}])
    _gui(w)
    _tu_choi(w, lineIds=["1"])
    [v1] = _duong(w)["rounds"]
    assert v1["returned"]["lineIds"] == ["1"] and v1["returned"]["reason"] == "Sửa lại"
    assert v1["returned"]["by"] == {"id": str(w.a), "name": "api_a"} and v1["changes"] is None
    assert v1["message"] is None

    _phieu(w, 600, [{"id": "11", "ten": "Giấy", "don_vi": "tờ", "so_luong": 12, "don_gia": 6},
                    {"id": "12", "ten": "Mực", "don_vi": "kg", "so_luong": 1, "don_gia": 9}])
    _gui(w, "Đã tăng số lượng")
    v2 = _duong(w)["rounds"][0]
    assert (v2["round"], v2["message"]) == (2, "Đã tăng số lượng")
    assert v2["changes"]["fields"] == [{"field": "tong", "from": 500, "to": 600}]
    assert v2["changes"]["matched"] == {"1": "11"}
    sua, them = v2["changes"]["lines"]
    assert (sua["kind"], sua["lineId"], sua["previousLineId"], sua["position"]) == ("changed", "11", "1", 1)
    assert {f["field"] for f in sua["fields"]} == {"so_luong", "don_gia"}
    assert (them["kind"], them["lineId"]) == ("added", "12")
    _tu_choi(w)

    _phieu(w, 600, [{"id": "11", "ten": "Giấy", "don_vi": "tờ", "so_luong": 12, "don_gia": 6}])
    _gui(w)
    ba = _duong(w)["rounds"]
    assert [r["round"] for r in ba] == [3, 2, 1]
    assert ba[0]["changes"]["fields"] == []
    assert [(x["kind"], x["lineId"], x["position"]) for x in ba[0]["changes"]["lines"]] == [("removed", "12", 2)]
    assert ba[1]["returned"]["reason"] == "Sửa lại" and ba[0]["returned"] is None
    duong = _duong(w)
    assert (duong["work"], duong["pending"], duong["next"]) == ([], [], [])
    assert ba[0]["levels"][0]["tasks"][0]["assignee"]["id"] == str(w.a) and ba[0]["active"] == [0]


def test_truong_tien_bi_giau_o_ca_moc_va_ten_nhanh(w):
    _luu(w, _so_do(w))
    _phieu(w, 500, [{"id": "1", "ten": "Giấy", "don_vi": "tờ", "so_luong": 10, "don_gia": 5}])
    _gui(w)
    _tu_choi(w)
    _phieu(w, 600, [{"id": "1", "ten": "Giấy", "don_vi": "tờ", "so_luong": 11, "don_gia": 7}])
    _gui(w)
    w.loai.an = {"tong"}
    vong = _duong(w)["rounds"][0]
    xem = _xem(w, values={"tong": 1})  # người không xem được tiền thì số gõ vào cũng không tính
    luot = _goi(w, "GET", "/runs", w.h_qt)["items"][0]["id"]
    for graph, route in ((vong["graph"], vong["route"]), (xem["approval"]["graph"], xem["approval"]["route"]),
                         (_goi(w, "GET", f"/runs/{luot}", w.h_qt)["graph"], None)):
        cau = _cau_hoi(graph)
        assert cau["rule"]["bounds"] == [] and all("label" not in b for b in cau["branches"])
        assert route is None or "tong" not in route["values"]
    assert vong["changes"]["fields"] == []
    assert [f["field"] for f in vong["changes"]["lines"][0]["fields"]] == ["so_luong"]
