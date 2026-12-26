import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { LuotChay } from "./LuotChay";

let dem = {};
vi.mock("../../auth/useAuth", () => ({ useAuth: () => ({ token: "t", user: { id: 1 } }) }));
vi.mock("../../api/duyet", async (goc) => ({
  ...(await goc<typeof import("../../api/duyet")>()),
  duyetApi: {
    runs: () => Promise.resolve({ items: [], nextCursor: null }), runCounts: () => Promise.resolve(dem),
    types: () => Promise.resolve([]), unopened: () => Promise.resolve([]),
  },
}));

afterEach(cleanup);

const ve = () => render(<LuotChay suaDuoc={false} luot={null} onLuot={() => {}} onMoLoai={() => {}} />);

it("chạm trần quét thì số trên tab có dấu + và nói là ít nhất", async () => {
  dem = { waiting: 1000, waitingCapped: true, stuck: 7, stuckCapped: true };
  ve();
  expect((await screen.findByText("1000+")).getAttribute("title")).toBe("Ít nhất 1000 lượt");
  expect(screen.getByText("7+")).toBeTruthy();
});

it("đếm hết được thì chỉ có con số", async () => {
  dem = { waiting: 4, waitingCapped: false, stuck: 0, stuckCapped: false };
  const { container } = ve();
  await screen.findByText("4");
  expect([...container.querySelectorAll(".chip-count")].map((e) => e.textContent)).toEqual(["4", "0"]);
});
