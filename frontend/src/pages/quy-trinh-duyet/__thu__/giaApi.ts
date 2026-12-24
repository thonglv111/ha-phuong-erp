// Máy chủ GIẢ trong trình duyệt cho `/api/duyet` (chỉ bản dev, `VITE_DUYET_THU=1`).
import { ApiError } from "../../../api/client";
import type { FlowRow, LogLine, RunDetail, RunRow, TrialStep, TypeFlow } from "../../../api/duyet";
import {
  canSave, checkFlow, diffFlows, indexNodes, routeOf, stepCount,
  type FieldInfo, type FlowGraph, type FlowIssue, type StepNode,
} from "../../../lib/so-do-duyet/index.ts";
import { DANH_MUC, LOAI, NGUOI, PHONG, TRANG_THAI, UY_QUYEN, VAI, truongCua, type LoaiGia } from "./duLieu";

interface Ban { version: number; graph: FlowGraph; active: boolean; luc: string; nguoi: string }
const KHO = new Map<string, Ban[]>();
const uyQuyen = [...UY_QUYEN];

for (const l of LOAI) {
  if (!l.flowId) continue;
  const bans: Ban[] = [{ version: 1, graph: l.graph, active: l.active, luc: "2026-12-24T08:00:00+07:00", nguoi: "Trần Quốc Hưng" }];
  if (l.type === "don_mua_hang") {
    // Bản 1 chưa có nhánh giám đốc, để tab Nhật ký có cái mà so.
    const cu: FlowGraph = {
      schema: 2,
      nodes: [
        { id: "start", kind: "start", next: "s1" },
        { ...(indexNodes(l.graph).get("s1") as StepNode), next: "end" },
        { id: "end", kind: "end" },
      ],
    };
    bans.splice(0, 1,
      { version: 1, graph: cu, active: true, luc: "2026-12-10T09:30:00+07:00", nguoi: "Trần Quốc Hưng" },
      { version: 2, graph: l.graph, active: true, luc: "2026-12-24T08:00:00+07:00", nguoi: "Trần Quốc Hưng" });
  }
  KHO.set(l.type, bans);
}

const loaiCua = (type: string): LoaiGia => {
  const l = LOAI.find((x) => x.type === type);
  if (!l) throw new ApiError("Không tìm thấy loại chứng từ.", 404);
  return l;
};
const banMoi = (type: string): Ban | null => KHO.get(type)?.at(-1) ?? null;
const thongTin = (type: string): FieldInfo =>
  Object.fromEntries(truongCua(type).map((f) => [f.name, { kind: f.kind, ...(f.ref === "user" || f.ref === "unit" ? { ref: f.ref } : {}) }]));
const holders = () => Object.fromEntries(Object.entries(VAI).map(([k, v]) => [k, { total: v.people.length }]));
const loiCua = (type: string, graph: FlowGraph): FlowIssue[] =>
  checkFlow(graph, { fields: thongTin(type), facts: { roleHolders: holders() } });

function dong(l: LoaiGia): FlowRow {
  const ban = banMoi(l.type);
  if (!ban) return { type: l.type, title: l.title, subsystem: l.subsystem, flow: null };
  const byId = indexNodes(ban.graph);
  const dau = byId.get((byId.get("start") as { next: string }).next);
  const titles: string[] = [];
  let kind: "none" | "chain" | "branched" = "none";
  let field: string | null = null;
  let branches = 0;
  if (dau?.kind === "condition") {
    kind = "branched";
    branches = dau.branches.length;
    field = dau.rule.kind === "ranges" ? dau.rule.field : null;
  } else {
    let n: ReturnType<typeof byId.get> = dau;
    while (n?.kind === "step") { titles.push(n.title); n = byId.get(n.next); kind = "chain"; }
  }
  const issues = loiCua(l.type, ban.graph);
  return {
    type: l.type, title: l.title, subsystem: l.subsystem,
    flow: {
      active: ban.active, version: ban.version, steps: stepCount(ban.graph),
      summary: { kind, titles, field, fieldTitle: truongCua(l.type).find((f) => f.name === field)?.title ?? null, branches },
      issues: { errors: issues.filter((i) => i.level === "error").length, warnings: issues.filter((i) => i.level === "warning").length },
      savedAt: ban.luc,
    },
  };
}

