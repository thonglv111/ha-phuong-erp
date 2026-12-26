/** Người không được đọc số tồn thì form không hỏi máy chủ (vốn trả 403). */
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { AuthContext, type AuthState } from "../../../../auth/AuthContext";
import { buildCapabilities, PermissionsProvider } from "../../../../auth/permissions";
import { emptyRequest } from "../shared/helpers";
import { RequestFormDrawer } from "./RequestFormDrawer";

const tonKhoa = vi.fn(async (..._a: unknown[]) => []);
vi.mock("../../../../api/client", async (goc) => {
  const that = await goc<typeof import("../../../../api/client")>();
  return { ...that, api: { ...that.api, kho: { ...that.api.kho, phieu: { ...that.api.kho.phieu, tonKhoa: (...a: unknown[]) => tonKhoa(...a) } } } };
});
afterEach(() => { cleanup(); tonKhoa.mockClear(); });

const AUTH: AuthState = {
  status: "authenticated", user: null, token: "t",
  login: async () => {}, logout: async () => {}, updateUser: () => {}, notice: null, setNotice: () => {},
};

function dung(o: Record<string, Record<string, boolean>>) {
  const caps = buildCapabilities(Object.entries(o).map(([module_key, c]) => ({ module_key, ...c })) as never);
  const form = emptyRequest();
  form.lines = [{ ...form.lines[0], hang_loai: "giay", hang_id: 5, item_name: "Giấy", unit: "kg", quantity: 1 }];
  render(
    <AuthContext.Provider value={AUTH}>
      <PermissionsProvider caps={caps}>
        <RequestFormDrawer editing={null} departmentName="KH" form={form} setForm={() => {}} setLine={() => {}}
          formError={null} minNeededDate="2026-10-01" saving={false} save={async () => {}} closeForm={() => {}} />
      </PermissionsProvider>
    </AuthContext.Provider>,
  );
}

it("vai không có quyền xem tồn thì không gọi", () => {
  dung({ yeu_cau_mua_hang: { can_read: true, can_create: true }, san_xuat: { can_read: true } });
  expect(tonKhoa).not.toHaveBeenCalled();
});

it.each([
  { kho: { can_read: true, can_create: true } },
  { ton_kho_3: { can_read: true } },
  { san_xuat_xuong: { can_request: true } },
])("vai xem được tồn thì gọi: %j", async (o) => {
  dung(o as never);
  await waitFor(() => expect(tonKhoa).toHaveBeenCalledWith("t", "giay", 5));
});
