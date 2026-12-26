import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { thuongMaiApi } from "../../api/thuongMai";
import { TaoDonThuongMai } from "./TaoDonThuongMai";

vi.mock("../../auth/useAuth", () => ({ useAuth: () => ({ token: "t", user: { id: 1 } }) }));
vi.mock("../../auth/permissions", () => ({ useCan: () => () => true, useTat: () => () => false }));
vi.mock("../ke-toan/phieu-thu/shared/taiKhoanNhan", () => ({
  useTaiKhoanNhan: () => ({ taiKhoan: [], dangTai: false, loiTai: null }),
}));
vi.mock("../../components/ChonKhachHang", () => ({
  OChonKhach: ({ onChange }: { onChange: (k: { id: number; name: string }) => void }) => (
    <>
      <button type="button" onClick={() => onChange({ id: 1, name: "Minh An" })}>Khách một</button>
      <button type="button" onClick={() => onChange({ id: 2, name: "Đông Á" })}>Khách hai</button>
    </>
  ),
  OChonLienHe: () => null,
}));
vi.mock("../giao-hang-hp/ChonCachGiao", async (goc) => ({
  ...(await goc<typeof import("../giao-hang-hp/ChonCachGiao")>()),
  ChonCachGiao: ({ value, onChange }: { value: object; onChange: (v: object) => void }) => (
    <>
      <button type="button" onClick={() => onChange({ ...value, loai: "noi_bo", nguoiGiaoId: "3" })}>Đi giao</button>
      <button type="button" onClick={() => onChange({ ...value, loai: "khong_giao" })}>Tự lấy</button>
    </>
  ),
}));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const o = () => screen.queryByRole("textbox", { name: /Địa chỉ giao/ }) as HTMLTextAreaElement | null;
const nut = () => screen.getByRole("button", { name: /chốt/ }) as HTMLButtonElement;

it("địa chỉ giao chỉ hiện khi đi giao, theo khách đến khi người dùng gõ, thiếu thì khóa nút", async () => {
  vi.spyOn(thuongMaiApi, "khoXuat").mockResolvedValue([{ id: 5, ma: "K", ten: "Kho", ghi_so_duoc: true }]);
  vi.spyOn(thuongMaiApi, "noiGiao").mockImplementation(async (_t, id) => ({ dia_chi: id === 1 ? "5 Nguyễn Huệ" : "8 Pasteur" }));
  render(<TaoDonThuongMai onClose={() => {}} onSaved={() => {}} onDoDang={() => {}} />);
  fireEvent.click(screen.getByText("Khách một"));
  expect(o()).toBeNull();
  fireEvent.click(await screen.findByText("Đi giao"));
  await waitFor(() => expect(o()?.value).toBe("5 Nguyễn Huệ"));
  fireEvent.click(screen.getByText("Khách hai"));
  await waitFor(() => expect(o()?.value).toBe("8 Pasteur"));
  fireEvent.change(o()!, { target: { value: "" } });
  expect(nut().disabled).toBe(true);
  expect(screen.getByRole("contentinfo").textContent).toContain("Gõ địa chỉ giao");
  fireEvent.change(o()!, { target: { value: "12 Lê Lợi" } });
  expect(nut().disabled).toBe(false);
  // Đổi cách giao qua lại trên cùng khách: chữ đã gõ còn nguyên.
  fireEvent.click(screen.getByText("Tự lấy"));
  expect(o()).toBeNull();
  expect(nut().disabled).toBe(false);
  fireEvent.click(screen.getByText("Đi giao"));
  await new Promise((r) => setTimeout(r, 20));
  expect(o()?.value).toBe("12 Lê Lợi");
  // Đổi khách: địa chỉ gõ cho khách cũ không theo sang khách mới, kể cả khi đang chọn khách tự lấy.
  fireEvent.click(screen.getByText("Khách một"));
  await waitFor(() => expect(o()?.value).toBe("5 Nguyễn Huệ"));
  fireEvent.change(o()!, { target: { value: "gõ cho Minh An" } });
  fireEvent.click(screen.getByText("Tự lấy"));
  fireEvent.click(screen.getByText("Khách hai"));
  fireEvent.click(screen.getByText("Đi giao"));
  await waitFor(() => expect(o()?.value).toBe("8 Pasteur"));
});
