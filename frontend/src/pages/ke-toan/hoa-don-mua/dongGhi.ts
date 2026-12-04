/** Dòng của màn ghi hóa đơn mua (04/12/2026): đổi dòng đợt giao chưa ghi thành dòng sửa được, tính tiền
 *  tạm theo số đang gõ, dựng thân lời gọi ghi. Hàm thuần, không React.
 *
 *  Tiền dòng hàng do MÁY CHỦ chốt khi ghi (người ghi chỉ gửi số lượng; đơn giá khoá theo phiếu mua).
 *  Số ở màn ghi là số tạm: dòng lấy đủ phần còn lại dùng nguyên số máy chủ gợi ý, lấy một phần thì nhân
 *  theo số lượng đang gõ. Dòng dịch vụ tự khai nên tính thẳng từ số đang gõ. */
import type { HoaDonMuaDongChuaGhi, HoaDonMuaDongIn } from "../../../api/client";

export type DongMua = {
  /** Khoá React, không gửi lên máy chủ. */
  khoa: string;
  kind: "hang" | "dich_vu";
  /** Dòng hàng: dòng đợt giao nguồn (có `con_lai`, đơn giá, gợi ý). */
  goc?: HoaDonMuaDongChuaGhi;
  /** Số lượng đang gõ (số thập phân, dấu chấm). */
  qty: string;
  // Dòng dịch vụ.
  dien_giai: string;
  don_gia: string;
  vat_pct: string;
  muc_thu_chi_id: number | null;
};

/** "12.5" hoặc "12,5" → 12.5; rỗng hay sai → 0. */
export const soThuc = (v: string): number => {
  const n = Number(v.trim().replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
/** Chuỗi chữ số → số nguyên (ô tiền có chấm nghìn). */
export const soNguyen = (v: string): number => (v.trim() === "" ? 0 : Number(v.replace(/\D/g, "")) || 0);

/** Số lượng gõ vào ô: chỉ chữ số và một dấu chấm. */
export const locSoLuong = (v: string): string => v.replace(",", ".").replace(/[^\d.]/g, "");

export function dongTuGoiY(g: HoaDonMuaDongChuaGhi, qty?: number): DongMua {
  return {
    khoa: `h-${g.purchase_delivery_line_id}`,
    kind: "hang",
    goc: g,
    qty: String(qty ?? g.con_lai),
    dien_giai: "",
    don_gia: "",
    vat_pct: "",
    muc_thu_chi_id: null,
  };
}

export function dongDichVuMoi(so: number): DongMua {
  return {
    khoa: `dv-${so}`, kind: "dich_vu", qty: "1", dien_giai: "", don_gia: "", vat_pct: "0", muc_thu_chi_id: null,
  };
}

/** Tiền tạm của một dòng: trước thuế, thuế, cộng. */
export function tienDong(d: DongMua): { truoc: number; thue: number; tong: number } {
  const q = soThuc(d.qty);
  if (d.kind === "hang") {
    const g = d.goc;
    if (!g) return { truoc: 0, thue: 0, tong: 0 };
    if (Math.abs(q - g.con_lai) < 1e-9) {
      return { truoc: g.tien_truoc_thue_goi_y, thue: g.tien_thue_goi_y, tong: g.thanh_tien_goi_y };
    }
    const truoc = Math.round(q * g.don_gia);
    const thue = Math.round((truoc * g.vat_pct) / 100);
    return { truoc, thue, tong: truoc + thue };
  }
  const truoc = Math.round(q * soNguyen(d.don_gia));
  const thue = Math.round((truoc * soThuc(d.vat_pct)) / 100);
  return { truoc, thue, tong: truoc + thue };
}

export function tongDong(ds: DongMua[]): { truoc: number; thue: number; tong: number } {
  return ds.reduce(
    (t, d) => {
      const x = tienDong(d);
      return { truoc: t.truoc + x.truoc, thue: t.thue + x.thue, tong: t.tong + x.tong };
    },
    { truoc: 0, thue: 0, tong: 0 },
  );
}

/** Lỗi của một dòng (chỉ hiện sau lần bấm Lưu đầu tiên). */
export function loiDong(d: DongMua): string | undefined {
  const q = soThuc(d.qty);
  if (q <= 0) return "Nhập số lượng lớn hơn 0.";
  if (d.kind === "hang") {
    if (d.goc && q > d.goc.con_lai + 1e-9) return `Chỉ còn ghi được ${d.goc.con_lai}.`;
    return undefined;
  }
  if (!d.dien_giai.trim()) return "Nhập diễn giải của dòng dịch vụ.";
  // Mục chi của dòng dịch vụ không bắt buộc (spec §5.1): danh mục trống thì ô chọn bị khoá, ép chọn là kẹt.
  return undefined;
}

export function dongGuiDi(d: DongMua): HoaDonMuaDongIn {
  if (d.kind === "hang") {
    return { kind: "hang", purchase_delivery_line_id: d.goc!.purchase_delivery_line_id, qty: soThuc(d.qty) };
  }
  return {
    kind: "dich_vu",
    qty: soThuc(d.qty),
    dien_giai: d.dien_giai.trim(),
    don_gia: soNguyen(d.don_gia),
    vat_pct: soThuc(d.vat_pct),
    muc_thu_chi_id: d.muc_thu_chi_id,
  };
}
