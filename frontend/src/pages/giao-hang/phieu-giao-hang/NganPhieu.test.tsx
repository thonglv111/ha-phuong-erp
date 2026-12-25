/** Ngăn xem phiếu: dải bốn ô, nhóm theo đơn, lý do chưa lập hóa đơn, nút theo quyền, ẩn tiền, tick lên xe. */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { chiTietMau } from "./mauPhieuGiao";

const goi = vi.hoisted(() => ({ chiTiet: vi.fn(), soKho: vi.fn(), nhatKy: vi.fn(), lenXe: vi.fn() }));
const quyen = vi.hoisted(() => ({ tien: true, lapHd: true }));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test", user: { id: 2 } }) }));
vi.mock("../../../auth/permissions", async (goc) => ({
  ...(await goc<typeof import("../../../auth/permissions")>()),
  useCan: () => (m: string, viec: string) =>
    (viec !== "view_cost" || quyen.tien) && (m !== "hoa_don_ban" || quyen.lapHd),
}));
vi.mock("../../../api/phieuGiaoHang", () => ({ phieuGiaoHangApi: goi }));

import { NganPhieu } from "./NganPhieu";

const giaDienThoai = () => vi.stubGlobal("matchMedia", (q: string) => ({
  matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {},
}));
const mo = () => render(<NganPhieu id={7} eventTick={0} onDong={() => {}} onDoi={() => {}} />);

beforeEach(() => {
  quyen.tien = true;
  quyen.lapHd = true;
  goi.chiTiet.mockReset().mockImplementation(async () => chiTietMau(quyen.tien));
  goi.soKho.mockReset().mockResolvedValue([{
    voucher_id: 5, phieu_ma: "PXK-1", loai: "XUAT", ngay: "2026-12-20", order_id: 11, order_no: "DH-11",
    ten: "Hộp giấy 11", dvt: "hộp", so_luong: 10,
  }]);
  goi.nhatKy.mockReset().mockResolvedValue([{ luc: "2026-12-20T02:00:00", nguoi: "Lan", noi_dung: "Lập phiếu" }]);
  goi.lenXe.mockReset().mockImplementation(async () => chiTietMau());
});
afterEach(() => vi.unstubAllGlobals());

describe("NganPhieu", () => {
  it("dải bốn ô, hàng nhóm theo đơn, câu chưa lập được, nút In phiếu và Lập hóa đơn, ba tab", async () => {
    mo();
    expect(await screen.findByRole("group", { name: "Thu tiền" })).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Hóa đơn" })).getByText("Chưa lập")).toBeInTheDocument();
    expect(screen.getByText("Kho chưa xuất xong hàng của đơn này.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "In phiếu" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lập hóa đơn" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sửa|Khách trả|Phiếu mới/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Hàng giao2", "Sổ kho1", "Nhật ký1"]);
    await userEvent.click(screen.getByRole("tab", { name: /Sổ kho/ }));
    expect(screen.getByRole("button", { name: "PXK-1" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /Nhật ký/ }));
    expect(screen.getByText("Lập phiếu")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /Hàng giao/ }));
  });

  it("thanh tiến độ vẽ từ số đã có; đã trả hết thì không thêm cờ Có hàng trả", async () => {
    goi.chiTiet.mockImplementation(async () => ({ ...chiTietMau(), trang_thai_hien: "da_tra_hang", co_hang_tra: true }));
    mo();
    expect(await screen.findByRole("progressbar", { name: "Tiến độ giao hàng" })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByRole("progressbar", { name: "Tiến độ hóa đơn" })).toHaveAttribute("aria-valuenow", "0");
    expect(screen.queryByText("Có hàng trả")).not.toBeInTheDocument();
  });

  it("phiếu Nháp hoặc Bị trả lại có nút Sửa phiếu; phiếu đã gửi kho thì không", async () => {
    const onSua = vi.fn();
    goi.chiTiet.mockImplementation(async () => ({ ...chiTietMau(), trang_thai: "bi_tra_lai" }));
    const { unmount } = render(<NganPhieu id={7} eventTick={0} onDong={() => {}} onDoi={() => {}} onSua={onSua} />);
    await userEvent.click(await screen.findByRole("button", { name: "Sửa phiếu" }));
    expect(onSua).toHaveBeenCalledWith(7);
    unmount();
    goi.chiTiet.mockImplementation(async () => chiTietMau());
    render(<NganPhieu id={7} eventTick={0} onDong={() => {}} onDoi={() => {}} onSua={onSua} />);
    await screen.findByRole("tab", { name: /Hàng giao/ });
    expect(screen.queryByRole("button", { name: "Sửa phiếu" })).not.toBeInTheDocument();
  });

  it("không có Xem tiền: chỉ hai ô, không cột tiền, không dòng tổng", async () => {
    quyen.tien = false;
    quyen.lapHd = false;
    mo();
    expect(await screen.findByRole("group", { name: "Giao hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Hóa đơn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Thu tiền" })).not.toBeInTheDocument();
    for (const chu of ["Đơn giá", "Thành tiền", "Tiền hàng, chưa gồm thuế", "20.000", "10.000"]) {
      expect(screen.queryByText(chu)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Lập hóa đơn" })).not.toBeInTheDocument();
  });

  it("điện thoại: kho chưa xuất hàng thì không có ô Đã lên xe", async () => {
    giaDienThoai();
    goi.chiTiet.mockImplementation(async () => ({ ...chiTietMau(), trang_thai_hien: "cho_kho" }));
    mo();
    expect(await screen.findByText("Hộp giấy 11")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Đã lên xe/ })).not.toBeInTheDocument();
  });

  it("điện thoại: tick một món đã lên xe thì gửi đúng dòng", async () => {
    giaDienThoai();
    mo();
    await userEvent.click(await screen.findByRole("checkbox", { name: "Đã lên xe Hộp giấy 11" }));
    expect(goi.lenXe).toHaveBeenCalledWith("token-test", 7, 100, true);
  });
});
