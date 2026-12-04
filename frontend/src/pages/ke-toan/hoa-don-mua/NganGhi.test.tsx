/** Ngăn ghi hai bước: tích dòng đợt ở Bước 1 thì Bước 2 có dòng hàng với tiền máy tính; ô gõ lệch hiện cảnh
 *  báo nhưng nút Lưu vẫn bấm được; thiếu số hóa đơn thì báo lỗi tại ô và chưa gọi máy chủ. */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { dongChuaGhiMau } from "./mauHoaDonMua";

const goi = vi.hoisted(() => ({ dongChuaGhi: vi.fn(), tao: vi.fn(), sua: vi.fn() }));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test" }) }));
vi.mock("../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../api/client")>()),
  api: { hoaDonMua: goi, mucThuChi: { list: vi.fn().mockResolvedValue({ items: [] }) }, suppliers: { list: vi.fn() } },
}));

import { NganGhi } from "./NganGhi";

const NCC = { id: 5, name: "Công ty Giấy Hồng Hà" };
const ten = "Giấy Couche 150gsm đợt 1 của PMH-0009";

beforeEach(() => {
  goi.dongChuaGhi.mockReset();
  goi.tao.mockReset();
  goi.dongChuaGhi.mockResolvedValue([dongChuaGhiMau()]);
});

async function sangBuoc2(u: ReturnType<typeof userEvent.setup>) {
  render(<NganGhi nccSan={NCC} onDong={() => {}} onDaGhi={() => {}} />);
  const o = await screen.findByRole("checkbox", { name: ten });
  expect(goi.dongChuaGhi).toHaveBeenCalledWith("token-test", { supplier_id: 5, bo_qua_hoa_don_id: null });
  await u.click(o);
  await u.click(screen.getByRole("button", { name: /Tiếp: kiểm dòng hàng/ }));
  return screen.findByRole("table", { name: "Dòng của hóa đơn" });
}

describe("NganGhi hóa đơn mua", () => {
  it("tích dòng đợt rồi Tiếp: Bước 2 có dòng hàng, số lượng điền đủ phần còn lại và tiền máy gợi ý", async () => {
    const u = userEvent.setup();
    const bang = await sangBuoc2(u);
    expect(bang).toHaveTextContent("Giấy Couche 150gsm");
    expect(bang).toHaveTextContent("10.000.000");
    expect(bang).toHaveTextContent("1.000.000");
    expect(screen.getByRole("textbox", { name: /Số lượng Giấy Couche/ })).toHaveValue("1.000");
  });

  it("ô gõ lệch hiện cảnh báo nhưng nút Lưu vẫn bấm được", async () => {
    const u = userEvent.setup();
    await sangBuoc2(u);
    const luu = screen.getByRole("button", { name: "Ghi hóa đơn mua" });
    expect(luu).toBeEnabled();
    await u.type(screen.getByRole("textbox", { name: "Tiền trước thuế theo hóa đơn" }), "9000000");
    expect(await screen.findByText(/Số gõ khác số máy cộng từ dòng/)).toBeInTheDocument();
    expect(luu).toBeEnabled();
  });

  it("Lưu khi chưa có số hóa đơn: báo lỗi tại ô, chưa gọi máy chủ", async () => {
    const u = userEvent.setup();
    await sangBuoc2(u);
    await u.click(screen.getByRole("button", { name: "Ghi hóa đơn mua" }));
    expect(await screen.findByText("Nhập số hóa đơn.")).toBeInTheDocument();
    expect(goi.tao).not.toHaveBeenCalled();
  });

  it("C1: Ghi lỗi thì con trỏ nhảy tới ô sai đầu tiên (số hóa đơn), không phải ô đầu form", async () => {
    const u = userEvent.setup();
    await sangBuoc2(u);
    await u.click(screen.getByRole("button", { name: "Ghi hóa đơn mua" }));
    await waitFor(() => expect(screen.getByLabelText(/Số hóa đơn/, { selector: "input" })).toHaveFocus());
  });

  it("Quay lại giữ số lượng đã sửa của dòng vẫn tích", async () => {
    const u = userEvent.setup();
    await sangBuoc2(u);
    const so = screen.getByRole("textbox", { name: /Số lượng Giấy Couche/ });
    await u.clear(so);
    await u.type(so, "400");
    await u.click(screen.getByRole("button", { name: "Quay lại chọn dòng" }));
    await u.click(await screen.findByRole("button", { name: /Tiếp: kiểm dòng hàng/ }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: /Số lượng Giấy Couche/ })).toHaveValue("400"));
  });
});
