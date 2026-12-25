import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { viecDuocGiaoApi, type DuongViec, type ViecDuocGiao } from "../../api/viecDuocGiao";
import { DaiViec, NutTraViec, useViecTrenPhieu } from "./DaiViec";
import { moDeLam } from "./lamViec";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

const KHONG = { create: false, giveBack: false, dispatch: false, selfAssign: false, split: false, claim: false, takeBack: false };
const item: ViecDuocGiao["item"] = {
  id: 7, step: "lap_don_ban", title: "Lập đơn hàng bán", status: "assigned", queue: null,
  unit: { id: 3, title: "Kinh doanh" }, assignee: { id: 2, name: "Phúc" }, assignedBy: { id: 1, name: "Trang" },
  source: { type: "bao_gia", id: 5, number: "BG-1" }, target: { type: "don_hang_ban", module: "don_hang_ban" },
  arrivedAt: null, assignedAt: null, doneAt: null, dueAt: null, overdue: false,
  summary: { party: null, goods: [], goodsCount: 0, left: null, uom: null, amount: null },
};
const duong: DuongViec = {
  source: { submitter: { id: 4, name: "Lan" }, approvers: ["Giám đốc"], approvedAt: null },
  mode: "dispatch", returned: null, next: [{ title: "Lập lệnh sản xuất", unit: "Kế hoạch", mode: "pool" }],
};

function Thu({ toiId = 2, onXong = vi.fn() }: { toiId?: number; onXong?: () => void }) {
  const v = useViecTrenPhieu("t", "don-hang-ban", 7);
  return (
    <>
      <DaiViec viec={v} toiId={toiId} onMo={vi.fn()} />
      <NutTraViec token="t" viec={v} onXong={onXong} />
    </>
  );
}

function dung(viec: Partial<ViecDuocGiao["item"]> = {}, giveBack = true) {
  vi.spyOn(viecDuocGiaoApi, "xem").mockResolvedValue(
    { item: { ...item, ...viec }, lines: [], history: [], actions: { ...KHONG, create: giveBack, giveBack } });
  vi.spyOn(viecDuocGiaoApi, "duong").mockResolvedValue(duong);
}

it("dải nói chứng từ nguồn, ai giao, ai làm, xong thì tới đâu, và giữ việc trên địa chỉ", async () => {
  dung();
  render(<Thu />);
  expect(await screen.findByRole("button", { name: "BG-1" })).toBeTruthy();
  for (const chu of ["Trang", "Phúc", "Kế hoạch", "Lập lệnh sản xuất"]) expect(screen.getByText(chu)).toBeTruthy();
  expect(window.location.search).toContain("workItem=7");
});

it.each([
  [{ status: "done" }, "Việc này đã xong."],
  [{ status: "cancelled" }, "Việc này đã hủy."],
  [{ status: "queued", assignee: null }, "Việc này không còn của bạn"],
] as const)("việc %o thì nói rõ, không còn nút trả lại", async (viec, chu) => {
  dung(viec as Partial<ViecDuocGiao["item"]>, false);
  render(<Thu />);
  expect(await screen.findByText(chu, { exact: false })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Trả lại việc" })).toBeNull();
});

it("trả lại việc bắt ghi lý do", async () => {
  dung();
  const tra = vi.spyOn(viecDuocGiaoApi, "traLai").mockResolvedValue({});
  const xong = vi.fn();
  render(<Thu onXong={xong} />);
  fireEvent.click(await screen.findByRole("button", { name: "Trả lại việc" }));
  const hop = screen.getByRole("dialog", { name: "Trả lại việc" });
  const gui = hop.querySelector(".cdlg__foot button:last-child") as HTMLButtonElement;
  expect(gui.disabled).toBe(true);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: " thiếu giá " } });
  fireEvent.click(gui);
  await waitFor(() => expect(tra).toHaveBeenCalledWith("t", 7, "thiếu giá"));
  await waitFor(() => expect(xong).toHaveBeenCalled());
});

it("khâu đã điền sẵn được thì nút làm mang theo dấu để màn đích nhận việc", () => {
  const n = { type: "bao_gia", id: 1, number: "BG-1" };
  expect(moDeLam("lap_don_ban", n)).toEqual({ nav: "don-hang-ban", params: { deLam: true } });
  expect(moDeLam("lap_lenh_sx", n)).toEqual({ nav: "ke-hoach-sx", params: { deLam: true } });
});
