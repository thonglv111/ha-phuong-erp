/** Danh sách Hóa đơn bán: gọi máy chủ với page, size và kỳ; mở theo đơn thì có dải lọc và kỳ Tất cả. */
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hoaDonMau } from "./mauHoaDonBan";

const goi = vi.hoisted(() => ({ danhSach: vi.fn(), hangCho: vi.fn(), chiTiet: vi.fn(), luotChuaGhi: vi.fn() }));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test" }) }));
vi.mock("../../../auth/permissions", async (goc) => ({
  ...(await goc<typeof import("../../../auth/permissions")>()),
  useCan: () => () => true,
}));
vi.mock("../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../api/client")>()),
  api: { hoaDonBan: goi, orders: { get: vi.fn() } },
}));

import { HoaDonBanPage } from "./HoaDonBanPage";

const tra = (items = [hoaDonMau()]) => ({
  items, total: items.length, page: 1, size: 25,
  facets: { trang_thai: {}, loai: {}, co_so: { co: 1, khong: 0 }, khach_hang: [] },
});

beforeEach(() => {
  goi.danhSach.mockReset();
  goi.danhSach.mockImplementation(async () => tra());
  goi.hangCho.mockReset();
  goi.hangCho.mockResolvedValue([]);
});
afterEach(() => window.history.replaceState(null, "", "/"));

describe("HoaDonBanPage", () => {
  it("tải danh sách với page, size và kỳ theo mốc ngày chứng từ; hiện dòng chứng từ", async () => {
    window.history.replaceState(null, "", "/?man=ke-toan-hoa-don-ban&ky=thang");
    render(<HoaDonBanPage />);
    await waitFor(() => expect(goi.danhSach).toHaveBeenCalled());
    const p = goi.danhSach.mock.calls[0][1];
    expect(p).toMatchObject({ page: 1, size: 25, moc: "chung_tu" });
    expect(p.tu_ngay).toBeTruthy();
    expect(p.den_ngay).toBeTruthy();
    expect(await screen.findByText("Thực phẩm An Phát")).toBeInTheDocument();
    expect(screen.getByText("0001234")).toBeInTheDocument();
  });

  it("mở theo đơn: gửi order_id, kỳ Tất cả không có ngày, dải Đơn có nút bỏ lọc", async () => {
    render(<HoaDonBanPage locDon={{ id: 40, ma: "DH-0412" }} />);
    await waitFor(() => expect(goi.danhSach).toHaveBeenCalled());
    const p = goi.danhSach.mock.calls[0][1];
    expect(p.order_id).toBe(40);
    expect(p.tu_ngay).toBeUndefined();
    expect(screen.getByRole("button", { name: "Bỏ lọc theo đơn" })).toBeInTheDocument();
    expect(screen.getAllByText(/DH-0412/).length).toBeGreaterThan(0);
  });

  it("bán không số: ô Ký hiệu và số ghi Không số", async () => {
    goi.danhSach.mockImplementation(async () => tra([hoaDonMau({ invoice_number: null, invoice_symbol: null, co_so: false })]));
    render(<HoaDonBanPage />);
    expect(await screen.findByText("Không số")).toBeInTheDocument();
  });
});