const refs = () => ({
  users: Object.fromEntries(Object.entries(NGUOI).map(([k, v]) => [k, v.name])),
  units: Object.fromEntries(PHONG.map((p) => [p.id, p.name])),
});

function nguoiCua(step: StepNode, lap: string): string[] {
  const ra = new Set<string>();
  for (const s of step.who) {
    let ids: string[] = [];
    if (s.kind === "user") ids = [...s.userIds];
    else if (s.kind === "role") ids = VAI[s.role]?.people ?? [];
    else if (s.kind === "unitHead") ids = Object.keys(NGUOI).filter((k) => PHONG.find((p) => p.id === s.unitId)?.headName === NGUOI[k].name);
    else if (s.kind === "head" || s.kind === "headChain") ids = Object.keys(NGUOI).filter((k) => PHONG.find((p) => p.name === NGUOI[lap].unit)?.headName === NGUOI[k].name);
    for (const id of ids) if (id !== lap || s.allowSelf) ra.add(id);
  }
  return [...ra];
}

const LUOT: RunRow[] = (() => {
  const tao = (id: string, type: string, so: string, lap: string, buoc: string, giu: string[], gio: number, them: Partial<RunRow> = {}): RunRow => ({
    id, type, typeTitle: LOAI.find((l) => l.type === type)?.title, recordId: id, number: so, status: "running",
    submitter: { id: lap, name: NGUOI[lap].name },
    submittedAt: new Date(Date.now() - gio * 3600_000).toISOString(), endedAt: null,
    active: [{ index: 0, title: buoc, people: giu.map((g) => ({ id: g, name: NGUOI[g].name, delegatedFrom: null })) }],
    waitingSince: new Date(Date.now() - gio * 3600_000).toISOString(), overdueSince: null, stuck: null, ...them,
  });
  const ds: RunRow[] = [
    tao("101", "don_mua_hang", "PMH2612-0031", "19", "Trưởng phòng mua hàng duyệt", ["15"], 2),
    tao("102", "don_mua_hang", "PMH2612-0029", "15", "Giám đốc duyệt", ["11"], 5),
    tao("103", "bao_gia", "BG26-0143", "14", "Trưởng phòng kinh doanh duyệt giảm giá", ["13", "14"], 1),
    tao("104", "nghi_phep", "NP-2612-018", "17", "Quản lý duyệt", ["16"], 26),
    tao("105", "tam_ung", "TU-2612-007", "18", "Kế toán trưởng duyệt", ["12"], 49),
    tao("106", "tang_ca", "TC-2612-044", "17", "Tổ trưởng duyệt", [], 30),
  ];
  ds[4].stuck = { code: "overdue", level: 1, title: "Kế toán trưởng duyệt", since: ds[4].waitingSince };
  ds[4].overdueSince = ds[4].waitingSince;
  ds[5].stuck = { code: "nobody", level: 1, title: "Tổ trưởng duyệt", since: ds[5].waitingSince };
  for (const [i, so] of ["PMH2611-0118", "BG26-0101", "NP-2611-002"].entries()) {
    ds.push(tao(String(201 + i), ["don_mua_hang", "bao_gia", "nghi_phep"][i], so, "14", "", [], 300 + i * 40,
      { status: "approved", active: [], endedAt: new Date(Date.now() - (280 + i * 40) * 3600_000).toISOString() }));
  }
  for (let i = 0; i < 24; i++) {
    ds.push(tao(String(300 + i), "don_mua_hang", `PMH2610-${String(80 - i).padStart(4, "0")}`, "14", "", [], 900 + i * 24,
      { status: i % 7 === 3 ? "rejected" : "approved", active: [], endedAt: new Date(Date.now() - (890 + i * 24) * 3600_000).toISOString() }));
  }
  return ds;
})();

