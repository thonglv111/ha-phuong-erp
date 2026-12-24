"""Giấu số của trường bị che trong sơ đồ và đường đã đi, trước khi gửi ra cho người xem chứng từ."""
from __future__ import annotations

from collections.abc import Mapping


def che_so_do(do_: Mapping | None, an: set[str], ten_phong: dict[int, str]) -> dict | None:
    """Sơ đồ gửi ra cho người xem chứng từ: giấu số của trường bị che, kèm tên các phòng mà điều kiện so với."""
    if do_ is None:
        return None
    ten: dict[str, str] = {}
    nodes = []
    for n in do_["nodes"]:
        if n["kind"] == "condition":
            rule, nhanh = n["rule"], n["branches"]
            kin = (rule.get("field") in an if rule["kind"] == "ranges"
                   else any(dk["field"] in an for b in nhanh for dk in b.get("when", [])))
            if kin:
                nhanh = [{k: v for k, v in b.items() if k != "label"} for b in nhanh]
                for b in nhanh:
                    if "when" in b:
                        b["when"] = [{"field": dk["field"], "op": dk["op"]} if dk["field"] in an else dk
                                     for dk in b["when"]]
                if rule["kind"] == "ranges":
                    rule = {**rule, "bounds": []}
                n = {**n, "rule": rule, "branches": nhanh}
            for b in n["branches"]:
                for dk in b.get("when", []):
                    v = dk.get("value")
                    for x in v if isinstance(v, list) else [v]:
                        if isinstance(x, str) and x.isdigit() and int(x) in ten_phong:
                            ten[x] = ten_phong[int(x)]
        nodes.append(n)
    return {**do_, "nodes": nodes, "names": ten}


def che_duong(duong: Mapping | None, an: set[str]) -> dict | None:
    if not duong:
        return None
    return {**duong, "values": {k: v for k, v in duong.get("values", {}).items() if k not in an}}
