/** Hộp In của phiếu giao: mẫu mở sẵn theo phiếu, ẩn tiền, nhiều đơn ghi số đơn, Esc đóng mà ngăn vẫn còn. */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chiTietMau } from "./mauPhieuGiao";

const goi = vi.hoisted(() => ({
  chiTiet: vi.fn(), soKho: vi.fn(), nhatKy: vi.fn(), duLieuIn: vi.fn(), daIn: vi.fn(),
}));
const quyen = vi.hoisted(() => ({ tien: true }));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test", user: { id: 2 } }) }));
vi.mock("../../../auth/permissions", async (goc) => ({
  ...(await goc<typeof import("../../../auth/permissions")>()),
  useCan: () => (_m: string, viec: string) => viec !== "view_cost" || quyen.tien,
}));
vi.mock("../../../api/phieuGiaoHang", () => ({ phieuGiaoHangApi: goi }));

import { NganPhieu } from "./NganPhieu";

const dongIn = (order_id: number) => ({
  order_id, order_no: `DH-${order_id}`, order_line_id: order_id * 10, ten: "Hộp giấy", dvt: "hộp", ma_hang: null,
  so_luong: 10, so_xuat: 10, ...(quyen.tien ? { thanh_tien: 10_000, tien_vat: 800, vat_pct: 8 } : {}),
});
const duLieuIn = (in_khong_tien: boolean) => ({
  ma: "PGH0007", in_khong_tien, so_phieu: ["PXK-1"], ngay: "2026-12-20", nguoi_lap: "Lan", nguoi_mua: "Anh Bình",
  khach_ten: "Công ty Đồng Tiến", khach_ma_so_thue: "0312", khach_dia_chi: "Lô C7", khach_dien_thoai: "0900",
  orders: [{ id: 11, no: "DH-11", po: null, sale_name: "Hà" }, { id: 12, no: "DH-12", po: null, sale_name: "Hà" }],
  dong: [dongIn(11), dongIn(12)],
});

const onDong = vi.fn();
async function moHopIn() {
  render(<NganPhieu id={7} eventTick={0} onDong={onDong} onDoi={() => {}} />);
  await userEvent.click(await screen.findByRole("button", { name: "In phiếu" }));
}

beforeEach(() => {
  quyen.tien = true;
  onDong.mockReset();
  goi.chiTiet.mockReset().mockImplementation(async () => chiTietMau(quyen.tien));
  goi.soKho.mockReset().mockResolvedValue([]);
  goi.nhatKy.mockReset().mockResolvedValue([]);
  goi.duLieuIn.mockReset().mockImplementation(async () => duLieuIn(false));
  goi.daIn.mockReset().mockResolvedValue(undefined);
});

describe("Hộp In phiếu giao", () => {
  it("mở mẫu có giá, nhiều đơn thì tên hàng ghi số đơn; in thì ghi nhật ký mẫu đó", async () => {
    vi.stubGlobal("print", vi.fn());
    await moHopIn();
    expect(await screen.findByRole("heading", { name: "PHIẾU XUẤT KHO BÁN HÀNG" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Hộp giấy (DH-11)" })).toBeInTheDocument();
    // Khách ký tờ này: phải đối được với phiếu giao chứ không chỉ số phiếu kho.
    expect(screen.getByText("Phiếu giao: PGH0007")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Hộp giấy (DH-12)" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "In / Lưu PDF" }));
    expect(goi.daIn).toHaveBeenCalledWith("token-test", 7, "co_gia");
    vi.unstubAllGlobals();
  });

  it("phiếu chọn In không có tiền thì mở sẵn mẫu 02-VT, vẫn đổi được", async () => {
    goi.duLieuIn.mockImplementation(async () => duLieuIn(true));
    await moHopIn();
    expect(await screen.findByRole("heading", { name: "PHIẾU XUẤT KHO" })).toBeInTheDocument();
    expect(screen.getByText("Phiếu giao: PGH0007")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Có giá" }));
    expect(screen.getByRole("heading", { name: "PHIẾU XUẤT KHO BÁN HÀNG" })).toBeInTheDocument();
  });

  it("phiếu có biển số xe thì cả hai mẫu đều in", async () => {
    goi.duLieuIn.mockImplementation(async () => ({ ...duLieuIn(false), bien_so_xe: "29C-555.55" }));
    await moHopIn();
    await screen.findByRole("heading", { name: "PHIẾU XUẤT KHO BÁN HÀNG" });
    expect(screen.getByText("29C-555.55")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Không giá/ }));
    expect(screen.getByRole("heading", { name: "PHIẾU XUẤT KHO" })).toBeInTheDocument();
    expect(screen.getByText("29C-555.55")).toBeInTheDocument();
  });

  it("không có Xem tiền: chỉ mẫu không giá, không có ô chọn mẫu", async () => {
    quyen.tien = false;
    await moHopIn();
    expect(await screen.findByRole("heading", { name: "PHIẾU XUẤT KHO" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Có giá" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Tiền thuế/)).not.toBeInTheDocument();
  });

  it("Esc đóng hộp In, ngăn phiếu vẫn còn", async () => {
    await moHopIn();
    await screen.findByRole("heading", { name: "PHIẾU XUẤT KHO BÁN HÀNG" });
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Xem trước bản in")).not.toBeInTheDocument();
    expect(onDong).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "In phiếu" })).toBeInTheDocument();
  });

  it("điện thoại: tờ in thu nhỏ, bấm Phóng to thì xem đúng cỡ", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {},
    }));
    await moHopIn();
    await userEvent.click(await screen.findByRole("button", { name: "Phóng to" }));
    expect(document.querySelector(".mx.is-to")).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Thu nhỏ" }));
    expect(document.querySelector(".mx.is-to")).toBeNull();
    vi.unstubAllGlobals();
  });
});
