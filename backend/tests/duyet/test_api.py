"""API `/api/duyet`: hình dạng trả về, quyền, việc của người khác, tiền bị giấu."""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from sqlalchemy import event, select

from app.db import SessionLocal, engine
from app.models.audit import AuditLog
from app.models.role import SCOPE_ALL
from app.models.user import User
from app.services.duyet import dang_ky, may
from app.services.duyet.dang_ky import TruongDuyet
from tests.thong_bao_helpers import dang_nhap, phong_id, tao_nguoi

from test_may import LOAI, LoaiThu

PHONG = "Phòng duyệt API"


class LoaiApi(LoaiThu):
    truong = (
        TruongDuyet("tong", "Tổng tiền", "decimal", tien=True),
        TruongDuyet("phong", "Phòng", "string", ref="unit"),
        TruongDuyet("phu_trach", "Người phụ trách", "string", ref="user"),
        TruongDuyet("khach", "Khách hàng", "string", danh_muc=lambda db, tim, ids: [
            (i, t) for i, t in ((1, "Công ty An"), (2, "Công ty Bình"))
            if (str(i) in ids if ids else tim.lower() in t.lower())]),
    )
    an: set = frozenset()

    def truong_an(self, db, user):
        return set(self.an)

    def xem_duoc(self, db, user, obj):
        return False

    def mau_thu(self, db, limit):
        return [{"id": "1", "number": "CT1", "createdAt": None, "createdByName": "A", "values": {"tong": 10, "phong": None}}]

    def trang_thai(self):
        return {"states": [{"key": "cho", "label": "Chờ duyệt", "tone": "warning"}], "moves": []}


@pytest.fixture
def w(client):
    loai = dang_ky.dang_ky(LoaiApi())
    x = SimpleNamespace(loai=loai, c=client)
    cau_hinh = {"quy_trinh_duyet": dict(can_read=True, can_update=True, scope=SCOPE_ALL)}
    for ten, quyen in [("qt", cau_hinh), ("xem", {"quy_trinh_duyet": dict(can_read=True, scope=SCOPE_ALL)}),
                       ("lap", {}), ("a", {}), ("b", {}), ("la", {})]:
        setattr(x, ten, tao_nguoi(f"api_{ten}", quyen, phong=PHONG))
        setattr(x, f"h_{ten}", dang_nhap(client, f"api_{ten}"))
    x.phong = phong_id(PHONG)
    yield x
    dang_ky.bo_dang_ky(LOAI)


def _so_do(*nguoi_, **kw):
    nodes = [{"id": "start", "kind": "start", "next": "s0"}]
    for i, u in enumerate(nguoi_):
        nodes.append({"id": f"s{i}", "kind": "step", "title": f"Bước {i + 1}",
                      "next": f"s{i + 1}" if i + 1 < len(nguoi_) else "end",
                      "who": [{"kind": "user", "userIds": [str(u)]}], **kw})
    return {"schema": 2, "nodes": [*nodes, {"id": "end", "kind": "end"}]}


def _goi(w, method, path, h, ma=200, **kw):
    r = w.c.request(method, f"/api/duyet{path}", headers=h, **kw)
    assert r.status_code == ma, f"{method} {path}: {r.status_code} {r.text}"
    return r.json() if r.content else None


def _luu(w, so_do, version=0, **kw):
    return _goi(w, "PUT", f"/types/{LOAI}/flow", w.h_qt, json={"definition": so_do, "expectedVersion": version, **kw})


def _gui(w, id_=1, tong=10):
    w.loai.them(id_, lap=w.lap, tong=tong, phong=w.phong)
    db = SessionLocal()
    try:
        may.gui_duyet(db, LOAI, id_, actor=db.get(User, w.lap))
        db.commit()
    finally:
        db.close()


def _viec(w, h) -> str:
    return _goi(w, "GET", "/tasks?view=pending", h)["items"][0]["taskId"]


# --- Cấu hình ----------------------------------------------------------------------------------------------

