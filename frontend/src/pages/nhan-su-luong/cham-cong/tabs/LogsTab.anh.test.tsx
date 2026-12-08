import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const gia = vi.hoisted(() => ({
  logs: vi.fn(),
  kpi: vi.fn(),
  locLogs: vi.fn(),
  boLuot: vi.fn(),
  lamAnhMau: vi.fn(),
  anhMau: vi.fn(),
  coQuyen: true,
  batCo: true,
}));

vi.mock("../../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../../api/client")>()),
  api: {
    attendance: {
      logs: gia.logs,
      kpi: gia.kpi,
      locLogs: gia.locLogs,
      boLuot: gia.boLuot,
      lamAnhMau: gia.lamAnhMau,
      anhMau: gia.anhMau,
    },
  },
}));
vi.mock("../../../../auth/useAuth", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("../../../../auth/permissions", () => ({
  useCan: () => (_m: string, a: string) => (a === "view_face" ? gia.coQuyen : true),
  useTat: () => (ten: string) => (ten === "khuon_mat" ? !gia.batCo : true),
}));

import type { AttendanceLog, ThamSoLoc } from "../../../../api/client";
import { LogsTab } from "./LogsTab";
import { homNayVN } from "../../../../utils/ky";

function luot(id: number, them: Partial<AttendanceLog> = {}): AttendanceLog {
  return {
    id,
    employee_id: 7,
    employee_name: `Người ${id}`,
    check_type: "in",
    checked_at: "2026-12-08T00:58:00",
    within_range: true,
    distance_m: 12,
    location_name: "Xưởng",
    anh_url: `/api/files/cham-cong-anh/7/a${id}.jpg`,
    mat_ket_qua: "dung",
    ...them,
  };
}

/** Máy chủ giả: `ds` chia trang theo `page` / `size` như API thật. */
function mayChu(ds: AttendanceLog[], facets: Record<string, number> | null = null) {
  gia.logs.mockImplementation(async (_t: string, loc: ThamSoLoc) => {
    const page = Number(loc.page ?? 1);
    const size = Number(loc.size ?? 50);
    return { items: ds.slice((page - 1) * size, page * size), total: ds.length, page, size, facets };
  });
}

const cotBang = () => screen.getAllByRole("columnheader").map((h) => h.textContent);
const dong = (ten: string) => within(screen.getByRole("table")).getByText(ten).closest("tr") as HTMLElement;
const moAnh = (ten: string) => fireEvent.click(within(dong(ten)).getByRole("button", { name: /Xem ảnh/ }));
const hop = () => screen.getByRole("dialog", { name: "Ảnh chấm công" });

beforeEach(() => {
  gia.coQuyen = true;
  gia.batCo = true;
  gia.kpi.mockResolvedValue(null);
  gia.locLogs.mockResolvedValue([{ id: 7, ten: "Người 1", so: 3 }]);
  gia.anhMau.mockResolvedValue({ anh_url: null, updated_at: null });
  // Màn nhớ bộ lọc trong phiên trang; một tham số trên URL buộc đọc lại từ URL, không mang lọc của bài trước.
  window.history.replaceState(null, "", "/?man=cham-cong&moi=1");
});

afterEach(() => {
  vi.resetAllMocks();
});

describe("Nhật ký chấm công: ẩn hiện theo quyền và cờ", () => {
  it.each([
    ["không có quyền view_face", false, true],
    ["cờ khuon_mat tắt", true, false],
  ])("%s thì bảng như cũ và không gửi lọc nhãn", async (_ten, coQuyen, batCo) => {
    gia.coQuyen = coQuyen;
    gia.batCo = batCo;
    window.history.replaceState(null, "", "/?man=cham-cong&nk_nhan=khong_dung");
    mayChu([luot(1, { mat_ket_qua: "khong_dung", bo_luc: "2026-12-08T02:00:00", bo_ly_do: "Chấm hộ" })]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    expect(cotBang()).toEqual(["Nhân viên", "Loại", "Thời gian", "Điểm chấm công"]);
    expect(screen.queryByText("Đã bỏ")).toBeNull();
    expect(screen.queryByRole("button", { name: /Xem ảnh/ })).toBeNull();
    expect(gia.logs.mock.calls.at(-1)![1]).not.toHaveProperty("nhan");
  });

  it("đủ quyền thì thêm cột Ảnh (thu nhỏ, lười, cỡ cố định) và cột Nhãn", async () => {
    mayChu([luot(1)]);
    const { container } = render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    expect(cotBang()).toEqual(["Ảnh", "Nhân viên", "Loại", "Thời gian", "Điểm chấm công", "Nhãn"]);
    const img = container.querySelector("tbody img") as HTMLImageElement;
    expect(img.getAttribute("src")).toContain("/api/files/cham-cong-anh/7/a1.jpg?w=160");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("width")).toBe("40");
    expect(img.getAttribute("height")).toBe("40");
  });

  it("ảnh tải lỗi thì để ô trống, không hiện hình vỡ", async () => {
    mayChu([luot(1)]);
    const { container } = render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    fireEvent.error(container.querySelector("tbody img")!);
    expect(container.querySelector("tbody img")).toBeNull();
  });
});

describe("chữ của từng nhãn", () => {
  it("đúng từng chữ, kết quả khác không hiện gì", async () => {
    mayChu([
      luot(1, { mat_ket_qua: "khong_dung", mat_giong_ten: "Bình" }),
      luot(2, { mat_ket_qua: "khong_dung" }),
      luot(3, { mat_ket_qua: "khong_ro" }),
      luot(4, { mat_ket_qua: "khong_anh", anh_url: null }),
      luot(5, { bo_luc: "2026-12-08T02:00:00", bo_ly_do: "Chấm hộ" }),
      luot(6, { mat_ket_qua: "cho" }),
      luot(7, { mat_ket_qua: "khong_chac" }),
      luot(8, { mat_ket_qua: "loi" }),
    ]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    const nhan = (ten: string) =>
      Array.from(dong(ten).querySelectorAll(".cc-nhan")).map((e) => e.textContent);
    expect(nhan("Người 1")).toEqual(["Không đúng mặt, giống Bình"]);
    expect(nhan("Người 2")).toEqual(["Không đúng mặt"]);
    expect(nhan("Người 3")).toEqual(["Không rõ mặt"]);
    expect(nhan("Người 4")).toEqual(["Không có ảnh"]);
    expect(nhan("Người 5")).toEqual(["Đã bỏ"]);
    expect(within(dong("Người 5")).getByText("Chấm hộ")).toBeInTheDocument();
    for (const ten of ["Người 6", "Người 7", "Người 8"]) expect(nhan(ten)).toEqual([]);
    // Mỗi nhãn một màu.
    const mau = Array.from(document.querySelectorAll("tbody .cc-nhan")).map((e) => e.className);
    expect(new Set(mau).size).toBe(5);
  });
});

describe("lọc nhãn", () => {
  it("đọc từ URL, gửi mảng `nhan`; bấm thêm nhãn trong thanh lọc thì gửi và ghi lại URL", async () => {
    window.history.replaceState(null, "", "/?man=cham-cong&nk_nhan=khong_dung");
    mayChu([luot(1)]);
    render(<LogsTab token="t" />);
    await waitFor(() => expect(gia.logs.mock.calls.at(-1)![1].nhan).toEqual(["khong_dung"]));

    fireEvent.click(screen.getByRole("button", { name: "Lọc" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Nhãn/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Đã bỏ/ }));
    await waitFor(() => expect(gia.logs.mock.calls.at(-1)![1].nhan).toEqual(["khong_dung", "da_bo"]));
    await waitFor(() => expect(decodeURIComponent(window.location.search)).toContain("nk_nhan=khong_dung,da_bo"));
  });
});

describe("khung xem lớn", () => {
  it("hai ảnh cạnh nhau; chưa có ảnh mẫu thì ghi rõ; lượt không có ảnh thì ô ghi Không có ảnh", async () => {
    mayChu([luot(1), luot(2, { mat_ket_qua: "khong_anh", anh_url: null })]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    expect(await within(hop()).findByText("Chưa có ảnh mẫu")).toBeInTheDocument();
    expect(gia.anhMau).toHaveBeenCalledWith("t", 7);
    expect(within(hop()).getByRole("img", { name: "Ảnh lượt chấm" }).getAttribute("src")).not.toContain("w=160");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(await within(hop()).findByText("Không có ảnh")).toBeInTheDocument();
    expect(within(hop()).getByRole("button", { name: "Dùng làm ảnh mẫu" })).toBeDisabled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Ảnh chấm công" })).toBeNull();
  });

  it("ảnh đã xoá theo hạn thì ô trống", async () => {
    mayChu([luot(1, { anh_url: null, mat_ket_qua: "dung" })]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    await within(hop()).findByText("Chưa có ảnh mẫu");
    expect(within(hop()).queryByText("Không có ảnh")).toBeNull();
    expect(within(hop()).queryByRole("img")).toBeNull();
  });

  it("vừa mở màn đã sang trang 2 thì nhịp chờ của ô tìm không kéo về trang 1", async () => {
    mayChu(Array.from({ length: 52 }, (_, i) => luot(i + 1)));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const xong = () => act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
      render(<LogsTab token="t" />);
      await xong();
      moAnh("Người 50");
      fireEvent.click(within(hop()).getByRole("button", { name: "Lượt sau" }));
      await xong();
      act(() => { vi.advanceTimersByTime(400); });
      await xong();
      expect(gia.logs.mock.calls.at(-1)![1].page).toBe(2);
      expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 51");
    } finally {
      vi.useRealTimers();
    }
  });

  it("trang kế vừa hiện là bấm được mũi tên ngay", async () => {
    mayChu(Array.from({ length: 52 }, (_, i) => luot(i + 1)));
    render(<LogsTab token="t" />);
    await screen.findByText("Người 50");
    moAnh("Người 50");
    let daBam = false;
    const xem = new MutationObserver(() => {
      if (daBam || hop().querySelector("h2")?.textContent !== "Người 51") return;
      daBam = true;
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    });
    xem.observe(document.body, { subtree: true, childList: true, characterData: true });
    fireEvent.click(within(hop()).getByRole("button", { name: "Lượt sau" }));
    await waitFor(() => expect(daBam).toBe(true));
    await waitFor(() => expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 50"));
    xem.disconnect();
  });

  it("mũi tên hết trang thì nạp trang kế, quay lại thì về trang trước", async () => {
    const ds = Array.from({ length: 52 }, (_, i) => luot(i + 1));
    mayChu(ds);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 50");
    moAnh("Người 50");
    expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 50");
    fireEvent.click(within(hop()).getByRole("button", { name: "Lượt sau" }));
    await waitFor(() => expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 51"));
    expect(gia.logs.mock.calls.at(-1)![1].page).toBe(2);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    await waitFor(() => expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 50"));
    expect(gia.logs.mock.calls.at(-1)![1].page).toBe(1);
  });
});

describe("bỏ lượt chấm", () => {
  it("thiếu lý do không gửi; gửi xong cập nhật tại chỗ, không tải lại trang khác", async () => {
    mayChu([luot(1), luot(2)]);
    gia.boLuot.mockResolvedValue(luot(1, { bo_luc: "2026-12-08T02:00:00", bo_ly_do: "Chấm hộ" }));
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    expect(within(hop()).queryByRole("textbox")).toBeNull();
    fireEvent.click(within(hop()).getByRole("button", { name: "Bỏ lượt chấm" }));
    const o = within(hop()).getByRole("textbox", { name: /Lý do/ });
    const gui = within(hop()).getByRole("button", { name: "Xác nhận bỏ" });
    expect(gui).toBeDisabled();
    fireEvent.change(o, { target: { value: "   " } });
    expect(gui).toBeDisabled();
    fireEvent.click(gui);
    expect(gia.boLuot).not.toHaveBeenCalled();
    fireEvent.change(o, { target: { value: " Chấm hộ " } });
    // Đang gõ lý do thì phím mũi tên không nhảy lượt.
    fireEvent.keyDown(o, { key: "ArrowRight" });
    expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 1");
    const soLanTai = gia.logs.mock.calls.length;
    fireEvent.click(gui);
    await waitFor(() => expect(gia.boLuot).toHaveBeenCalledWith("t", 1, "Chấm hộ"));
    expect(await within(hop()).findByText("Đã bỏ")).toBeInTheDocument();
    // Nút vẫn ở nguyên chỗ nhưng khoá: hàng nút không nhảy khi đổi lượt.
    expect(within(hop()).getByRole("button", { name: "Bỏ lượt chấm" })).toBeDisabled();
    expect(within(dong("Người 1")).getByText("Đã bỏ")).toBeInTheDocument();
    expect(gia.logs.mock.calls.length).toBe(soLanTai);
  });

  it("máy chủ từ chối thì giữ lý do và hiện lỗi", async () => {
    mayChu([luot(1)]);
    gia.boLuot.mockRejectedValue(new Error("Kỳ công tháng 12 đã chốt."));
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    fireEvent.click(within(hop()).getByRole("button", { name: "Bỏ lượt chấm" }));
    fireEvent.change(within(hop()).getByRole("textbox"), { target: { value: "Chấm hộ" } });
    fireEvent.click(within(hop()).getByRole("button", { name: "Xác nhận bỏ" }));
    expect(await within(hop()).findByText("Kỳ công tháng 12 đã chốt.")).toBeInTheDocument();
    expect(within(hop()).getByRole("textbox")).toHaveValue("Chấm hộ");
  });
});

describe("dùng làm ảnh mẫu", () => {
  it("hỏi lại một câu rồi mới gửi; hiện ảnh mẫu mới và cảnh báo", async () => {
    mayChu([luot(1, { mat_ket_qua: "khong_dung", mat_giong_ten: "Bình" })]);
    gia.lamAnhMau.mockResolvedValue({
      anh_url: "/api/files/cham-cong-mau/7/m.jpg",
      updated_at: "2026-12-08T02:00:00",
      canh_bao: "Ảnh này đang giống Bình.",
    });
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    fireEvent.click(within(hop()).getByRole("button", { name: "Dùng làm ảnh mẫu" }));
    expect(gia.lamAnhMau).not.toHaveBeenCalled();
    expect(within(hop()).getByText(/sẽ được so lại/)).toBeInTheDocument();
    fireEvent.click(within(hop()).getByRole("button", { name: "Đổi ảnh mẫu" }));
    expect(await within(hop()).findByText("Ảnh này đang giống Bình.")).toBeInTheDocument();
    expect(gia.lamAnhMau).toHaveBeenCalledWith("t", 1);
    expect(within(hop()).getByRole("img", { name: "Ảnh mẫu" }).getAttribute("src")).toContain("cham-cong-mau/7/m.jpg");
    // Đang so lại nên nhãn cũ rụng.
    expect(within(hop()).queryByText("Không đúng mặt, giống Bình")).toBeNull();
  });
});

describe("xem theo người", () => {
  it("mở từ khung lớn: lưới một tháng của người đó, bấm ảnh mở lại khung, quay lại giữ bảng", async () => {
    mayChu([luot(1), luot(2)]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    fireEvent.click(within(hop()).getByRole("button", { name: "Xem theo người" }));
    await waitFor(() =>
      expect(gia.logs.mock.calls.at(-1)![1]).toMatchObject({
        employee_id: 7, tu_ngay: "2026-12-01", den_ngay: "2026-12-31", moc: "cham", page: 1,
      }),
    );
    expect(screen.queryByRole("dialog", { name: "Ảnh chấm công" })).toBeNull();
    const o = await screen.findAllByRole("button", { name: /Xem ảnh/ });
    expect(o).toHaveLength(2);
    fireEvent.click(o[1]);
    expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 2");
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Quay lại nhật ký" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });
});

const DEM = { tat_ca: 12, khong_dung: 2, khong_ro: 1, khong_anh: 3, da_bo: 0 };
const loiTat = () => screen.getByRole("group", { name: "Lối tắt theo nhãn" });
const o = (ten: RegExp) => within(loiTat()).getByRole("button", { name: ten });
const thamSoCuoi = () => gia.logs.mock.calls.at(-1)![1];

describe("lối tắt theo nhãn", () => {
  it("mỗi ô kèm số máy chủ trả; một bấm là lọc, bấm lại là bỏ, ghi URL; số 0 thì khoá", async () => {
    mayChu([luot(1)], DEM);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    expect(Array.from(loiTat().querySelectorAll("button")).map((b) => b.textContent)).toEqual([
      "Hôm nay", "Tất cả12", "Không đúng mặt2", "Không rõ mặt1", "Không có ảnh3", "Đã bỏ0",
    ]);
    expect(o(/Tất cả/)).toHaveAttribute("aria-pressed", "true");
    expect(o(/Đã bỏ/)).toBeDisabled();

    fireEvent.click(o(/Không đúng mặt/));
    await waitFor(() => expect(thamSoCuoi().nhan).toEqual(["khong_dung"]));
    expect(o(/Không đúng mặt/)).toHaveAttribute("aria-pressed", "true");
    expect(decodeURIComponent(window.location.search)).toContain("nk_nhan=khong_dung");

    fireEvent.click(o(/Không rõ mặt/));
    await waitFor(() => expect(thamSoCuoi().nhan).toEqual(["khong_ro"]));
    fireEvent.click(o(/Không rõ mặt/));
    await waitFor(() => expect(thamSoCuoi().nhan).toBeUndefined());

    fireEvent.click(o(/Không có ảnh/));
    await waitFor(() => expect(thamSoCuoi().nhan).toEqual(["khong_anh"]));
    fireEvent.click(o(/Tất cả/));
    await waitFor(() => expect(thamSoCuoi().nhan).toBeUndefined());
  });

  it("ô Hôm nay đặt kỳ đúng ngày hôm nay, bấm lại thì bỏ kỳ", async () => {
    mayChu([luot(1)], DEM);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    const nay = homNayVN();
    fireEvent.click(o(/Hôm nay/));
    await waitFor(() => expect(thamSoCuoi()).toMatchObject({ tu_ngay: nay, den_ngay: nay, moc: "cham", page: 1 }));
    expect(o(/Hôm nay/)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(o(/Hôm nay/));
    await waitFor(() => expect(thamSoCuoi().tu_ngay).toBeUndefined());
  });

  it("không có quyền thì không có hàng lối tắt, bảng vẫn thẻ hoá như cũ", async () => {
    gia.coQuyen = false;
    mayChu([luot(1)]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    expect(screen.queryByRole("group", { name: "Lối tắt theo nhãn" })).toBeNull();
    expect(screen.getByRole("table")).not.toHaveAttribute("data-khong-the");
  });

  it("có quyền thì bảng tự lo bản điện thoại, không đổi thành thẻ", async () => {
    mayChu([luot(1)]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    expect(screen.getByRole("table")).toHaveAttribute("data-khong-the");
  });
});

describe("đầu màn, đang tải và trống", () => {
  it("bốn số một hàng, không còn biểu đồ", async () => {
    gia.kpi.mockResolvedValue({ present_now: 5, missing_out: 1, late_today: 2, pending_requests: 3 });
    mayChu([luot(1)]);
    const { container } = render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    await waitFor(() =>
      expect(Array.from(container.querySelectorAll(".cc-so-nhanh li")).map((e) => e.textContent)).toEqual([
        "5Đang có mặt", "1Quên chấm RA", "2Đi muộn hôm nay", "3YC chờ duyệt",
      ]),
    );
    expect(screen.queryByText("Tỷ lệ chuyên cần hôm nay")).toBeNull();
  });

  it("đang tải vẫn có khung bảng", () => {
    gia.logs.mockReturnValue(new Promise(() => undefined));
    render(<LogsTab token="t" />);
    expect(cotBang()).toContain("Nhân viên");
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
  });

  it("chưa có lượt nào khác với lọc không ra gì", async () => {
    mayChu([]);
    const { unmount } = render(<LogsTab token="t" />);
    expect(await screen.findByText("Chưa có lượt chấm nào.")).toBeInTheDocument();
    unmount();
    window.history.replaceState(null, "", "/?man=cham-cong&nk_nhan=khong_dung");
    render(<LogsTab token="t" />);
    expect(await screen.findByText("Không có lượt nào khớp bộ lọc.")).toBeInTheDocument();
  });

  it("gõ tìm không ra cũng là lọc không ra", async () => {
    mayChu([]);
    render(<LogsTab token="t" />);
    await screen.findByText("Chưa có lượt chấm nào.");
    fireEvent.change(screen.getByPlaceholderText(/Tìm theo tên/), { target: { value: "xyz" } });
    expect(await screen.findByText("Không có lượt nào khớp bộ lọc.")).toBeInTheDocument();
  });

  it("tải lỗi thì nói là lỗi và cho thử lại, không bảo là chưa có", async () => {
    gia.logs.mockRejectedValueOnce(new Error("mất mạng"));
    render(<LogsTab token="t" />);
    expect(await screen.findByText("Không tải được nhật ký.")).toBeInTheDocument();
    expect(screen.queryByText("Chưa có lượt chấm nào.")).toBeNull();
    mayChu([luot(1)]);
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Người 1")).toBeInTheDocument();
  });
});

describe("khung xem lớn: so mặt nhanh", () => {
  it("ghi Lượt chấm kèm giờ và vị trí trong cả danh sách", async () => {
    mayChu(Array.from({ length: 52 }, (_, i) => luot(i + 1)));
    render(<LogsTab token="t" />);
    await screen.findByText("Người 50");
    moAnh("Người 50");
    expect(within(hop()).getByText("Lượt chấm 07:58")).toBeInTheDocument();
    expect(within(hop()).getByText("50 trên 52")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(await within(hop()).findByText("51 trên 52")).toBeInTheDocument();
  });

  it("nạp trước ảnh và ảnh mẫu của lượt kế bên", async () => {
    const daNap: string[] = [];
    vi.stubGlobal("Image", class {
      set src(v: string) { daNap.push(v); }
    });
    gia.anhMau.mockImplementation(async (_t: string, nv: number) => ({
      anh_url: `/api/files/cham-cong-mau/${nv}/m.jpg`, updated_at: null,
    }));
    mayChu([luot(1), luot(2, { employee_id: 8 }), luot(3, { employee_id: 9 })]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 2");
    moAnh("Người 2");
    await waitFor(() => {
      for (const duoi of ["7/a1.jpg", "7/a3.jpg", "cham-cong-mau/7/m.jpg", "cham-cong-mau/9/m.jpg"])
        expect(daNap.some((u) => u.endsWith(duoi))).toBe(true);
    });
    expect(gia.anhMau.mock.calls.map((c) => c[1]).sort()).toEqual([7, 8, 9]);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    // Đã có sẵn nên hiện ngay trong cùng lượt vẽ, không hỏi lại máy chủ.
    expect(within(hop()).getByRole("img", { name: "Ảnh mẫu" }).getAttribute("src")).toContain("cham-cong-mau/9/m.jpg");
    expect(gia.anhMau).toHaveBeenCalledTimes(3);
    vi.unstubAllGlobals();
  });

  it("vuốt ngang chuyển lượt, vuốt dọc thì không", async () => {
    mayChu([luot(1), luot(2)]);
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    const than = hop().querySelector(".cc-xa__than")!;
    const vuot = (x1: number, y1: number, x2: number, y2: number) => {
      fireEvent.touchStart(than, { touches: [{ clientX: x1, clientY: y1 }] });
      fireEvent.touchEnd(than, { changedTouches: [{ clientX: x2, clientY: y2 }] });
    };
    vuot(200, 100, 190, 300);
    expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 1");
    vuot(300, 100, 180, 110);
    expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 2");
    vuot(180, 100, 300, 90);
    expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 1");
  });

  it("hai lý do gợi ý bấm là điền, vẫn sửa được; bỏ xong ở lại đúng lượt đó", async () => {
    mayChu([luot(1), luot(2)]);
    gia.boLuot.mockResolvedValue(luot(1, { bo_luc: "2026-12-08T02:00:00", bo_ly_do: "Người khác chấm hộ" }));
    render(<LogsTab token="t" />);
    await screen.findByText("Người 1");
    moAnh("Người 1");
    fireEvent.click(within(hop()).getByRole("button", { name: "Bỏ lượt chấm" }));
    const chu = within(hop()).getByRole("textbox");
    fireEvent.click(within(hop()).getByRole("button", { name: "Ảnh không phải nhân viên" }));
    expect(chu).toHaveValue("Ảnh không phải nhân viên");
    fireEvent.click(within(hop()).getByRole("button", { name: "Người khác chấm hộ" }));
    expect(chu).toHaveValue("Người khác chấm hộ");
    expect(chu).toHaveFocus();
    fireEvent.change(chu, { target: { value: "Người khác chấm hộ, đã hỏi tổ" } });
    fireEvent.click(within(hop()).getByRole("button", { name: "Xác nhận bỏ" }));
    await within(hop()).findByText("Đã bỏ");
    expect(gia.boLuot).toHaveBeenCalledWith("t", 1, "Người khác chấm hộ, đã hỏi tổ");
    expect(within(hop()).getByRole("heading")).toHaveTextContent("Người 1");
  });
});
