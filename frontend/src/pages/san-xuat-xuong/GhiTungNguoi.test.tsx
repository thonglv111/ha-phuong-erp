// Dải ghi sản lượng TỪNG NGƯỜI (17/12/2026, chỉ In Hà Phương: bật cả `san_xuat_tai_xuong` lẫn `san_luong_tung_nguoi`).
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SxWorkItemChiTiet } from "../../api/client";
import type { BuocXuong, DanhSachNguoiGhi, NguoiGhiXuong } from "../../api/sanXuatXuong";
import { PermissionsProvider, buildCapabilities, type PhanHe } from "../../auth/permissions";
import { PhanCuaBuoc } from "./BuocDangChon";
import { GhiTungNguoi, type KhoNhap, type NhapTungNguoi } from "./GhiTungNguoi";
import { dinhDangSo } from "./tinhTungNguoi";
import type { HanhDongXuong } from "./useHanhDongXuong";

const nguoiGhi = vi.fn();
vi.mock("../../api/sanXuatXuong", () => ({ sxxApi: { nguoiGhi: (...a: unknown[]) => nguoiGhi(...a) } }));
vi.mock("../../auth/useAuth", () => ({ useAuth: () => ({ token: "t" }) }));

const ng = (id: number, ho_ten: string, over: Partial<NguoiGhiXuong> = {}): NguoiGhiXuong => ({
  employee_id: id, ma: `NV${id}`, ho_ten, to_ten: "Tổ cán", san: true, to_khac: false, nghi: null, ...over,
});
const AN = ng(1, "Nguyễn Văn An");
const BINH = ng(2, "Trần Thị Bình");
const EM = ng(3, "Lê Văn Em", { nghi: "Nghỉ phép" });
const HOA = ng(4, "Đỗ Thị Hoa", { san: false, to_khac: true, to_ten: "Tổ dán" });
const DS: DanhSachNguoiGhi = { co_to: true, nguoi: [AN, BINH, HOA, EM] };

const ghi = vi.fn();
const onDaGhi = vi.fn();
function hdGia(): HanhDongXuong {
  return { busy: false, ghiSanLuong: ghi } as unknown as HanhDongXuong;
}

function Man({ conGhi = null, chung = null }: { conGhi?: number | null; chung?: { daGhi: number; keHoach: number | null } | null }) {
  const kho = useState<Record<number, NhapTungNguoi>>({}) as KhoNhap;
  return (
    <GhiTungNguoi congViecId={9} donVi="to_in" donViTinhLenh="cuốn" conGhi={conGhi} chung={chung}
      ngayMacDinh="2026-01-10" hd={hdGia()} khoNhap={kho} onDaGhi={onDaGhi} />
  );
}

const o = (ten: string, cot: "Tốt" | "Hỏng") => screen.getByRole("textbox", { name: `${cot} của ${ten}` });
const nutGhi = () => screen.getByRole("button", { name: /Ghi sản lượng|Đang ghi/ });
const san = async () => { await screen.findByRole("textbox", { name: `Tốt của ${AN.ho_ten}` }); };
const tong = () => screen.getByTestId("sxx-tn-tong").textContent ?? "";

beforeEach(() => {
  ghi.mockReset();
  ghi.mockResolvedValue({ ketQua: [] });
  onDaGhi.mockReset();
  nguoiGhi.mockReset();
  nguoiGhi.mockResolvedValue(DS);
});

describe("chấm nghìn", () => {
  it("chỉ giữ chữ số và một dấu phẩy, tối đa 3 số lẻ", () => {
    expect(dinhDangSo("12500")).toBe("12.500");
    expect(dinhDangSo("12.5")).toBe("125");
    expect(dinhDangSo("0012,34567")).toBe("12,345");
    expect(dinhDangSo("abc")).toBe("");
    expect(dinhDangSo(",5")).toBe("0,5");
  });
});

