// API — Quy trình duyệt (`/api/duyet`). Hình dạng theo hợp đồng ở
// docs/superpowers/plans/2026-12-24-quy-trinh-duyet.md, giống qt-mold từng trường.
//
// Chạy thử khi máy chủ chưa có API: `VITE_DUYET_THU=1` (chỉ ở bản dev) thì mọi lời gọi đi vào
// `pages/quy-trinh-duyet/__thu__`. Bản dựng không mang theo tệp giả vì nhánh đó bị cắt lúc build.
import { authed } from "./client";
import type { FlowGraph, FlowIssue } from "../lib/so-do-duyet/index.ts";

const P = "/api/duyet";

export interface TomTatLuong {
  kind: "none" | "chain" | "branched";
  titles: readonly string[];
  field: string | null;
  fieldTitle?: string | null;
  branches: number;
}

/** Một dòng của bảng Luồng duyệt. */
export interface FlowRow {
  type: string;
  title: string;
  subsystem: string;
  processVersion?: number;
  flow: {
    active: boolean;
    version: number;
    steps: number;
    summary: TomTatLuong;
    issues: { errors: number; warnings: number };
    savedAt: string | null;
  } | null;
}

export interface TypeFlow {
  flowId: string | null;
  version: number;
  active: boolean;
  graph: FlowGraph;
  issues: readonly FlowIssue[];
  refs: { users: Record<string, string>; units: Record<string, string> };
}

export interface TruongLoai {
  name: string;
  title: string;
  kind: string;
  ref?: "user" | "unit" | "danh_muc";
  /** Số tiền: ô nhập có đọc bằng chữ và mốc bấm nhanh. */
  money?: boolean;
  options?: readonly { value: string; title: string }[];
}

export interface VaiGiu {
  name: string;
  unit?: string | null;
  total: number;
  /** Tên các phòng chưa ai giữ vai này. */
  emptyUnits?: readonly string[];
  people: readonly {
    id: string;
    name: string;
    delegate?: { id: string; name: string; until: string };
  }[];
}
export type RoleHolders = Record<string, VaiGiu>;

export interface MucDanhMuc { id: string; name: string }
export interface NguoiChon { id: string; name: string; unit?: string | null }
export interface PhongChon { id: string; name: string; depth: number; headName?: string | null }

export interface Suggestion {
  id: "one" | "two" | "ranges" | "copy";
  field?: string | null;
  bound?: number;
  types?: readonly { type: string; title: string }[];
}

export interface FlowVersionRow {
  version: number;
  savedAt: string | null;
  savedByName: string | null;
  steps: number;
}

export interface VersionDetail {
  version: number;
  graph?: FlowGraph;
  savedByName: string | null;
  savedAt: string;
  usedFrom: string | null;
  usedTo: string | null;
  refs: { users: Record<string, string>; units: Record<string, string> };
}

export interface TrialStep {
  index: number;
  node: string;
  title: string;
  after: readonly number[];
  status: "waiting" | "skipped" | "error";
  members: readonly { id: string; name: string | null; delegate?: { id: string; name: string | null } }[];
}

export interface Trial {
  submitter: { id: string; name: string | null };
  route: { nodes: readonly string[]; choices: Record<string, string>; values: Record<string, unknown> };
  refused: { node: string; message: string } | null;
  steps: readonly TrialStep[];
  rejected: {
    target: string;
    resubmit: "restart" | "resume";
    reset: readonly string[];
    candidates?: readonly string[];
  } | null;
}

export interface SampleDoc {
  id: string;
  number: string | null;
  createdAt: string | null;
  createdByName: string | null;
  values?: Record<string, string | number | boolean>;
}

export interface TrangThaiLoai {
  states: readonly { key: string; label: string; tone: string }[];
  moves: readonly { from: string; to: string; label: string }[];
}

export interface LogLine {
  id: string;
  kind: "flowVersion" | "flowActive" | "parameters";
  at: string;
  actor: { id: string; name: string } | null;
  version?: number;
  current?: boolean;
  steps?: number;
  first?: boolean;
  changes?: readonly import("../lib/so-do-duyet/index.ts").FlowChange[];
  more?: number;
  active?: boolean;
}
export interface LogPage { data: readonly LogLine[]; meta: { nextCursor: string | null } }

export type RunView = "waiting" | "stuck" | "done" | "all";
export type StuckCode = "overdue" | "nobody" | "locked" | "noUnit" | "longWait";

export interface RunRow {
  id: string;
  type: string;
  typeTitle?: string;
  recordId: string;
  number: string | null;
  status: string;
  submitter: { id: string; name: string | null };
  submittedAt: string;
  endedAt: string | null;
  active: readonly {
    index: number;
    title: string;
    people: readonly { id: string; name: string | null; delegatedFrom: string | null }[];
  }[];
  waitingSince: string | null;
  overdueSince: string | null;
  stuck: { code: StuckCode; level: number; title: string; since: string | null } | null;
}
export interface RunsPage { items: readonly RunRow[]; nextCursor: string | null }
export interface RunCounts {
  waiting: number;
  stuck: number;
  stuckCapped?: boolean;
  hint?: unknown;
}

export interface RunDetail {
  run: RunRow;
  flow: { id: string | null; title: string | null; version: number | null };
  graph: FlowGraph | null;
  route: { nodes: readonly string[]; choices: Record<string, string>; values: Record<string, unknown> } | null;
  levels: readonly {
    index: number;
    node: string | null;
    after: readonly number[];
    title: string;
    status: string;
    skipReason: string | null;
    people: readonly {
      id: string;
      name: string | null;
      status: string;
      decidedAt: string | null;
      dueAt: string | null;
      createdAt: string;
      delegatedFrom: string | null;
    }[];
  }[];
  amount: { field: string; title: string; value: number | string } | null;
}

