/** Ngăn ghi hai bước: tích lượt ở Bước 1 thì Bước 2 có dòng hàng; để trống số thì hiện câu bán không hóa đơn. */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { luotMau } from "./mauHoaDonBan";

const goi = vi.hoisted(() => ({ luotChuaGhi: vi.fn(), tao: vi.fn() }));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test" }) }));
vi.mock("../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../api/client")>()),
  api: { hoaDonBan: goi },
}));

import { NganGhi } from "./NganGhi";

const KHACH = { id: 12, name: "Thực phẩm An Phát" };

beforeEach(() => {
  goi.luotChuaGhi.mockReset();
  goi.luotChuaGhi.mockResolvedValue([luotMau()]);
});

describe("NganGhi", () => {
  it("tích lượt rồi Tiếp: Bước 2 có dòng hàng của lượt, ô số hóa đơn trống thì có câu bán không hóa đơn", async () => {
    const u = userEvent.setup();
    render(<NganGhi khachSan={KHACH} onDong={() => {}} onDaGhi={() => {}} />);
    const o = await screen.findByRole("checkbox", { name: "Lượt GH-0005" });
    expect(goi.luotChuaGhi).toHaveBeenCalledWith("token-test", 12);
    const tiep = screen.getByRole("button", { name: /Tiếp: kiểm dòng hàng/ });
    expect(tiep).toBeDisabled();
    await u.click(o);
    await u.click(tiep);
    const bang = await screen.findByRole("table", { name: "Dòng hàng của chứng từ" });
    expect(bang).toHaveTextContent("Hộp carton 3 lớp");
    expect(screen.getByRole("note")).toHaveTextContent("bán không hóa đơn");
  });

  it("mở từ hàng chờ (tichHet): mọi lượt của khách đã tích sẵn", async () => {
    render(<NganGhi khachSan={KHACH} tichHet onDong={() => {}} onDaGhi={() => {}} />);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Lượt GH-0005" })).toBeChecked());
  });
});