describe("Ghi sản lượng từng người", () => {
  it("gõ hai người thì Tổng tự cộng, bấm Ghi gửi đúng một lần với đủ hai bộ số", async () => {
    render(<Man conGhi={2000} />);
    await san();
    expect(nutGhi()).toBeDisabled();
    expect(tong()).toContain("Tốt 0");
    await userEvent.type(o(AN.ho_ten, "Tốt"), "400");
    await userEvent.type(o(AN.ho_ten, "Hỏng"), "5");
    await userEvent.type(o(BINH.ho_ten, "Tốt"), "350");
    await userEvent.type(o(BINH.ho_ten, "Hỏng"), "12");
    expect(tong()).toContain("Tốt 750");
    expect(tong()).toContain("Hỏng 17");
    expect(tong()).toContain("Còn ghi được 2.000");
    await userEvent.click(nutGhi());
    await waitFor(() => expect(onDaGhi).toHaveBeenCalledWith("2026-01-10"));
    expect(ghi).toHaveBeenCalledTimes(1);
    expect(ghi).toHaveBeenCalledWith(9, {
      tong: 767, tot: 750, hong: 17, don_vi: "to_in", ghi_chu: null, ngay_lam: "2026-01-10",
      so_luong_nguoi: { 1: 400, 2: 350 }, hong_nguoi: { 1: 5, 2: 12 },
    });
    expect(o(AN.ho_ten, "Tốt")).toHaveValue("");
    expect(o(AN.ho_ten, "Tốt")).toHaveFocus();
  });

  it("số thập phân cộng không lệch và ô tự chấm nghìn", async () => {
    render(<Man />);
    await san();
    await userEvent.type(o(AN.ho_ten, "Tốt"), "0,1");
    await userEvent.type(o(BINH.ho_ten, "Tốt"), "0,2");
    await userEvent.click(nutGhi());
    expect(ghi.mock.calls[0][1]).toMatchObject({ tot: 0.3, tong: 0.3 });
    await userEvent.type(o(AN.ho_ten, "Tốt"), "12500");
    expect(o(AN.ho_ten, "Tốt")).toHaveValue("12.500");
  });

  it("sửa giữa số thì con trỏ không nhảy", async () => {
    render(<Man />);
    await san();
    const oAn = o(AN.ho_ten, "Tốt") as HTMLInputElement;
    await userEvent.type(oAn, "1500");
    await userEvent.type(oAn, "2", { initialSelectionStart: 1, initialSelectionEnd: 1 });
    expect(oAn).toHaveValue("12.500");
    expect(oAn.selectionStart).toBe(2);
  });

  it("vượt trần thì câu đỏ và khoá nút", async () => {
    render(<Man conGhi={100} />);
    await san();
    await userEvent.type(o(AN.ho_ten, "Tốt"), "150");
    expect(screen.getByRole("alert").textContent).toMatch(/^Quá 50 .* so với số còn ghi được \(100 .*\)\.$/);
    expect(nutGhi()).toBeDisabled();
  });

  it("Enter đi xuống cùng cột, người cuối sang Ghi chú, Enter ở Ghi chú thì ghi", async () => {
    render(<Man />);
    await san();
    await userEvent.type(o(AN.ho_ten, "Tốt"), "3{Enter}");
    expect(o(BINH.ho_ten, "Tốt")).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(o(AN.ho_ten, "Tốt")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByRole("textbox", { name: "Ghi chú" })).toHaveFocus();
    expect(ghi).not.toHaveBeenCalled();
    await userEvent.keyboard("tờ 2{Enter}");
    await waitFor(() => expect(ghi).toHaveBeenCalledTimes(1));
    expect(ghi.mock.calls[0][1].ghi_chu).toBe("tờ 2");
  });

  it("Ctrl+Enter ở ô số thì ghi", async () => {
    render(<Man />);
    await san();
    await userEvent.type(o(AN.ho_ten, "Hỏng"), "3{Control>}{Enter}{/Control}");
    await waitFor(() => expect(ghi).toHaveBeenCalledTimes(1));
    expect(ghi.mock.calls[0][1]).toMatchObject({ tot: 0, hong: 3, so_luong_nguoi: { 1: 0 }, hong_nguoi: { 1: 3 } });
  });

  it("người nghỉ không có ô, người tổ khác chưa thêm thì chưa bày", async () => {
    render(<Man />);
    await san();
    expect(screen.queryByRole("textbox", { name: `Tốt của ${EM.ho_ten}` })).toBeNull();
    expect(screen.getByText("Nghỉ phép")).toBeTruthy();
    expect(screen.queryByText(HOA.ho_ten)).toBeNull();
  });

  it("thêm người tổ khác: tìm bỏ dấu, Enter chọn, gõ luôn vào ô Tốt của họ", async () => {
    render(<Man />);
    await san();
    await userEvent.click(screen.getByRole("button", { name: "Thêm người" }));
    const hop = screen.getByRole("dialog", { name: "Thêm người" });
    expect(within(hop).queryByText(AN.ho_ten)).toBeNull();
    await userEvent.keyboard("do thi");
    await userEvent.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(o(HOA.ho_ten, "Tốt")).toHaveFocus();
    await userEvent.keyboard("7");
    expect(screen.getByText("Tổ dán")).toBeTruthy();
    await userEvent.click(nutGhi());
    expect(ghi.mock.calls[0][1].so_luong_nguoi).toEqual({ 4: 7 });
    // Người vừa thêm vẫn ở lại để chép tờ tiếp theo.
    expect(o(HOA.ho_ten, "Tốt")).toHaveValue("");
    await userEvent.click(screen.getByRole("button", { name: `Bỏ ${HOA.ho_ten}` }));
    expect(screen.queryByRole("textbox", { name: `Tốt của ${HOA.ho_ten}` })).toBeNull();
  });

  it("hộp Thêm người không khớp thì báo, người nghỉ mờ không bấm được", async () => {
    nguoiGhi.mockResolvedValue({ co_to: true, nguoi: [AN, ng(5, "Võ Văn Nghỉ", { san: false, nghi: "Nghỉ phép" })] });
    render(<Man />);
    await san();
    await userEvent.click(screen.getByRole("button", { name: "Thêm người" }));
    expect(screen.getByRole("option", { name: /Võ Văn Nghỉ/ })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("zzz");
    expect(screen.getByText("Không tìm thấy.")).toBeTruthy();
  });

  it("đổi ngày làm người đã gõ thành nghỉ thì giữ số, báo lý do và khoá nút", async () => {
    nguoiGhi.mockImplementation((_t, _cv, ngay) => Promise.resolve(ngay === "2026-01-10" ? DS
      : { co_to: true, nguoi: [{ ...AN, nghi: "Nghỉ phép" }, BINH] }));
    render(<Man />);
    await san();
    await userEvent.type(o(AN.ho_ten, "Tốt"), "400");
    const ngay = screen.getByRole("textbox", { name: "Ngày làm" });
    await userEvent.clear(ngay);
    await userEvent.type(ngay, "09/01/2026{Enter}");
    await waitFor(() => expect(nguoiGhi).toHaveBeenLastCalledWith("t", 9, "2026-01-09"));
    await screen.findByText("Nghỉ phép");
    expect(o(AN.ho_ten, "Tốt")).toHaveValue("400");
    expect(nutGhi()).toBeDisabled();
    await userEvent.clear(o(AN.ho_ten, "Tốt"));
    expect(screen.queryByRole("textbox", { name: `Tốt của ${AN.ho_ten}` })).toBeNull();
  });

  const tenTheoDong = () => [...document.querySelectorAll(".sxx-tn__hoten")].map((e) => e.textContent);
  const doiNgay = async (chu: string, iso: string) => {
    const ngay = screen.getByRole("textbox", { name: "Ngày làm" });
    await userEvent.clear(ngay);
    await userEvent.type(ngay, `${chu}{Enter}`);
    await waitFor(() => expect(nguoiGhi).toHaveBeenLastCalledWith("t", 9, iso));
  };

  it("giữ đúng thứ tự máy chủ trả, người nghỉ đứng nguyên chỗ", async () => {
    nguoiGhi.mockResolvedValue({ co_to: true, nguoi: [AN, EM, BINH] });
    render(<Man />);
    await san();
    expect(tenTheoDong()).toEqual([AN.ho_ten, EM.ho_ten, BINH.ho_ten]);
  });

  it.each(["Đã nghỉ việc", "chưa vào làm"])(
    "đổi sang ngày người đã gõ không còn trong danh sách (%s) thì giữ dòng, giữ số, khoá nút",
    async () => {
      const CUC = ng(6, "Phạm Thị Cúc");
      nguoiGhi.mockImplementation((_t, _cv, ngay) => Promise.resolve(ngay === "2026-01-10"
        ? { co_to: true, nguoi: [AN, BINH, CUC] } : { co_to: true, nguoi: [AN, CUC] }));
      render(<Man />);
      await san();
      await userEvent.type(o(BINH.ho_ten, "Tốt"), "350");
      await doiNgay("09/01/2026", "2026-01-09");
      await screen.findByText("Không có ở ngày này");
      expect(o(BINH.ho_ten, "Tốt")).toHaveValue("350");
      expect(tenTheoDong()).toEqual([AN.ho_ten, BINH.ho_ten, CUC.ho_ten]);
      expect(nutGhi()).toBeDisabled();
    },
  );

  it("trả lời đến muộn của ngày cũ bị bỏ", async () => {
    let traCu: (v: DanhSachNguoiGhi) => void = () => {};
    nguoiGhi.mockImplementation((_t, _cv, ngay) => (ngay === "2026-01-10"
      ? new Promise((r) => { traCu = r; })
      : Promise.resolve({ co_to: true, nguoi: [BINH] })));
    render(<Man />);
    const oNgay = screen.getByRole("textbox", { name: "Ngày làm" });
    await userEvent.clear(oNgay);
    await userEvent.type(oNgay, "09/01/2026{Enter}");
    await screen.findByRole("textbox", { name: `Tốt của ${BINH.ho_ten}` });
    await act(async () => traCu(DS));
    expect(screen.queryByRole("textbox", { name: `Tốt của ${AN.ho_ten}` })).toBeNull();
  });

  it("trùng tên thì cả hai kèm mã", async () => {
    nguoiGhi.mockResolvedValue({ co_to: true, nguoi: [AN, ng(8, AN.ho_ten), BINH] });
    render(<Man />);
    await screen.findByText("NV8");
    expect(screen.getByText("NV1")).toBeTruthy();
    expect(screen.queryByText("NV2")).toBeNull();
  });

  it("lỗi máy chủ hiện nguyên văn, số đang gõ giữ nguyên", async () => {
    ghi.mockResolvedValue({ loi: "Vượt số nhận từ công đoạn trước." });
    render(<Man />);
    await san();
    await userEvent.type(o(AN.ho_ten, "Tốt"), "9");
    await userEvent.click(nutGhi());
    expect((await screen.findByRole("alert")).textContent).toBe("Vượt số nhận từ công đoạn trước.");
    expect(o(AN.ho_ten, "Tốt")).toHaveValue("9");
  });

  it("bài ghép vượt kế hoạch thì vẫn hỏi", async () => {
    render(<Man chung={{ daGhi: 300, keHoach: 400 }} />);
    await san();
    await userEvent.type(o(AN.ho_ten, "Tốt"), "200");
    await userEvent.click(nutGhi());
    expect(await screen.findByText("Ghi vượt số kế hoạch của bài?")).toBeTruthy();
    expect(ghi).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Vẫn ghi" }));
    await waitFor(() => expect(ghi).toHaveBeenCalledTimes(1));
  });

  it("công đoạn không tổ và tổ chưa có người hiện câu nhắc", async () => {
    nguoiGhi.mockResolvedValue({ co_to: false, nguoi: [{ ...HOA, to_khac: false }] });
    const r = render(<Man />);
    expect(await screen.findByText("Công đoạn chưa khai tổ, bấm Thêm người.")).toBeTruthy();
    r.unmount();
    nguoiGhi.mockResolvedValue({ co_to: true, nguoi: [] });
    render(<Man />);
    expect(await screen.findByText("Tổ chưa có người, bấm Thêm người.")).toBeTruthy();
  });

  it("nạp lỗi thì có nút Tải lại", async () => {
    nguoiGhi.mockRejectedValueOnce(new Error("hỏng mạng"));
    render(<Man />);
    await userEvent.click(await screen.findByRole("button", { name: "Tải lại" }));
    await san();
  });
});

const BUOC = {
  cong_viec_id: 9, ten: "Cán màng", to: null, trang_thai: "running", da_nhan: null, da_nhan_la_ke_hoach: false, da_lam: 0,
  hong: 0, tran_ghi: null, don_vi: "to", don_vi_vao: "to", bat_dau_luc: null, ket_thuc_luc: null, ghi_chu_buoc: null,
  so_loi_kcs: 0, so_loi_chua_xem: 0, luu_y: [], la_thue_ngoai: false, version: 1,
} as BuocXuong;
const CT = {
  trang_thai: "running", quyen: { confirm_output: true }, version: 1, vat_tu_chua_san_sang: null, thieu_dau_vao: [],
  san_luong: { batches: [] }, tran_ghi: null, cong_viec: { id: 9, don_vi_ra: "to", don_vi_vao: "to" },
} as unknown as SxWorkItemChiTiet;

describe("PhanCuaBuoc chọn dải ghi theo cờ", () => {
  const dung = (tat: PhanHe[]) => render(
    <PermissionsProvider caps={buildCapabilities([])} phanHeTat={new Set<PhanHe>(tat)}>
      <PhanCuaBuoc buoc={BUOC} ct={CT} tick={0} hd={hdGia()} donViTinhLenh="cuốn" ngayGhi={undefined}
        onNgayGhi={() => {}} onDaKetThuc={() => {}} />
    </PermissionsProvider>,
  );

  it("bật san_luong_tung_nguoi thì dải từng người", async () => {
    dung(["kcs"]);
    await san();
    expect(screen.queryByRole("textbox", { name: "Số tốt" })).toBeNull();
  });

  it("tắt thì dải cũ, không gọi cửa nguoi-ghi", () => {
    dung(["kcs", "san_luong_tung_nguoi"]);
    expect(screen.getByRole("textbox", { name: "Số tốt" })).toBeTruthy();
    expect(nguoiGhi).not.toHaveBeenCalled();
  });
});
