import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, type SanPhamTaiBanGoiY as GoiY } from "../api/client";
import { PermissionsProvider, buildCapabilities, type PhanHe } from "../auth/permissions";
import { SanPhamTaiBanGoiY } from "./SanPhamTaiBanGoiY";

const cuaMinh: GoiY = { id: 1, ma: "TP-00012", ten: "Hộp quà Tết", don_vi: "cái", so_thanh_phan: 2, tai_ban_luc: null };
const cuaKhac: GoiY = {
  id: 2, ma: "TP-00391", ten: "Thiệp chúc mừng năm mới bìa cứng", don_vi: "cái", so_thanh_phan: 1,
  tai_ban_luc: null, cua_khach_khac: true, khach_ten: "Công ty TNHH Thương mại Dịch vụ An Phát",
};

describe("SanPhamTaiBanGoiY", () => {
  afterEach(() => vi.restoreAllMocks());

  it("hàng khách khác: tên khách xuống dòng riêng dưới tên sản phẩm, cột mã chỉ còn mã", async () => {
    vi.spyOn(api.phieuTinhGia, "timSanPhamTaiBan").mockImplementation(
      async (_t, _k, _q, _n, khachKhac) => (khachKhac ? [cuaKhac] : [cuaMinh]),
    );
    // Cờ chép hàng khách khác mặc định tắt (chỉ In Hà Phương bật) ⇒ bật bằng tập tắt rỗng.
    render(
      <PermissionsProvider caps={buildCapabilities([])} phanHeTat={new Set<PhanHe>()}>
        <SanPhamTaiBanGoiY token="t" customerId={4} value="th" onChange={() => {}} onChon={() => {}} />
      </PermissionsProvider>,
    );
    await userEvent.click(screen.getByRole("textbox", { name: "Tên sản phẩm" }));
    const dong = await screen.findByRole("option", { name: /Thiệp chúc mừng/ });
    const ten = dong.querySelector(".kho-combo__name");
    const khach = dong.querySelector(".kho-combo__khach");
    const ma = dong.querySelector(".kho-combo__code");
    expect(ten?.textContent).toBe("Thiệp chúc mừng năm mới bìa cứng");
    expect(khach?.textContent).toBe("Công ty TNHH Thương mại Dịch vụ An Phát");
    expect(ma?.textContent).toBe("TP-00391");
    // Tên và tên khách cùng một khối co giãn; mã đứng riêng.
    expect(ten?.parentElement).toBe(khach?.parentElement);
    expect(ma?.parentElement).toBe(dong);
    const minh = screen.getByRole("option", { name: /Hộp quà Tết/ });
    expect(minh.querySelector(".kho-combo__khach")).toBeNull();
  });
});
