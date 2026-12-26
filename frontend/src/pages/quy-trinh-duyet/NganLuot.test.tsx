import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { NganLuot } from "./NganLuot";

let mo: unknown = null;
const run = () => ({
  run: { id: "1", type: "bao_gia", typeTitle: "Báo giá", recordId: "7", number: "BG-1", status: "running",
    submitter: { id: "2", name: "An" }, submittedAt: "2026-12-26T10:00:00Z", endedAt: null, active: [],
    waitingSince: null, overdueSince: null, stuck: null },
  flow: { id: null, title: "Luồng", version: 1 }, graph: null, route: null, levels: [], amount: null, open: mo,
});
vi.mock("../../auth/useAuth", () => ({ useAuth: () => ({ token: "t", user: { id: 1 } }) }));
vi.mock("../../api/duyet", async (goc) => ({
  ...(await goc<typeof import("../../api/duyet")>()),
  duyetApi: {
    run: () => Promise.resolve(run()), fields: () => Promise.resolve([]), roleHolders: () => Promise.resolve({}),
    units: () => Promise.resolve([]), flow: () => Promise.resolve(null),
  },
}));

afterEach(cleanup);

const ve = (onMo = vi.fn()) => {
  render(<NganLuot id={String(Math.random())} suaDuoc={false} onDong={() => {}} onMoLoai={() => {}} onMo={onMo} />);
  return onMo;
};

it("mở được chứng từ thì có nút, bấm mở đúng đích", async () => {
  mo = { nav: "bao-gia", params: { openQuoteId: 7 } };
  const onMo = ve();
  fireEvent.click(await screen.findByRole("button", { name: "Mở chứng từ" }));
  expect(onMo).toHaveBeenCalledWith("bao-gia", { openQuoteId: 7 });
});

it("không mở được thì không có nút", async () => {
  mo = null;
  ve();
  await screen.findByText("Người lập");
  expect(screen.queryByRole("button", { name: "Mở chứng từ" })).toBeNull();
});
