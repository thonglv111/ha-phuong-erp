/** Ba hộp sửa sai của ngăn chi tiết Hóa đơn bán: Điều chỉnh gửi đúng thân (mỗi dòng đúng một trong
 *  qty / tien_truoc_thue, dương hoặc âm), Thay thế gom dòng các gốc, Sửa chỉ gửi `lines` khi dòng đổi. */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { HoaDonBanDong } from "../../../api/client";
import { homNayVN } from "../../../utils/ky";
import { dongDaDoi, dongSuaTuDong, soCoDau, thanDieuChinh, dongDieuChinhMoi } from "./dongChungTu";
import { hoaDonMau } from "./mauHoaDonBan";

const goi = vi.hoisted(() => ({ dieuChinh: vi.fn(), thayThe: vi.fn(), sua: vi.fn(), danhSach: vi.fn(), chiTiet: vi.fn() }));

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: "token-test" }) }));
vi.mock("../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../api/client")>()),
  api: { hoaDonBan: goi },
}));

import { HopDieuChinh, HopThayThe, KhungSuaChungTu } from "./HopSuaSai";

const dong = (ph: Partial<HoaDonBanDong>): HoaDonBanDong => ({
  id: 1, kind: "hang", order_id: 40, order_code: "DH-0412", order_line_id: 9, mo_ta_hang: "Hộp carton 3 lớp",
  delivery_trip_id: 5, luot_xuat_tm_id: null, luot_ma: "GH-0005", goc_line_id: null, dien_giai: null, qty: 100,
  don_gia: 100_000, vat_pct: 10, tien_truoc_thue: 10_000_000, tien_thue: 1_000_000, thanh_tien: 11_000_000,
  chiet_khau: 0, ke_gia: 0, ...ph,
});

const HANG = dong({});
const KHAC = dong({
  id: 2, kind: "khac", order_line_id: null, mo_ta_hang: null, delivery_trip_id: null, luot_ma: null, qty: null,
  don_gia: null, dien_giai: "Cước giao hàng", tien_truoc_thue: 200_000, tien_thue: 20_000,
});
const HD = hoaDonMau({ lines: [HANG, KHAC] });

beforeEach(() => {
  Object.values(goi).forEach((f) => f.mockReset());
  goi.danhSach.mockResolvedValue({ items: [], total: 0, page: 1, size: 100, facets: {} });
});

describe("dongChungTu", () => {
  it("soCoDau nhận số âm và dương, từ chối 0 và chữ rỗng", () => {
    expect(soCoDau("-12")).toBe(-12);
    expect(soCoDau("30")).toBe(30);
    expect(soCoDau("0")).toBeNull();
    expect(soCoDau("-")).toBeNull();
  });

  it("thanDieuChinh: chỉ dòng đã nhập, mỗi dòng đúng một trong qty hoặc tien_truoc_thue", () => {
    const a = { ...dongDieuChinhMoi(HANG), qty: "-10", dien_giai: " trả hàng " };
    const b = { ...dongDieuChinhMoi(KHAC), tien: "-50000" };
    const c = dongDieuChinhMoi(dong({ id: 3 }));
    expect(thanDieuChinh([a, b, c], { ngay_chung_tu: "2026-12-04" })).toStrictEqual({
      ngay_chung_tu: "2026-12-04",
      lines: [
        { goc_line_id: 1, qty: -10, dien_giai: "trả hàng" },
        { goc_line_id: 2, tien_truoc_thue: -50000, dien_giai: null },
      ],
    });
  });

  it("dongDaDoi: dòng chưa gõ gì thì không đổi, đổi số lượng thì đổi", () => {
    const ds = [HANG, KHAC].map((l) => dongSuaTuDong(l, null));
    expect(dongDaDoi(ds, [HANG, KHAC])).toBe(false);
    expect(dongDaDoi([{ ...ds[0], qty: "90" }, ds[1]], [HANG, KHAC])).toBe(true);
    expect(dongDaDoi([ds[0]], [HANG, KHAC])).toBe(true);
  });
});

