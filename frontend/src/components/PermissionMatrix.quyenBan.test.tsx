// Ma trận quyền ở In Hà Phương (24/12/2026): ô nhắc của bán hàng thương mại nằm ở hai dòng thương mại, và dòng
// Đơn mua hàng của Kế toán ẩn khi bản cài không duyệt đơn mua.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ModuleDef } from "../api/client";
import { defaultMatrix, PermissionMatrix } from "./PermissionMatrix";

let tatDs: string[] = [];
vi.mock("../auth/permissions", async (goc) => ({
  ...(await goc<typeof import("../auth/permissions")>()),
  useTat: () => (ten: string) => tatDs.includes(ten),
}));

const MODULES = [
  ["khach_hang", "Khách hàng"], ["bao_gia_thuong_mai", "Báo giá thương mại"],
  ["don_ban_thuong_mai", "Đơn hàng thương mại"], ["don_hang_ban", "Đơn hàng sản xuất"],
  ["hang_thuong_mai", "Hàng thương mại"], ["kho", "Yêu cầu nhập xuất"],
  ["phieu_chi", "Phiếu chi"], ["ke_toan", "Đơn mua hàng"],
].map(([key, label]) => ({ key, label })) as ModuleDef[];

function dung(moKhoa: string[] = []) {
  const onToggle = vi.fn();
  const matrix = defaultMatrix(MODULES).map((r) => (
    moKhoa.includes(r.module_key) ? { ...r, can_read: true } : r));
  render(<PermissionMatrix modules={MODULES} matrix={matrix} onToggle={onToggle} onScope={vi.fn()} />);
  return onToggle;
}

/** Các công tắc chi tiết của một dòng (bấm chip "chi tiết" của đúng dòng đó). */
function oChiTiet(tenDong: string): string[] {
  const dong = screen.getByText(tenDong, { selector: ".rdx-perm__mod" }).closest(".rdx-perm__row")!;
  fireEvent.click(dong.querySelector<HTMLButtonElement>(".rdx-perm__fine-toggle, button[aria-expanded]")!);
  return [...document.querySelectorAll(".rdx-perm__fine-chung")].map((x) => x.textContent ?? "");
}

afterEach(() => { cleanup(); tatDs = []; });

describe("Ma trận quyền: bán hàng thương mại", () => {
  it("dòng Đơn hàng thương mại có đủ ba ô nhắc", () => {
    dung(["don_ban_thuong_mai"]);
    expect(oChiTiet("Đơn hàng thương mại")).toEqual(["chung ô Khách hàng", "chung ô Hàng thương mại", "chung ô Kho"]);
  });

  it("dòng Báo giá thương mại nhắc khách và hàng thương mại", () => {
    dung(["bao_gia_thuong_mai"]);
    expect(oChiTiet("Báo giá thương mại")).toEqual(
      ["chung ô Khách hàng", "chung ô Hàng thương mại", "chung ô Đơn hàng thương mại"]);
  });

  it("dòng Đơn hàng sản xuất chỉ còn ô Trả lại cọc", () => {
    dung(["don_hang_ban"]);
    expect(oChiTiet("Đơn hàng sản xuất")).toEqual(["chung ô Phiếu chi"]);
  });
});

describe("Ma trận quyền: dòng Đơn mua hàng của Kế toán", () => {
  it("dòng đã bỏ khỏi ma trận, bật hay tắt duyệt đơn mua đều không có", () => {
    dung(["ke_toan", "phieu_chi"]);
    expect(screen.queryByText("Đơn mua hàng", { selector: ".rdx-perm__mod" })).toBeNull();
    cleanup();
    tatDs = ["duyet_don_mua"];
    dung(["ke_toan", "phieu_chi"]);
    expect(screen.queryByText("Đơn mua hàng", { selector: ".rdx-perm__mod" })).toBeNull();
    expect(screen.queryByText("Phiếu chi", { selector: ".rdx-perm__mod" })).not.toBeNull();
  });
});