export interface Delegation {
  id: string;
  fromUserId: string;
  fromName: string | null;
  toUserId: string;
  toName: string | null;
  startsAt: string;
  endsAt: string;
  types: readonly string[] | null;
  moveExisting: boolean;
  state: "scheduled" | "active" | "ended" | "cancelled";
}

export interface ThayNguoiXemTruoc {
  steps: readonly { type: string; node: string; title: string }[];
  tasks: number;
  taskTypes: readonly string[];
}
export interface NguoiKhoa { userId: string; name: string }

export interface LocLuotChay {
  view: RunView;
  type?: string;
  q?: string;
  cursor?: string;
  limit?: number;
  /** Khoảng ngày gửi (yyyy-mm-dd). */
  from?: string;
  to?: string;
}

// Chạy thử bằng dữ liệu giả — chỉ có ở bản dev.
const THU = import.meta.env.DEV && import.meta.env.VITE_DUYET_THU === "1";

async function goi<T>(path: string, token: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (THU) {
    const { goiGia } = await import("../pages/quy-trinh-duyet/__thu__/giaApi.ts");
    return goiGia<T>(path, init);
  }
  return authed<T>(P + path, token, {
    ...(init?.method ? { method: init.method } : {}),
    ...(init?.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
}

/** Mảng trả thẳng hay bọc `{data}` đều đọc được. */
function boc<T>(x: unknown): T {
  if (x && typeof x === "object" && !Array.isArray(x) && "data" in x && !("meta" in x)) {
    return (x as { data: T }).data;
  }
  return x as T;
}

const enc = encodeURIComponent;
const loai = (type: string) => `/types/${enc(type)}`;
function query(obj: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
const lay = async <T,>(path: string, token: string) => boc<T>(await goi<unknown>(path, token));

export const duyetApi = {
  types: (t: string) => lay<FlowRow[]>("/types", t),
  flow: (t: string, type: string) => lay<TypeFlow>(`${loai(type)}/flow`, t),
  saveFlow: (t: string, type: string, body: { definition?: FlowGraph; active?: boolean; expectedVersion: number }) =>
    goi<{ version?: number }>(`${loai(type)}/flow`, t, { method: "PUT", body }),
  fields: (t: string, type: string) => lay<TruongLoai[]>(`${loai(type)}/fields`, t),
  options: (t: string, type: string, field: string, loc: { search?: string; ids?: string }) =>
    lay<MucDanhMuc[]>(`${loai(type)}/options/${enc(field)}${query(loc)}`, t),
  roleHolders: (t: string, type: string) => lay<RoleHolders>(`${loai(type)}/roleHolders`, t),
  users: (t: string, search: string) => lay<NguoiChon[]>(`/userOptions${query({ search })}`, t),
  units: (t: string) => lay<PhongChon[]>("/unitOptions", t),
  suggestions: (t: string, type: string) => lay<Suggestion[]>(`/suggestions${query({ type })}`, t),
  versions: (t: string, type: string) => lay<FlowVersionRow[]>(`${loai(type)}/flowVersions`, t),
  version: (t: string, type: string, v: number) => lay<VersionDetail>(`${loai(type)}/flowVersions/${v}`, t),
  samples: (t: string, type: string) => lay<SampleDoc[]>(`${loai(type)}/sampleDocuments?limit=5`, t),
  states: (t: string, type: string) => lay<TrangThaiLoai>(`${loai(type)}/states`, t),
  log: (t: string, type: string, cursor?: string) =>
    goi<LogPage>(`${loai(type)}/log${query({ limit: 30, cursor })}`, t),
  trial: async (
    t: string,
    type: string,
    body: { definition: FlowGraph; values?: Record<string, unknown>; documentId?: string; rejectAt?: string },
  ) => boc<Trial>(await goi<unknown>(`${loai(type)}/resolve`, t, { method: "POST", body })),
  runs: (t: string, loc: LocLuotChay) => goi<RunsPage>(`/runs${query({ ...loc })}`, t),
  runCounts: (t: string) => lay<RunCounts>("/runs/counts", t),
  run: (t: string, id: string) => lay<RunDetail>(`/runs/${enc(id)}`, t),
  delegations: (t: string, ca: boolean) => lay<Delegation[]>(`/admin/delegations${ca ? "?all=true" : ""}`, t),
  addDelegation: (
    t: string,
    body: {
      fromUserId: string;
      toUserId: string;
      startsAt: string;
      endsAt: string;
      types: string[] | null;
      moveExisting: boolean;
    },
  ) => goi<unknown>("/admin/delegations", t, { method: "POST", body }),
  cancelDelegation: (t: string, id: string) =>
    goi<unknown>(`/admin/delegations/${enc(id)}/cancel`, t, { method: "POST", body: {} }),
  replacePreview: (t: string, fromUserId: string) =>
    lay<ThayNguoiXemTruoc>(`/admin/replaceApprover/preview${query({ fromUserId })}`, t),
  replaceApprover: async (t: string, body: { fromUserId: string; toUserId: string; moveOpen: boolean }) =>
    boc<{ flows: number; steps: number; moved: number; kept: number }>(
      await goi<unknown>("/admin/replaceApprover", t, { method: "POST", body }),
    ),
  lockedApprovers: (t: string) => lay<NguoiKhoa[]>("/admin/lockedApprovers", t),
};

/** Mã lỗi máy chủ kèm (`FLOW_CONFLICT`, `FLOW_INVALID`…), nếu có. */
export function maLoiDuyet(e: unknown): string | null {
  const d = (e as { detail?: { code?: unknown } } | null)?.detail;
  return d && typeof d.code === "string" ? d.code : null;
}