describe("HopDieuChinh", () => {
  it("nhập số lượng âm ở một dòng, tiền âm ở dòng khác: gửi đúng thân và chuyển chứng từ mới ra ngoài", async () => {
    const u = userEvent.setup();
    const moi = hoaDonMau({ id: 9, loai: "dieu_chinh" });
    goi.dieuChinh.mockResolvedValue(moi);
    const onXong = vi.fn();
    render(<HopDieuChinh hd={HD} token="token-test" onXong={onXong} onDong={() => {}} />);
    await u.type(screen.getByRole("textbox", { name: "Số lượng điều chỉnh Hộp carton 3 lớp" }), "-10");
    await u.type(screen.getByRole("textbox", { name: "Diễn giải điều chỉnh Hộp carton 3 lớp" }), "Khách trả hàng");
    await u.type(screen.getByRole("textbox", { name: "Tiền điều chỉnh Cước giao hàng" }), "-50000");
    // Dòng đã nhập số lượng thì ô tiền của dòng đó khoá (đúng một trong hai).
    expect(screen.getByRole("textbox", { name: "Tiền điều chỉnh Hộp carton 3 lớp" })).toBeDisabled();
    await u.click(screen.getByRole("button", { name: "Ghi chứng từ điều chỉnh" }));
    await waitFor(() => expect(goi.dieuChinh).toHaveBeenCalledTimes(1));
    expect(goi.dieuChinh).toHaveBeenCalledWith("token-test", {
      ngay_chung_tu: homNayVN(),
      invoice_symbol: null,
      invoice_number: null,
      invoice_date: null,
      ghi_chu: null,
      lines: [
        { goc_line_id: 1, qty: -10, dien_giai: "Khách trả hàng" },
        { goc_line_id: 2, tien_truoc_thue: -50000, dien_giai: null },
      ],
    });
    expect(onXong).toHaveBeenCalledWith(moi);
  });

  it("chưa nhập dòng nào thì không gọi máy chủ, hiện câu nhắc", async () => {
    render(<HopDieuChinh hd={HD} token="token-test" onXong={() => {}} onDong={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Ghi chứng từ điều chỉnh" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ít nhất một dòng");
    expect(goi.dieuChinh).not.toHaveBeenCalled();
  });

  it("lỗi 409 của máy chủ hiện nguyên câu trong hộp", async () => {
    const { ApiError } = await import("../../../api/client");
    goi.dieuChinh.mockRejectedValue(new ApiError("Chứng từ gốc đã bị thay thế.", 409));
    render(<HopDieuChinh hd={HD} token="token-test" onXong={() => {}} onDong={() => {}} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Số lượng điều chỉnh Hộp carton 3 lớp" }), "5");
    await userEvent.click(screen.getByRole("button", { name: "Ghi chứng từ điều chỉnh" }));
    expect(await screen.findByText("Chứng từ gốc đã bị thay thế.")).toBeInTheDocument();
  });
});

describe("HopThayThe", () => {
  it("điền sẵn dòng của gốc, gửi goc_ids và dòng đã sửa số lượng", async () => {
    const u = userEvent.setup();
    goi.thayThe.mockResolvedValue(hoaDonMau({ id: 10, loai: "thay_the" }));
    render(<HopThayThe hd={HD} token="token-test" onXong={() => {}} onDong={() => {}} />);
    const sl = screen.getByRole("textbox", { name: "Số lượng Hộp carton 3 lớp GH-0005" });
    expect(sl).toHaveValue("100");
    await u.clear(sl);
    await u.type(sl, "90");
    await u.type(screen.getByLabelText("Số hóa đơn mới (để trống được)"), "0009999");
    await u.type(screen.getByLabelText("Ký hiệu hóa đơn mới (để trống được)"), "C26TAB");
    await u.click(screen.getByRole("button", { name: "Ghi chứng từ thay thế" }));
    await waitFor(() => expect(goi.thayThe).toHaveBeenCalledTimes(1));
    const body = goi.thayThe.mock.calls[0][1];
    expect(body).toMatchObject({ goc_ids: [1], invoice_number: "0009999", invoice_symbol: "C26TAB" });
    expect(body.lines).toStrictEqual([
      { kind: "hang", order_id: 40, order_line_id: 9, delivery_trip_id: 5, luot_xuat_tm_id: null, qty: 90, don_gia: 100_000 },
      { kind: "khac", order_id: 40, dien_giai: "Cước giao hàng", tien_truoc_thue: 200_000, vat_pct: 10 },
    ]);
  });

  it("C1: ghi lỗi thì con trỏ nhảy tới ô sai đầu tiên (dòng hàng trước, rồi ký hiệu/số)", async () => {
    const u = userEvent.setup();
    render(<HopThayThe hd={HD} token="token-test" onXong={() => {}} onDong={() => {}} />);
    // Chỉ điền số hóa đơn, thiếu ký hiệu: lỗi nằm ở ô ký hiệu.
    await u.type(screen.getByLabelText("Số hóa đơn mới (để trống được)"), "0009999");
    await u.click(screen.getByRole("button", { name: "Ghi chứng từ thay thế" }));
    await waitFor(() => expect(screen.getByLabelText("Ký hiệu hóa đơn mới (để trống được)")).toHaveFocus());
    expect(goi.thayThe).not.toHaveBeenCalled();
    // Thêm một dòng hàng lỗi (số lượng rỗng): lần ghi sau nhảy lên dòng đó, đứng trước ô ký hiệu.
    const sl = screen.getByRole("textbox", { name: "Số lượng Hộp carton 3 lớp GH-0005" });
    await u.clear(sl);
    await u.click(screen.getByRole("button", { name: "Ghi chứng từ thay thế" }));
    await waitFor(() => expect(sl).toHaveFocus());
  });
});

describe("KhungSuaChungTu", () => {
  it("không đổi dòng thì PATCH không gửi lines", async () => {
    goi.sua.mockResolvedValue(HD);
    render(<KhungSuaChungTu hd={HD} token="token-test" choSuaDong onXong={() => {}} onDong={() => {}} />);
    await userEvent.type(screen.getByLabelText("Ghi chú"), "đã kiểm");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(goi.sua).toHaveBeenCalledTimes(1));
    expect(goi.sua.mock.calls[0][2]).not.toHaveProperty("lines");
  });

  it("đổi số lượng thì PATCH gửi lines; đã có phiếu thu (choSuaDong=false) thì không hiện bảng dòng", async () => {
    goi.sua.mockResolvedValue(HD);
    const { unmount } = render(<KhungSuaChungTu hd={HD} token="token-test" choSuaDong onXong={() => {}} onDong={() => {}} />);
    const sl = screen.getByRole("textbox", { name: "Số lượng Hộp carton 3 lớp GH-0005" });
    await userEvent.clear(sl);
    await userEvent.type(sl, "80");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(goi.sua).toHaveBeenCalledTimes(1));
    expect(goi.sua.mock.calls[0][2].lines[0]).toMatchObject({ kind: "hang", qty: 80, don_gia: 100_000 });
    unmount();
    render(<KhungSuaChungTu hd={HD} token="token-test" choSuaDong={false} onXong={() => {}} onDong={() => {}} />);
    expect(screen.queryByRole("table", { name: "Dòng hàng đang sửa" })).toBeNull();
  });

  it("lỗi 409 hiện nguyên câu", async () => {
    const { ApiError } = await import("../../../api/client");
    goi.sua.mockRejectedValue(new ApiError("Chứng từ đã có phiếu thu, không sửa được dòng.", 409));
    render(<KhungSuaChungTu hd={HD} token="token-test" choSuaDong onXong={() => {}} onDong={() => {}} />);
    const sl = screen.getByRole("textbox", { name: "Số lượng Hộp carton 3 lớp GH-0005" });
    await userEvent.clear(sl);
    await userEvent.type(sl, "80");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Chứng từ đã có phiếu thu, không sửa được dòng.")).toBeInTheDocument();
  });
});