def test_quyen_cau_hinh(w):
    for path in ["/types", "/runs", "/runs/counts", "/unitOptions", f"/suggestions?type={LOAI}",
                 f"/types/{LOAI}/flow", f"/types/{LOAI}/fields"]:
        _goi(w, "GET", path, w.h_la, 403)
        _goi(w, "GET", path, w.h_xem)
    _goi(w, "PUT", f"/types/{LOAI}/flow", w.h_xem, 403, json={"expectedVersion": 0})
    for method, path in [("GET", "/admin/delegations"), ("GET", "/admin/lockedApprovers"),
                         ("GET", f"/admin/replaceApprover/preview?fromUserId={w.a}")]:
        _goi(w, method, path, w.h_xem, 403)


def test_luu_luong_phien_ban_va_nhat_ky(w):
    dong = next(d for d in _goi(w, "GET", "/types", w.h_qt) if d["type"] == LOAI)
    assert (dong["title"], dong["flow"]) == ("Chứng từ thử", None)
    trong = _goi(w, "GET", f"/types/{LOAI}/flow", w.h_qt)
    assert (trong["flowId"], trong["version"], trong["active"]) == (None, 0, False)
    assert [n["kind"] for n in trong["graph"]["nodes"]] == ["start", "end"]

    assert _luu(w, _so_do(w.a))["version"] == 1
    loi = _goi(w, "PUT", f"/types/{LOAI}/flow", w.h_qt, 409, json={"definition": _so_do(w.b), "expectedVersion": 0})
    assert loi["detail"]["code"] == "FLOW_CONFLICT"
    hong = _so_do(w.a)
    hong["nodes"][1]["who"] = []
    loi = _goi(w, "PUT", f"/types/{LOAI}/flow", w.h_qt, 400, json={"definition": hong, "expectedVersion": 1})
    assert loi["detail"]["code"] == "FLOW_INVALID" and loi["detail"]["issues"]
    _goi(w, "PUT", f"/types/{LOAI}/flow", w.h_qt, json={"active": False, "expectedVersion": 1})
    luong = _goi(w, "GET", f"/types/{LOAI}/flow", w.h_qt)
    assert (luong["version"], luong["active"], luong["refs"]["users"]) == (1, False, {str(w.a): "api_a"})
    assert luong["issues"] == [] and luong["flowId"]
    assert _luu(w, _so_do(w.a, w.b), 1, active=True)["version"] == 2

    dong = next(d for d in _goi(w, "GET", "/types", w.h_qt) if d["type"] == LOAI)["flow"]
    assert (dong["active"], dong["version"], dong["steps"]) == (True, 2, 2)
    assert dong["summary"] == {"kind": "chain", "titles": ["Bước 1", "Bước 2"], "field": None,
                               "fieldTitle": None, "branches": 0}
    assert dong["issues"] == {"errors": 0, "warnings": 0} and dong["savedAt"]
    ds = _goi(w, "GET", f"/types/{LOAI}/flowVersions", w.h_qt)
    assert [(v["version"], v["steps"], v["savedByName"]) for v in ds] == [(2, 2, "api_qt"), (1, 1, "api_qt")]
    ban = _goi(w, "GET", f"/types/{LOAI}/flowVersions/1", w.h_qt)
    assert ban["usedTo"] == ds[0]["savedAt"] and len(ban["graph"]["nodes"]) == 3
    _goi(w, "GET", f"/types/{LOAI}/flowVersions/9", w.h_qt, 404)
    nk = _goi(w, "GET", f"/types/{LOAI}/log?limit=30", w.h_qt)
    assert [(d["kind"], d.get("version"), d.get("active")) for d in nk["data"]] == [
        ("flowVersion", 2, None), ("flowActive", None, True), ("flowActive", None, False), ("flowVersion", 1, None)]
    assert nk["data"][0]["current"] and nk["data"][-1]["first"] and nk["meta"]["nextCursor"] is None
    mot = _goi(w, "GET", f"/types/{LOAI}/log?limit=3", w.h_qt)
    hai = _goi(w, "GET", f"/types/{LOAI}/log?limit=3&cursor={mot['meta']['nextCursor']}", w.h_qt)
    assert [d["id"] for d in mot["data"] + hai["data"]] == [d["id"] for d in nk["data"]]
    with SessionLocal() as db:
        assert {"duyet_luong_sua", "duyet_luong_bat"} <= set(db.scalars(select(AuditLog.action)))