function chiTiet(id: string): RunDetail {
  const run = LUOT.find((r) => r.id === id);
  if (!run) throw new ApiError("Không tìm thấy lượt chạy.", 404);
  const ban = banMoi(run.type)!;
  const giaTri = run.type === "don_mua_hang" ? { tong_tien: run.id === "102" ? 312_000_000 : 48_500_000 } : { chiet_khau: 12 };
  const plan = routeOf(ban.graph, giaTri, () => false);
  const cho = run.active[0]?.title;
  const chiSo = Math.max(0, plan.steps.findIndex((s) => s.node.title === cho));
  return {
    run,
    flow: { id: loaiCua(run.type).flowId, title: loaiCua(run.type).title, version: ban.version },
    graph: ban.graph,
    route: { nodes: plan.route.nodes, choices: plan.route.choices, values: plan.route.values },
    levels: plan.steps.map((s, i) => ({
      index: i, node: s.node.id, after: s.after, title: s.node.title,
      status: run.status === "approved" || i < chiSo ? "passed" : i === chiSo ? "active" : "waiting",
      skipReason: null,
      people: nguoiCua(s.node, run.submitter.id).map((p) => ({
        id: p, name: NGUOI[p].name, status: i < chiSo ? "approved" : "pending",
        decidedAt: i < chiSo ? run.submittedAt : null, dueAt: null, createdAt: run.submittedAt, delegatedFrom: null,
      })),
    })),
    amount: run.type === "don_mua_hang" ? { field: "tong_tien", title: "Tổng tiền", value: giaTri.tong_tien! } : null,
  };
}

