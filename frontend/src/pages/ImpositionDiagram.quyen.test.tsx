import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ImpositionDiagram } from "./ImpositionDiagram";

let duoc = false;
const binhBai = vi.fn(() => new Promise(() => {}));
vi.mock("../auth/useAuth", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("../auth/permissions", () => ({ useCan: () => (m: string, a: string) => duoc && m === "tinh_gia_thanh" && a === "view_cost" }));
vi.mock("../api/client", () => ({ api: { tinhGia: { binhBai: () => binhBai() } } }));

afterEach(() => { cleanup(); binhBai.mockClear(); });

const ve = () => render(<ImpositionDiagram khoInDai={650} khoInRong={430} daiTP={90} rongTP={54} chuaMm={2} soCon={8} />);
const cho = () => new Promise((r) => setTimeout(r, 450));

it("không có quyền Xem giá của Tính giá thì không gọi bình bài", async () => {
  duoc = false;
  ve();
  await cho();
  expect(binhBai).not.toHaveBeenCalled();
});

it("có quyền thì gọi", async () => {
  duoc = true;
  ve();
  await waitFor(() => expect(binhBai).toHaveBeenCalled());
});
