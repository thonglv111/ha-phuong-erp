// Đang mở một lệnh, bấm lại "Lệnh sản xuất" ở thanh bên thì về danh sách.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KeHoachSXPage } from "./KeHoachSXPage";
import { useVeDanhSach } from "./lenh-san-xuat/useVeDanhSach";

vi.mock("../auth/useAuth", () => ({ useAuth: () => ({ token: null, user: null }) }));
vi.mock("../auth/permissions", () => ({ useCan: () => () => true, useTat: () => () => false }));
vi.mock("./tenDonVi", async (goc) => ({ ...(await goc<object>()), useNapTenDonVi: () => {} }));
vi.mock("./lenh-san-xuat/DanhSachLenh", async (goc) => ({
  ...(await goc<object>()), DanhSachLenh: () => <p>Danh sách lệnh</p>,
}));
vi.mock("./LsxDetailView", () => ({
  LsxDetailView: ({ lsxId, yeuCauVe = 0, onBack }: { lsxId: number; yeuCauVe?: number; onBack: () => void }) => {
    useVeDanhSach(yeuCauVe, onBack);
    return <p>Đang mở lệnh {lsxId}</p>;
  },
}));

afterEach(cleanup);

describe("Lệnh sản xuất · thanh bên", () => {
  it("bấm lại mục khi đang mở một lệnh thì về danh sách; bấm liên kết tới lệnh thì vẫn mở lệnh", () => {
    const h = render(<KeHoachSXPage openLsxId={7} openSeq={1} />);
    expect(screen.getByText("Đang mở lệnh 7")).toBeTruthy();
    h.rerender(<KeHoachSXPage openLsxId={7} openSeq={2} />);
    expect(screen.getByText("Đang mở lệnh 7")).toBeTruthy();
    h.rerender(<KeHoachSXPage openSeq={3} />);
    expect(screen.getByText("Danh sách lệnh")).toBeTruthy();
  });
});
