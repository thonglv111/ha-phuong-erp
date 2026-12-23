// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LsxDetail } from "../../../api/client";
import type { BaiTrongLenh } from "../../../api/lsxGhep";
import { bodyLuuBai, dichCuaThieu, khoaCuaBai, luaChonTach, nhapTuBai } from "./bai";
import { TabChung } from "./TabChung";

afterEach(cleanup);

const tv = (id: number, con: number) => ({
  id, lsx_id: id, lsx_ma: `LSX-${id}`, lsx_ten: "Hộp", customer_name: "Khách A", so_luong_dat: 1000,
  don_vi_tinh: "cai", han_giao_khach: null, so_con_tren_to: con, san_luong_du_kien: con * 500, du: 0,
});
const bai = {
  id: 1, ma: "GB-1", ten: null, trang_thai: "nhap", giu_cho_bat: false, giay_id: 3, kho_in_dai: 86, kho_in_rong: 65,
  hao_hut_setup: null, hao_hut_chay: null, tach_sau_cong_doan_id: null, ghi_chu: null,
  doan_chung: [{ cong_doan_id: 5, ten: "In" }, { cong_doan_id: 6, ten: "Cán màng" }],
  thanh_vien: [tv(11, 0), tv(12, 4)],
} as unknown as BaiTrongLenh;

const ve = (canSua: boolean, dangRut: number | null = null) => render(
  <TabChung d={bai} lenhs={[] as LsxDetail[]} n={nhapTuBai(bai)} canSua={canSua} coRut={canSua || dangRut != null} dangRut={dangRut}
    onSua={vi.fn()} onMoLenh={vi.fn()} onRut={vi.fn()} />);

describe("trang bài ghép", () => {
  it("số con bằng 0 thì ô trống", () => {
    ve(true);
    expect((screen.getByLabelText("Số con của LSX-11 trên một tờ in") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Số con của LSX-12 trên một tờ in") as HTMLInputElement).value).toBe("4");
  });

  it("Tách sau bước lấy đúng đoạn làm chung, mặc định bước đầu", () => {
    expect(luaChonTach(bai)).toEqual([{ value: 5, label: "In" }, { value: 6, label: "Cán màng" }]);
    ve(true);
    expect(screen.getByLabelText("Tách sau bước").textContent).toContain("In");
  });

  it("đã phát hành hoặc đang giữ chỗ thì chỉ đọc và nói rõ việc phải làm", () => {
    expect(khoaCuaBai({ trang_thai: "da_phat_hanh", giu_cho_bat: false })?.man).toBe("xep-lich");
    expect(khoaCuaBai({ trang_thai: "nhap", giu_cho_bat: true })?.man).toBe("ke-hoach-vat-tu");
    expect(khoaCuaBai({ trang_thai: "nhap", giu_cho_bat: false })).toBeNull();
    ve(false);
    expect(screen.queryByRole("textbox", { name: /Số con/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Rút/ })).toBeNull();
  });

  it("đang rút: dòng đó báo đang chạy, mọi nút Rút khoá", () => {
    ve(false, 11);
    const nut = screen.getByLabelText("Rút LSX-11 khỏi bài") as HTMLButtonElement;
    expect(nut.textContent).toBe("Đang rút");
    expect(nut.disabled).toBe(true);
    const kia = screen.getByLabelText("Rút LSX-12 khỏi bài") as HTMLButtonElement;
    expect([kia.textContent, kia.disabled]).toEqual(["Rút", true]);
  });

  it("lưu chỉ gửi trường đã đổi", () => {
    const n = nhapTuBai(bai);
    expect(bodyLuuBai(bai, n)).toBeNull();
    expect(bodyLuuBai(bai, { ...n, bu_hao: "0", so_con: { ...n.so_con, 11: "2" } }))
      .toEqual({ bu_hao: 0, so_con: [{ lsx_id: 11, so_con_tren_to: 2 }] });
  });

  it("mục thiếu dẫn tới đúng ô của đúng lệnh", () => {
    const t = (ma: string, lsx_id: number | null, step_key: string | null) => dichCuaThieu({ ma, chu: "", lsx_id, step_key });
    expect(t("thieu_ups", 11, null)).toEqual({ o: "con", lsxId: 11 });
    expect(t("thieu_giay", null, null)).toEqual({ o: "giay" });
    expect(t("x", null, "g1")).toEqual({ o: "buoc-chung", stepKey: "g1" });
    expect(t("x", 11, "s1")).toEqual({ o: "buoc-lenh", lsxId: 11, stepKey: "s1" });
  });
});
