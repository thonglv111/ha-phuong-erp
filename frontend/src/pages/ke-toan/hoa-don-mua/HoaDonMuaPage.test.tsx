/** Danh sách Hóa đơn mua: gọi máy chủ với page, size và kỳ theo ngày hóa đơn; hiện dòng và cột Lệch. */
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import userEvent from "@testing-library/user-event";

import { dongChuaGhiMau, hoaDonMuaMau } from "./mauHoaDonMua";

const goi = vi.hoisted(() => ({
  danhSach: vi.fn(), chiTiet: vi.fn(), dongChuaGhi: vi.fn(), hangCho: vi.fn(),
}));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test" }) }));
vi.mock("../../../auth/permissions", async (goc) => ({
  ...(await goc<typeof import("../../../auth/permissions")>()),
  useCan: () => () => true,
}));
vi.mock("../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../api/client")>()),
  api: { hoaDonMua: goi, mucThuChi: { list: vi.fn().mockResolvedValue({ items: [] }) }, suppliers: { list: vi.fn() } },
}));

import { HoaDonMuaPage } from "./HoaDonMuaPage";

const tra = (items = [hoaDonMuaMau()]) => ({
  items, total: items.length, page: 1, size: 25,
  facets: { trang_thai: { issued: 1, cancelled: 0 }, lech: { lech: 0, khop: 1 }, nha_cung_cap: [] },
});

beforeEach(() => {
  goi.danhSach.mockReset();
  goi.danhSach.mockImplementation(async () => tra());
  goi.hangCho.mockReset();
  goi.hangCho.mockResolvedValue([]);
  goi.dongChuaGhi.mockReset();
  goi.dongChuaGhi.mockResolvedValue([dongChuaGhiMau()]);
});
afterEach(() => window.history.replaceState(null, "", "/"));

const HANG_CHO = {
  supplier_id: 5, supplier_name: "Công ty Giấy Hồng Hà", so_dot: 2, gia_tri_chua_ghi: 12_500_000,
  ngay_nhan_som_nhat: "2026-11-20", dong_dot_ids: [101, 102],
};

describe("HoaDonMuaPage hàng chờ", () => {
  it("hàng chờ có dòng thì nút có chấm; mở ra thấy nhà cung cấp, số đợt và giá trị chưa ghi", async () => {
    goi.hangCho.mockResolvedValue([HANG_CHO]);
    const u = userEvent.setup();
    const { container } = render(<HoaDonMuaPage />);
    const nut = await screen.findByRole("button", { name: /Đã nhận chưa có hóa đơn/ });
    await waitFor(() => expect(container.querySelector(".lds-dot--cham")).not.toBeNull());
    await u.click(nut);
    const bang = await screen.findByRole("table", { name: "Nhà cung cấp có đợt đã nhận chưa ghi hóa đơn" });
    expect(bang).toHaveTextContent("Công ty Giấy Hồng Hà");
    expect(bang).toHaveTextContent("12.500.000");
  });

  it("hàng chờ trống thì nút không có chấm", async () => {
    const { container } = render(<HoaDonMuaPage />);
    await screen.findByRole("button", { name: /Đã nhận chưa có hóa đơn/ });
    await waitFor(() => expect(goi.hangCho).toHaveBeenCalled());
    expect(container.querySelector(".lds-dot--cham")).toBeNull();
  });

  it("bấm Ghi: ngăn ghi mở với nhà cung cấp chọn sẵn và dòng đợt đã tích sẵn", async () => {
    goi.hangCho.mockResolvedValue([HANG_CHO]);
    const u = userEvent.setup();
    render(<HoaDonMuaPage />);
    await u.click(await screen.findByRole("button", { name: /Đã nhận chưa có hóa đơn/ }));
    await u.click(await screen.findByRole("button", { name: "Ghi hóa đơn cho Công ty Giấy Hồng Hà" }));
    await waitFor(() => expect(goi.dongChuaGhi).toHaveBeenCalledWith("token-test", { supplier_id: 5, bo_qua_hoa_don_id: null }));
    expect(await screen.findByRole("checkbox", { name: "Giấy Couche 150gsm đợt 1 của PMH-0009" })).toBeChecked();
  });
});

describe("HoaDonMuaPage", () => {
  it("tải danh sách với page, size và kỳ theo mốc ngày hóa đơn; hiện nhà cung cấp, số và phiếu mua", async () => {
    window.history.replaceState(null, "", "/?man=ke-toan-hoa-don-mua&ky=thang");
    render(<HoaDonMuaPage />);
    await waitFor(() => expect(goi.danhSach).toHaveBeenCalled());
    const p = goi.danhSach.mock.calls[0][1];
    expect(p).toMatchObject({ page: 1, size: 25, moc: "hoa_don" });
    expect(p.tu_ngay).toBeTruthy();
    expect(p.den_ngay).toBeTruthy();
    expect(await screen.findByText("Công ty Giấy Hồng Hà")).toBeInTheDocument();
    expect(screen.getByText("0004571")).toBeInTheDocument();
    expect(screen.getByText("PMH-0009")).toBeInTheDocument();
  });

  it("hóa đơn lệch: cột Lệch ghi số lệch thay chữ khớp", async () => {
    goi.danhSach.mockImplementation(async () => tra([hoaDonMuaMau({
      lech: true,
      doi_chieu: { ...hoaDonMuaMau().doi_chieu, lech_tong: 500_000, lech: true },
    })]));
    render(<HoaDonMuaPage />);
    expect(await screen.findByText("500.000")).toBeInTheDocument();
  });

  it("lọc theo URL: gửi lech và supplier_id lên máy chủ", async () => {
    window.history.replaceState(null, "", "/?man=ke-toan-hoa-don-mua&lech=lech&ncc=5");
    render(<HoaDonMuaPage />);
    await waitFor(() => expect(goi.danhSach).toHaveBeenCalled());
    expect(goi.danhSach.mock.calls[0][1]).toMatchObject({ lech: true, supplier_id: 5 });
  });
});
