import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { viecDuocGiaoApi, type ViecDuocGiao } from "../../api/viecDuocGiao";
import { moDeLam } from "./lamViec";
import { NganViecGiao } from "./NganViecGiao";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const du: ViecDuocGiao = {
  item: {
    id: 7, step: "dat_mua", title: "Đặt mua", status: "assigned", queue: null,
    unit: { id: 3, title: "Thu mua" }, assignee: { id: 2, name: "Hùng" }, assignedBy: { id: 1, name: "Thanh" },
    source: { type: "yeu_cau_mua_hang", id: 5, number: "YCMH-1" }, target: { type: "don_mua_hang", module: "thu_mua" },
    arrivedAt: null, dueAt: null, overdue: false,
    summary: { party: null, goods: [], goodsCount: 0, uom: null, amount: null },
  },
  lines: [], history: [],
  actions: { create: true, giveBack: true, dispatch: false, selfAssign: false, split: false, claim: false, takeBack: false },
};

it("người làm thấy đúng nút, trả lại phải ghi lý do, nút làm mở màn đích", async () => {
  vi.spyOn(viecDuocGiaoApi, "xem").mockResolvedValue(du);
  const tra = vi.spyOn(viecDuocGiaoApi, "traLai").mockResolvedValue({});
  const mo = vi.fn();
  const dong = vi.fn();
  render(<NganViecGiao token="t" viecId={7} onDong={dong} onMo={mo} />);

  fireEvent.click(await screen.findByRole("button", { name: "Đặt mua" }));
  expect(mo).toHaveBeenCalledWith("mua-hang", { focusRequestCode: "YCMH-1" });
  expect(screen.queryByRole("button", { name: "Chia cho…" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Trả lại" }));
  const gui = screen.getByRole("button", { name: "Trả lại" }) as HTMLButtonElement;
  expect(gui.disabled).toBe(true);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: " thiếu báo giá " } });
  fireEvent.click(gui);
  await waitFor(() => expect(tra).toHaveBeenCalledWith("t", 7, "thiếu báo giá"));
  await waitFor(() => expect(dong).toHaveBeenCalled());
});

it("khâu lạ thì không có chỗ để làm", () => {
  expect(moDeLam("khong_co", { type: "bao_gia", id: 1, number: "BG-1" })).toBeNull();
});