def test_truong_danh_muc_vai_phong_nguoi(w):
    truong = {t["name"]: t for t in _goi(w, "GET", f"/types/{LOAI}/fields", w.h_qt)}
    assert truong["tong"] == {"name": "tong", "title": "Tổng tiền", "kind": "decimal", "money": True}
    assert truong["phong"] == {"name": "phong", "title": "Phòng", "kind": "string", "ref": "unit"}
    assert truong["khach"] == {"name": "khach", "title": "Khách hàng", "kind": "danh_muc", "ref": "danh_muc"}
    assert _goi(w, "GET", f"/types/{LOAI}/options/khach?search=bình", w.h_qt) == [{"id": "2", "name": "Công ty Bình"}]
    assert _goi(w, "GET", f"/types/{LOAI}/options/khach?ids=1", w.h_qt) == [{"id": "1", "name": "Công ty An"}]
    _goi(w, "GET", f"/types/{LOAI}/options/tong", w.h_qt, 404)

    with SessionLocal() as db:
        vai_a = str(db.get(User, w.a).role_id)
    vai = _goi(w, "GET", f"/types/{LOAI}/roleHolders", w.h_qt)
    assert vai[vai_a] == {"name": "Vai api_a", "unit": PHONG, "total": 1, "emptyUnits": [],
                          "people": [{"id": str(w.a), "name": "api_a"}]}
    assert _goi(w, "GET", "/userOptions?search=api_b", w.h_la) == [{"id": str(w.b), "name": "api_b", "unit": PHONG}]
    phong = next(p for p in _goi(w, "GET", "/unitOptions", w.h_xem) if p["name"] == PHONG)
    assert phong == {"id": str(w.phong), "name": PHONG, "depth": 0, "headName": None}
    assert _goi(w, "GET", f"/types/{LOAI}/states", w.h_qt)["states"][0]["key"] == "cho"
    assert [s["id"] for s in _goi(w, "GET", f"/suggestions?type={LOAI}", w.h_qt)] == ["one", "two", "ranges"]
    mau = _goi(w, "GET", f"/types/{LOAI}/sampleDocuments?limit=5", w.h_qt)
    assert mau[0]["values"] == {"tong": 10, "phong": None}
    w.loai.an = {"tong"}
    assert _goi(w, "GET", f"/types/{LOAI}/sampleDocuments", w.h_qt)[0]["values"] == {"phong": None}
    _goi(w, "GET", "/types/khong_co/flow", w.h_qt, 404)


def test_thu_voi_mot_phieu(w):
    kq = _goi(w, "POST", f"/types/{LOAI}/resolve", w.h_qt,
              json={"definition": _so_do(w.a, w.b, returnTo="previous"), "values": {"tong": 5}, "rejectAt": "s1"})
    assert kq["submitter"] == {"id": str(w.qt), "name": "api_qt"} and kq["refused"] is None
    assert [(s["node"], s["status"], [m["id"] for m in s["members"]]) for s in kq["steps"]] == [
        ("s0", "waiting", [str(w.a)]), ("s1", "waiting", [str(w.b)])]
    assert kq["rejected"] == {"target": "s0", "resubmit": "restart", "reset": ["s0", "s1"]}


# --- Việc, lượt chạy ---------------------------------------------------------------------------------------

def test_hop_thu_mo_viec_va_duyet(w):
    _luu(w, _so_do(w.a, w.b))
    _gui(w, 1, tong=500)
    assert _goi(w, "GET", "/tasks/count", w.h_a) == {"pending": 1, "overdue": 0}
    [v] = _goi(w, "GET", "/tasks?view=pending", w.h_a)["items"]
    assert (v["type"], v["typeTitle"], v["recordId"], v["number"], v["round"]) == (LOAI, "Chứng từ thử", "1", "CT1", 1)
    assert v["amount"] == 500 and v["submitter"] == {"id": str(w.lap), "name": "api_lap"}
    assert v["level"] == {"index": 0, "title": "Bước 1", "returnTo": "submitter"}
    assert [b["status"] for b in v["steps"]] == ["done", "current", "later"]
    assert _goi(w, "GET", "/tasks?view=pending&q=ct1", w.h_a)["items"]
    assert not _goi(w, "GET", "/tasks?view=pending&q=zzz", w.h_a)["items"]

    ct = _goi(w, "GET", f"/tasks/{v['taskId']}", w.h_a)
    assert ct["actions"]["approve"] and ct["summary"]["number"] == "CT1" and ct["inputs"] == []
    _goi(w, "GET", f"/tasks/{v['taskId']}", w.h_la, 404)
    _goi(w, "POST", f"/tasks/{v['taskId']}/approve", w.h_la, 404, json={})
    loi = _goi(w, "POST", f"/tasks/{v['taskId']}/reject", w.h_a, 400, json={})
    assert loi["detail"]["code"] == "REASON_REQUIRED"
    assert _goi(w, "POST", f"/tasks/{v['taskId']}/approve", w.h_a, json={"comment": "ok"}) == {"status": "running"}
    assert _goi(w, "GET", "/tasks?view=handled", w.h_a)["items"][0]["status"] == "approved"
    gui_ = _goi(w, "GET", "/tasks?view=submitted", w.h_lap)["items"][0]
    assert gui_["status"] == "running" and gui_["active"] == [{"index": 1, "title": "Bước 2"}]
    assert gui_["amount"] == 500
    w.loai.an = {"tong"}
    assert _goi(w, "GET", "/tasks?view=submitted", w.h_lap)["items"][0]["amount"] is None


