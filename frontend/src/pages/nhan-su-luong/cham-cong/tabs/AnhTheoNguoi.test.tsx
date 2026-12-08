import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const gia = vi.hoisted(() => ({ logs: vi.fn(), locLogs: vi.fn(), anhMau: vi.fn() }));

vi.mock("../../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../../api/client")>()),
  api: { attendance: { logs: gia.logs, locLogs: gia.locLogs, anhMau: gia.anhMau } },
}));

import type { AttendanceLog, ThamSoLoc } from "../../../../api/client";
import { AnhTheoNguoi } from "./AnhTheoNguoi";

const luot = (id: number, them: Partial<AttendanceLog> = {}): AttendanceLog => ({
  id,
  employee_id: 7,
  employee_name: "Nam",
  check_type: "in",
  checked_at: "2026-12-08T00:58:00",
  within_range: true,
  anh_url: `/api/files/cham-cong-anh/7/a${id}.jpg`,
  mat_ket_qua: "dung",
  ...them,
});

// jsdom không có IntersectionObserver: bản giả giữ lại hàm gọi để test tự "cuộn tới đáy".
let cuonToiDay: () => void = () => undefined;
beforeEach(() => {
  cuonToiDay = () => undefined;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(goi: (e: { isIntersecting: boolean }[]) => void) {
        cuonToiDay = () => goi([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {}
    },
  );
  const ds = Array.from({ length: 130 }, (_, i) => luot(i + 1));
  gia.logs.mockImplementation(async (_t: string, loc: ThamSoLoc) => {
    const page = Number(loc.page);
    const size = Number(loc.size);
    return { items: ds.slice((page - 1) * size, page * size), total: ds.length, page, size };
  });
  gia.locLogs.mockResolvedValue([
    { id: 7, ten: "Nam", so: 130 },
    { id: 8, ten: "Bình", so: 4 },
  ]);
  gia.anhMau.mockResolvedValue({ anh_url: null, updated_at: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const dung = () =>
  render(<AnhTheoNguoi token="t" employeeId={7} tenNguoi="Nam" thang="2026-12" onQuayLai={() => undefined} />);
// Tìm theo lớp: dò theo vai trên hơn trăm nút trong jsdom mất cả chục giây, dễ quá giờ trên CI.
const oAnh = () => document.querySelectorAll('.cc-luoi-anh__o[aria-label^="Xem ảnh"]');
/** Cuộn cho tới khi đủ `n` ô: máy chậm thì lần cuộn đầu có thể tới trước lúc màn gắn xong bộ dò đáy. */
const cuonDen = (n: number) =>
  waitFor(() => {
    if (oAnh().length < n) cuonToiDay();
    expect(oAnh()).toHaveLength(n);
  }, { timeout: 5000 });

describe("lưới ảnh một tháng của một người", () => {
  it("nạp thêm theo trang khi cuộn tới đáy, tới hết thì thôi", async () => {
    dung();
    await waitFor(() => expect(oAnh()).toHaveLength(60));
    expect(gia.logs.mock.calls[0][1]).toMatchObject({ employee_id: 7, page: 1, size: 60 });
    await cuonDen(130);
    expect(gia.logs.mock.calls.map((c) => c[1].page)).toEqual([1, 2, 3]);
    const soLan = gia.logs.mock.calls.length;
    act(() => cuonToiDay());
    expect(gia.logs.mock.calls.length).toBe(soLan);
    const img = document.querySelector(".cc-luoi-anh img") as HTMLImageElement;
    expect(img.getAttribute("src")).toContain("?w=160");
    expect(img.getAttribute("loading")).toBe("lazy");
  });

  it("đổi tháng thì tải lại từ trang 1 đúng khoảng ngày", async () => {
    dung();
    await waitFor(() => expect(oAnh()).toHaveLength(60));
    fireEvent.click(screen.getByRole("button", { name: /Chọn tháng/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tháng 11" }));
    await waitFor(() =>
      expect(gia.logs.mock.calls.at(-1)![1]).toMatchObject({
        tu_ngay: "2026-11-01", den_ngay: "2026-11-30", page: 1,
      }),
    );
  });

  it("đổi người thì tải lại ảnh của người mới", async () => {
    dung();
    await waitFor(() => expect(oAnh()).toHaveLength(60));
    fireEvent.click(screen.getByRole("button", { name: "Nhân viên" }));
    fireEvent.mouseDown(await screen.findByRole("option", { name: /Bình/ }));
    await waitFor(() => expect(gia.logs.mock.calls.at(-1)![1]).toMatchObject({ employee_id: 8, page: 1 }));
  });
});

describe("xem theo người: so với ảnh mẫu", () => {
  const baLuot = () => {
    const ds = [
      luot(1, { mat_ket_qua: "khong_dung" }),
      luot(2),
      luot(3, { checked_at: "2026-12-07T00:58:00", mat_ket_qua: "khong_ro" }),
    ];
    gia.logs.mockImplementation(async (_t: string, loc: ThamSoLoc) => ({
      items: ds, total: ds.length, page: Number(loc.page), size: Number(loc.size),
    }));
  };

  it("ảnh mẫu đứng ở đầu, ảnh gom theo ngày, lượt có nhãn mang viền đúng màu chip", async () => {
    baLuot();
    gia.anhMau.mockResolvedValue({ anh_url: "/api/files/cham-cong-mau/7/m.jpg", updated_at: null });
    dung();
    await waitFor(() => expect(oAnh()).toHaveLength(3));
    const mau = await screen.findByRole("img", { name: "Ảnh mẫu" });
    expect(mau.getAttribute("src")).toContain("cham-cong-mau/7/m.jpg");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Thứ Ba 08/12/2026", "Thứ Hai 07/12/2026",
    ]);
    expect(Array.from(oAnh()).map((e) => e.className.match(/co-nhan--\w+/)?.[0] ?? "")).toEqual([
      "co-nhan--cam", "", "co-nhan--vang",
    ]);
  });

  it("chưa có ảnh mẫu thì ghi rõ", async () => {
    dung();
    expect(await screen.findByText("Chưa có ảnh mẫu")).toBeInTheDocument();
  });

  it("tích Chỉ lượt có nhãn thì máy chủ lọc đủ bốn nhãn, từ trang 1", async () => {
    dung();
    await waitFor(() => expect(oAnh()).toHaveLength(60));
    expect(gia.logs.mock.calls.at(-1)![1].nhan).toBeUndefined();
    gia.logs.mockResolvedValue({ items: [], total: 0, page: 1, size: 60 });
    fireEvent.click(screen.getByRole("checkbox", { name: "Chỉ lượt có nhãn" }));
    await waitFor(() =>
      expect(gia.logs.mock.calls.at(-1)![1]).toMatchObject({
        nhan: ["khong_dung", "khong_ro", "khong_anh", "da_bo"], page: 1,
      }),
    );
    expect(await screen.findByText("Tháng này không có lượt nào mang nhãn.")).toBeInTheDocument();
  });
});