export async function goiGia<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  await new Promise((r) => setTimeout(r, 120));
  const u = new URL(path, "http://thu");
  const p = u.pathname;
  const method = init?.method ?? "GET";
  const body = init?.body as Record<string, any> | undefined;
  const tra = (x: unknown) => structuredClone(x) as T;
  let m: RegExpExecArray | null;

  if (p === "/types") return tra(LOAI.map(dong));
  if ((m = /^\/types\/([^/]+)\/(.+)$/.exec(p))) {
    const type = m[1];
    const con = m[2];
    const l = loaiCua(type);
    const ban = banMoi(type);
    if (con === "flow" && method === "GET") {
      const graph = ban?.graph ?? l.graph;
      const kq: TypeFlow = {
        flowId: ban ? l.flowId ?? type : null, version: ban?.version ?? 0, active: ban?.active ?? false,
        graph, issues: ban ? loiCua(type, graph) : [], refs: refs(),
      };
      return tra(kq);
    }
    if (con === "flow") {
      if ((ban?.version ?? 0) !== body!.expectedVersion)
        throw new ApiError("Người khác vừa lưu luồng này. Tải lại trang rồi sửa tiếp.", 409, { code: "FLOW_CONFLICT" });
      const graph: FlowGraph = body!.definition ?? ban?.graph ?? l.graph;
      if (body!.definition && !canSave(loiCua(type, graph)))
        throw new ApiError("Luồng còn lỗi nên chưa lưu được.", 400, { code: "FLOW_INVALID" });
      const moi = { version: (ban?.version ?? 0) + 1, graph, active: body!.active ?? ban?.active ?? true, luc: new Date().toISOString(), nguoi: "Admin" };
      KHO.set(type, [...(KHO.get(type) ?? []), moi]);
      return tra({ version: moi.version, flowId: l.flowId ?? type });
    }
    if (con === "fields") return tra(truongCua(type));
    if ((m = /^options\/(\w+)$/.exec(con))) {
      const tim = (u.searchParams.get("search") ?? "").toLowerCase();
      const ids = u.searchParams.get("ids")?.split(",");
      return tra((DANH_MUC[m[1]!] ?? []).filter((x) => (ids ? ids.includes(x.id) : x.name.toLowerCase().includes(tim))).slice(0, 20));
    }
    if (con === "roleHolders")
      return tra(Object.fromEntries(Object.entries(VAI).map(([k, v]) => [k, {
        name: v.name, unit: v.unit, total: v.people.length, emptyUnits: v.emptyUnits,
        people: v.people.map((id) => ({
          id, name: NGUOI[id].name,
          ...(id === "15" ? { delegate: { id: "19", name: NGUOI["19"].name, until: "2027-01-01T23:00:00+07:00" } } : {}),
        })),
      }])));
    if (con === "flowVersions")
      return tra([...(KHO.get(type) ?? [])].reverse().map((b) => ({ version: b.version, savedAt: b.luc, savedByName: b.nguoi, steps: stepCount(b.graph) })));
    if ((m = /^flowVersions\/(\d+)$/.exec(con))) {
      const bans = KHO.get(type) ?? [];
      const i = bans.findIndex((b) => b.version === Number(m![1]));
      const b = bans[i];
      return tra({ version: b.version, graph: b.graph, savedByName: b.nguoi, savedAt: b.luc, usedFrom: b.luc, usedTo: bans[i + 1]?.luc ?? null, refs: refs() });
    }
    if (con === "sampleDocuments") {
      if (type === "don_mua_hang")
        return tra([
          { id: "102", number: "PMH2612-0029", createdAt: "2026-12-23T10:00:00+07:00", createdByName: "Ngô Hồng Phúc", values: { tong_tien: 312000000 } },
          { id: "101", number: "PMH2612-0031", createdAt: "2026-12-24T09:00:00+07:00", createdByName: "Dương Quỳnh Trang", values: { tong_tien: 48500000 } },
        ]);
      return tra([]);
    }
    if (con === "states") return tra(TRANG_THAI);
    if (con === "log") {
      const bans = KHO.get(type) ?? [];
      const data: LogLine[] = bans.map((b, i): LogLine => ({
        id: `v${b.version}`, kind: "flowVersion", at: b.luc, actor: { id: "11", name: b.nguoi }, version: b.version,
        current: i === bans.length - 1, steps: stepCount(b.graph), first: i === 0,
        changes: i ? diffFlows(bans[i - 1].graph, b.graph) : [],
      })).reverse();
      data.push({ id: "a1", kind: "flowActive", at: "2026-12-09T08:00:00+07:00", actor: { id: "11", name: "Trần Quốc Hưng" }, active: true });
      return tra({ data, meta: { nextCursor: null } });
    }
    if (con === "resolve") {
      const graph: FlowGraph = body!.definition;
      const lap = "17";
      const values = { phong: "7", ...(body!.values ?? {}) };
      const plan = routeOf(graph, values, () => false);
      const steps: TrialStep[] = plan.steps.map((s, i) => {
        const ids = nguoiCua(s.node, lap);
        return {
          index: i, node: s.node.id, title: s.node.title, after: s.after,
          status: ids.length ? "waiting" : s.node.whenEmpty === "skip" ? "skipped" : "error",
          members: ids.map((id) => ({ id, name: NGUOI[id].name, ...(id === "15" ? { delegate: { id: "19", name: NGUOI["19"].name } } : {}) })),
        };
      });
      let rejected: unknown = null;
      const at = plan.steps.findIndex((s) => s.node.id === body!.rejectAt);
      if (at >= 0) {
        const n = plan.steps[at].node;
        const truoc = plan.steps[at].after;
        const target = n.returnTo === "previous" ? (truoc.length ? plan.steps[truoc[0]].node.id : "submitter")
          : n.returnTo === "step" ? n.returnStep ?? "submitter" : n.returnTo === "end" ? "end" : n.returnTo === "choose" ? "choose" : "submitter";
        rejected = {
          target, resubmit: n.resubmit, reset: plan.steps.slice(0, at + 1).map((s) => s.node.id),
          ...(n.returnTo === "choose" ? { candidates: plan.steps.slice(0, at).map((s) => s.node.id) } : {}),
        };
      }
      return tra({
        submitter: { id: lap, name: NGUOI[lap].name },
        route: { nodes: plan.route.nodes, choices: plan.route.choices, values: plan.route.values },
        refused: plan.refused ? { node: plan.refused.node, message: plan.refused.message ?? "" } : null,
        steps, rejected,
      });
    }
  }
  if (p === "/userOptions") {
    const s = (u.searchParams.get("search") ?? "").toLowerCase();
    return tra(Object.entries(NGUOI).filter(([, v]) => v.name.toLowerCase().includes(s)).map(([id, v]) => ({ id, name: v.name, unit: v.unit })));
  }
  if (p === "/unitOptions") return tra(PHONG);
  if (p === "/suggestions") return tra([{ id: "one" }, { id: "two" }, { id: "ranges", field: truongCua(u.searchParams.get("type") ?? "").find((f) => f.kind === "decimal")?.name ?? null, bound: 20_000_000 }, { id: "copy", types: LOAI.filter((l) => l.flowId).slice(0, 4).map((l) => ({ type: l.type, title: l.title })) }]);
  if (p === "/runs") {
    const view = u.searchParams.get("view") ?? "waiting";
    const q = (u.searchParams.get("q") ?? "").toLowerCase();
    const type = u.searchParams.get("type");
    const items = LUOT.filter((r) =>
      (view === "all" || (view === "done" ? r.status !== "running" : view === "stuck" ? Boolean(r.stuck) : r.status === "running")) &&
      (!type || r.type === type) &&
      (!q || `${r.number} ${r.submitter.name}`.toLowerCase().includes(q)));
    const tu = u.searchParams.get("from"), den = u.searchParams.get("to");
    const loc = items.filter((r) => { const n = r.submittedAt.slice(0, 10); return (!tu || n >= tu) && (!den || n <= den); });
    const dau = Number(u.searchParams.get("cursor") ?? 0), so = Number(u.searchParams.get("limit") ?? 50);
    return tra({ items: loc.slice(dau, dau + so), nextCursor: dau + so < loc.length ? String(dau + so) : null });
  }
  if (p === "/runs/counts") return tra({ waiting: LUOT.filter((r) => r.status === "running").length, stuck: LUOT.filter((r) => r.stuck).length });
  if ((m = /^\/runs\/([^/]+)$/.exec(p))) return tra(chiTiet(m[1]));
  if (p === "/admin/delegations" && method === "GET") return tra(uyQuyen.filter((d) => u.searchParams.get("all") || d.state === "active" || d.state === "scheduled"));
  if (p === "/admin/delegations") {
    if (body!.fromUserId === body!.toUserId) throw new ApiError("Người ủy quyền và người duyệt thay phải khác nhau.", 400);
    uyQuyen.unshift({
      id: String(uyQuyen.length + 10), fromUserId: body!.fromUserId, fromName: NGUOI[body!.fromUserId]?.name ?? null,
      toUserId: body!.toUserId, toName: NGUOI[body!.toUserId]?.name ?? null, startsAt: body!.startsAt, endsAt: body!.endsAt,
      types: body!.types, moveExisting: body!.moveExisting,
      state: new Date(body!.startsAt).getTime() <= Date.now() ? "active" : "scheduled",
    });
    return tra({});
  }
  if ((m = /^\/admin\/delegations\/([^/]+)\/cancel$/.exec(p))) {
    const d = uyQuyen.find((x) => x.id === m![1]);
    if (d) d.state = "cancelled";
    return tra({});
  }
  if (p === "/admin/replaceApprover/preview") {
    const from = u.searchParams.get("fromUserId")!;
    const steps = LOAI.flatMap((l) => (banMoi(l.type)?.graph.nodes ?? []).flatMap((n) =>
      n.kind === "step" && n.who.some((s) => s.kind === "user" && s.userIds.includes(from))
        ? [{ type: l.type, node: n.id, title: n.title }] : []));
    const cho = LUOT.filter((r) => r.active.some((a) => a.people.some((x) => x.id === from)));
    return tra({ steps, tasks: cho.length, taskTypes: [...new Set(cho.map((r) => r.type))] });
  }
  if (p === "/admin/replaceApprover") {
    const from = body!.fromUserId as string;
    const flows = LOAI.filter((l) => (banMoi(l.type)?.graph.nodes ?? []).some((n) => n.kind === "step" && n.who.some((s) => s.kind === "user" && s.userIds.includes(from))));
    const steps = flows.flatMap((l) => banMoi(l.type)!.graph.nodes.filter((n) => n.kind === "step" && n.who.some((s) => s.kind === "user" && s.userIds.includes(from))));
    const cho = LUOT.filter((r) => r.active.some((a) => a.people.some((x) => x.id === from))).length;
    return tra({ flows: flows.length, steps: steps.length, moved: body!.moveOpen ? cho : 0, kept: 0 });
  }
  if (p === "/admin/lockedApprovers") return tra([{ userId: "18", name: NGUOI["18"].name }]);
  throw new ApiError("Chưa có đường này trong dữ liệu thử.", 404);
}