@pytest.mark.parametrize("hanh_dong, than", [
    ("consult", {"userIds": ["B"]}), ("addAfter", {"userIds": ["B"]}), ("addWith", {"userIds": ["B"]}),
    ("transfer", {"userIds": ["B"], "reason": "bận"})])
def test_them_nguoi_va_chuyen(w, hanh_dong, than):
    _luu(w, _so_do(w.a, allowAdd=True, allowTransfer=True))
    _gui(w)
    than = {**than, "userIds": [str(w.b)]}
    _goi(w, "POST", f"/tasks/{_viec(w, w.h_a)}/{hanh_dong}", w.h_a, json=than)
    if hanh_dong == "consult":
        _goi(w, "POST", f"/tasks/{_viec(w, w.h_b)}/answer", w.h_b, json={"agree": True})
        assert _viec(w, w.h_a)


def test_duyet_nhieu_bao_tung_cai(w):
    _luu(w, _so_do(w.a))
    _gui(w, 1)
    _gui(w, 2)
    ids = [v["taskId"] for v in _goi(w, "GET", "/tasks?view=pending", w.h_a)["items"]]
    kq = _goi(w, "POST", "/tasks/bulk", w.h_a, json={"taskIds": [*ids, "999999"], "decision": "approve"})
    assert sorted(kq["done"]) == sorted(ids) and [f["taskId"] for f in kq["failed"]] == ["999999"]


def test_so_cau_sql_hop_thu_khong_tang_theo_so_dong(w):
    _luu(w, _so_do(w.a))

    def dem() -> int:
        n = [0]

        def _ghi(*_a):
            n[0] += 1

        event.listen(engine, "before_cursor_execute", _ghi)
        try:
            _goi(w, "GET", "/tasks?view=pending&limit=50", w.h_a)
        finally:
            event.remove(engine, "before_cursor_execute", _ghi)
        return n[0]

    _gui(w, 1)
    it = dem()
    for i in range(2, 9):
        _gui(w, i)
    assert dem() == it


def test_trang_cuoi_va_con_tro(w):
    _luu(w, _so_do(w.a))
    for i in (1, 2, 3):
        _gui(w, i)
    mot = _goi(w, "GET", "/tasks?view=pending&limit=2", w.h_a)
    hai = _goi(w, "GET", f"/tasks?view=pending&limit=2&cursor={mot['nextCursor']}", w.h_a)
    assert [v["number"] for v in mot["items"] + hai["items"]] == ["CT3", "CT2", "CT1"]
    assert hai["nextCursor"] is None


def test_tien_trinh_va_rut_lai(w):
    _luu(w, _so_do(w.a, w.b))
    _gui(w)
    [vong] = _goi(w, "GET", f"/documents/{LOAI}/1/progress", w.h_lap)
    assert (vong["round"], vong["status"], vong["flowVersion"], vong["currentLevel"]) == (1, "running", 1, 0)
    buoc = vong["levels"][0]
    assert buoc["groups"][0]["members"] == [{"id": str(w.a), "name": "api_a"}]
    assert buoc["tasks"][0]["status"] == "pending" and buoc["node"] == "s0"
    _goi(w, "GET", f"/documents/{LOAI}/1/progress", w.h_la, 404)
    tom = _goi(w, "GET", f"/documents/{LOAI}/1/summary", w.h_a)
    assert tom == {"hasRuns": True, "taskId": _viec(w, w.h_a), "canWithdraw": False}
    assert _goi(w, "GET", f"/documents/{LOAI}/1/summary", w.h_lap)["canWithdraw"]
    _goi(w, "POST", f"/documents/{LOAI}/1/withdraw", w.h_la, 404)
    _goi(w, "POST", f"/documents/{LOAI}/1/withdraw", w.h_lap)
    assert _goi(w, "GET", "/tasks/count", w.h_a)["pending"] == 0


