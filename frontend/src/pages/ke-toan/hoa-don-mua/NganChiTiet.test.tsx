/** Ngăn chi tiết Hóa đơn mua: xoá file đính kèm phải hỏi lại trước khi gọi máy chủ; Hủy hóa đơn nằm trong menu
 *  Thao tác khác. */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { hoaDonMuaMau } from "./mauHoaDonMua";

const goi = vi.hoisted(() => ({ chiTiet: vi.fn(), xoaDinhKem: vi.fn(), huy: vi.fn() }));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test" }) }));
vi.mock("../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../api/client")>()),
  api: { hoaDonMua: goi },
}));

import { NganChiTiet } from "./NganChiTiet";

const FILE = {
  id: 3, file_name: "hoa-don-0004571.pdf", file_url: "/files/x.pdf", file_type: "application/pdf",
  uploaded_by_name: null, uploaded_at: null,
};

beforeEach(() => {
  Object.values(goi).forEach((f) => f.mockReset());
});

describe("NganChiTiet hóa đơn mua", () => {
  it("M1: bấm xoá file thì hỏi lại, chỉ gọi máy chủ sau khi xác nhận", async () => {
    const u = userEvent.setup();
    const hd = hoaDonMuaMau({ id: 4, files: [FILE] });
    goi.chiTiet.mockResolvedValue(hd);
    goi.xoaDinhKem.mockResolvedValue({ ...hd, files: [] });
    render(
      <NganChiTiet dau={hd} eventTick={0} quyen={{ sua: true, huy: true }} onDong={vi.fn()} onDoi={vi.fn()} onSua={vi.fn()} />,
    );
    await u.click(await screen.findByRole("tab", { name: /Đối chiếu và file/ }));
    await u.click(await screen.findByRole("button", { name: `Xoá ${FILE.file_name}` }));
    expect(await screen.findByText(`Xoá file ${FILE.file_name}?`)).toBeInTheDocument();
    expect(goi.xoaDinhKem).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Xoá file" }));
    await waitFor(() => expect(goi.xoaDinhKem).toHaveBeenCalledWith("token-test", 4, 3));
  });

  it("M1: chọn Hủy trong hộp hỏi thì không xoá file", async () => {
    const u = userEvent.setup();
    const hd = hoaDonMuaMau({ id: 4, files: [FILE] });
    goi.chiTiet.mockResolvedValue(hd);
    render(
      <NganChiTiet dau={hd} eventTick={0} quyen={{ sua: true, huy: true }} onDong={vi.fn()} onDoi={vi.fn()} onSua={vi.fn()} />,
    );
    await u.click(await screen.findByRole("tab", { name: /Đối chiếu và file/ }));
    await u.click(await screen.findByRole("button", { name: `Xoá ${FILE.file_name}` }));
    await u.click(await screen.findByRole("button", { name: "Hủy" }));
    expect(goi.xoaDinhKem).not.toHaveBeenCalled();
  });

  it("Hủy hóa đơn nằm trong menu Thao tác khác", async () => {
    const u = userEvent.setup();
    const hd = hoaDonMuaMau({ id: 4 });
    goi.chiTiet.mockResolvedValue(hd);
    render(
      <NganChiTiet dau={hd} eventTick={0} quyen={{ sua: true, huy: true }} onDong={vi.fn()} onDoi={vi.fn()} onSua={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
    await u.click(screen.getByRole("button", { name: "Thao tác khác" }));
    await u.click(screen.getByRole("menuitem", { name: /Hủy hóa đơn/ }));
    expect(await screen.findByLabelText(/Hủy hóa đơn|Hủy phiếu/)).toBeInTheDocument();
  });
});
