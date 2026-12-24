// API — Phân việc (`/api/phan-viec`): khai khâu (bật, hạn) và vai nhận từng loại chứng từ phải lập.
import { authed } from "./client";

const P = "/api/phan-viec";

export type CachNhan = "dispatch" | "pool" | "direct";
export type CanhBaoNhan = "noHolder" | "noHead" | "assigneeGone" | "cannotCreate";

export interface Khau {
  id: string;
  title: string;
  target: string;
  /** Việc sinh ra lúc nào. */
  when: string;
  enabled: boolean;
  dispatchDueHours: number | null;
  workDueHours: number | null;
  version: number;
}

export interface NguoiNhanLoai {
  type: string;
  title: string;
  version: number;
  receiver: { roleId: number; roleTitle: string; mode: CachNhan; assignee: { id: number; name: string } | null } | null;
  warnings: CanhBaoNhan[];
}

export interface VaiNhan {
  id: number;
  title: string;
  department: string | null;
  people: { id: number; name: string }[];
  mayCreate: string[];
}

export interface NguoiNhanVe {
  modules: NguoiNhanLoai[];
  roles: VaiNhan[];
}

export interface ThayDoiNhan {
  type: string;
  roleId: number | null;
  mode: CachNhan;
  assigneeId: number | null;
  version: number;
}

const ghi = (body: unknown) => ({ method: "PUT", body: JSON.stringify(body) });

export const phanViecApi = {
  steps: (token: string) => authed<{ steps: Khau[] }>(`${P}/steps`, token),
  receivers: (token: string) => authed<NguoiNhanVe>(`${P}/receivers`, token),
  saveStep: (token: string, id: string, body: {
    enabled: boolean; dispatchDueHours: number | null; workDueHours: number | null; expectedVersion: number;
  }) => authed<{ version: number; truncated: boolean }>(`${P}/steps/${encodeURIComponent(id)}`, token, ghi(body)),
  saveReceivers: (token: string, changes: ThayDoiNhan[]) =>
    authed<{ saved: string[]; truncated: boolean }>(`${P}/receivers`, token, ghi({ changes })),
};