def test_luot_chay(w):
    _luu(w, _so_do(w.a))
    _gui(w, 1, tong=700)
    with SessionLocal() as db:
        db.get(User, w.a).is_active = False
        db.commit()
    [r] = _goi(w, "GET", "/runs?view=stuck", w.h_qt)["items"]
    assert r["stuck"]["code"] == "locked" and r["number"] == "CT1" and r["typeTitle"] == "Chứng từ thử"
    assert r["active"][0]["people"] == [{"id": str(w.a), "name": "api_a", "delegatedFrom": None}]
    assert _goi(w, "GET", "/runs?view=waiting&q=ct1", w.h_qt)["items"]
    assert not _goi(w, "GET", "/runs?view=done", w.h_qt)["items"]
    dem = _goi(w, "GET", "/runs/counts", w.h_qt)
    assert (dem["waiting"], dem["stuck"]) == (1, 1)
    ct = _goi(w, "GET", f"/runs/{r['id']}", w.h_qt)
    assert ct["amount"] == {"field": "tong", "title": "Tổng tiền", "value": 700}
    assert ct["levels"][0]["people"][0]["id"] == str(w.a) and ct["flow"]["version"] == 1 and ct["graph"]
    w.loai.an = {"tong"}
    ct = _goi(w, "GET", f"/runs/{r['id']}", w.h_qt)
    assert ct["amount"] is None and "tong" not in ct["route"]["values"]
    assert _goi(w, "GET", "/admin/lockedApprovers", w.h_qt) == [{"userId": str(w.a), "name": "api_a"}]


def test_uy_quyen(w):
    _luu(w, _so_do(w.a))
    _gui(w)
    nay = datetime.now(timezone.utc)
    than = {"fromUserId": str(w.b), "toUserId": str(w.b), "startsAt": nay.isoformat(),
            "endsAt": (nay + timedelta(days=2)).isoformat(), "types": None, "moveExisting": True}
    # Tự ủy quyền: người gửi luôn là mình, dù thân gọi ghi tên người khác.
    _goi(w, "POST", "/delegations", w.h_a, json=than)
    [d] = _goi(w, "GET", "/delegations", w.h_a)
    assert (d["fromName"], d["toName"], d["state"]) == ("api_a", "api_b", "active")
    assert _viec(w, w.h_b)  # việc đang chờ đã sang người nhận
    loi = _goi(w, "POST", "/delegations", w.h_a, 400, json=than)
    assert loi["detail"]["code"] == "DELEGATION_OVERLAP"
    _goi(w, "POST", f"/delegations/{d['id']}/cancel", w.h_la, 404)
    _goi(w, "POST", f"/delegations/{d['id']}/cancel", w.h_a)
    assert _goi(w, "GET", "/admin/delegations", w.h_qt) == []
    assert _goi(w, "GET", "/admin/delegations?all=true", w.h_qt)[0]["state"] == "cancelled"
    _goi(w, "POST", "/admin/delegations", w.h_qt, json={**than, "fromUserId": str(w.la), "moveExisting": False})


def test_thay_nguoi_duyet(w):
    _luu(w, _so_do(w.a))
    _gui(w)
    xem = _goi(w, "GET", f"/admin/replaceApprover/preview?fromUserId={w.a}", w.h_qt)
    assert xem == {"steps": [{"type": LOAI, "node": "s0", "title": "Bước 1"}], "tasks": 1, "taskTypes": [LOAI]}
    kq = _goi(w, "POST", "/admin/replaceApprover", w.h_qt,
              json={"fromUserId": str(w.a), "toUserId": str(w.b), "moveOpen": True})
    assert kq == {"flows": 1, "steps": 1, "moved": 1, "kept": 0}
    assert _viec(w, w.h_b)
    assert _goi(w, "GET", f"/types/{LOAI}/flow", w.h_qt)["version"] == 2
