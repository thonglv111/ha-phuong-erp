/** Dòng của chứng từ bán ĐÃ GHI, dùng cho ba hộp sửa sai ở ngăn chi tiết (04/12/2026): Sửa dòng, Thay thế
 *  và Điều chỉnh. Hàm thuần, không React.
 *
 *  Sửa dòng và Thay thế cùng một kiểu dòng sửa được (số lượng, đơn giá hoặc số tiền của dòng khác); Điều
 *  chỉnh dùng kiểu riêng vì mỗi dòng chỉ nhập số lượng ± hoặc tiền ±, trỏ về dòng gốc. Tiền dòng hàng do
 *  MÁY CHỦ chốt, màn chỉ hiện số tạm theo số đang gõ. */
import type { HoaDonBanDieuChinh, HoaDonBanDong, HoaDonBanDongDieuChinh, HoaDonBanDongIn } from "../../../api/client";

export type DongSua = {
  /** Khoá React, không gửi lên máy chủ. */
  khoa: string;
  /** Chứng từ gốc mà dòng này điền sẵn từ đó (Thay thế nhiều gốc); trống = dòng tự thêm. */
  nguon: number | null;
  kind: "hang" | "khac";
  order_id: number;
  order_code: string | null;
  order_line_id: number | null;
  delivery_trip_id: number | null;
  luot_xuat_tm_id: number | null;
  luot_ma: string | null;
  mo_ta: string | null;
  /** Số lượng, đơn giá, tiền trước thuế, VAT: chữ số đang gõ. */
  qty: string;
  don_gia: string;
  tien: string;
  vat_pct: string;
  dien_giai: string;
};

const so = (v: string) => (v.trim() === "" ? 0 : Number(v.replace(/\D/g, "")) || 0);
export const chiChuSo = (v: string) => v.replace(/\D/g, "");

/** Dòng đã ghi → dòng sửa được. Dòng điều chỉnh (số âm, trỏ dòng gốc) không dùng ở đây. */
export function dongSuaTuDong(l: HoaDonBanDong, nguon: number | null): DongSua {
  return {
    khoa: `${nguon ?? "m"}-${l.id}`,
    nguon,
    kind: l.kind,
    order_id: l.order_id,
    order_code: l.order_code,
    order_line_id: l.order_line_id,
    delivery_trip_id: l.delivery_trip_id,
    luot_xuat_tm_id: l.luot_xuat_tm_id,
    luot_ma: l.luot_ma ?? null,
    mo_ta: l.mo_ta_hang,
    qty: l.qty != null ? String(l.qty) : "",
    don_gia: l.don_gia != null ? String(l.don_gia) : "",
    tien: l.kind === "khac" ? String(Math.max(l.tien_truoc_thue, 0)) : "",
    vat_pct: String(l.vat_pct ?? 0),
    dien_giai: l.dien_giai ?? "",
  };
}

export function dongSuaKhacMoi(orderId: number, orderCode: string | null, dem: number): DongSua {
  return {
    khoa: `k-${dem}`, nguon: null, kind: "khac", order_id: orderId, order_code: orderCode,
    order_line_id: null, delivery_trip_id: null, luot_xuat_tm_id: null, luot_ma: null, mo_ta: null,
    qty: "", don_gia: "", tien: "", vat_pct: "", dien_giai: "",
  };
}

/** Tiền tạm của một dòng theo số đang gõ. */
export function tienDongSua(d: DongSua): { truoc: number; thue: number } {
  const truoc = d.kind === "khac" ? so(d.tien) : so(d.qty) * so(d.don_gia);
  return { truoc, thue: Math.round((truoc * so(d.vat_pct)) / 100) };
}

export function loiDongSua(d: DongSua): string | undefined {
  if (d.kind === "khac") {
    if (!d.dien_giai.trim()) return "Ghi diễn giải của dòng khác.";
    if (so(d.tien) <= 0) return "Ghi số tiền của dòng khác.";
    return undefined;
  }
  if (so(d.qty) <= 0) return "Số lượng phải lớn hơn 0.";
  return undefined;
}

/** Dòng → thân lời gọi. Dòng hàng luôn gửi đơn giá đang hiện: người sửa chốt giá, máy chủ không đoán lại. */
export function dongSuaGuiDi(d: DongSua): HoaDonBanDongIn {
  if (d.kind === "khac") {
    return {
      kind: "khac",
      order_id: d.order_id,
      dien_giai: d.dien_giai.trim(),
      tien_truoc_thue: so(d.tien),
      vat_pct: d.vat_pct.trim() === "" ? null : so(d.vat_pct),
    };
  }
  return {
    kind: "hang",
    order_id: d.order_id,
    order_line_id: d.order_line_id,
    delivery_trip_id: d.delivery_trip_id,
    luot_xuat_tm_id: d.luot_xuat_tm_id,
    qty: so(d.qty),
    don_gia: so(d.don_gia),
  };
}

/** Các dòng đang sửa có khác dòng đã ghi không. Không khác thì PATCH không gửi `lines`, để chứng từ đã có
 *  phiếu thu vẫn điền được số hóa đơn. */
export function dongDaDoi(dong: DongSua[], goc: HoaDonBanDong[]): boolean {
  const truoc = goc.map((l) => JSON.stringify(dongSuaGuiDi(dongSuaTuDong(l, null))));
  const sau = dong.map((d) => JSON.stringify(dongSuaGuiDi(d)));
  return truoc.length !== sau.length || truoc.some((t, i) => t !== sau[i]);
}

/* ---------- Điều chỉnh ---------- */

export type DongDieuChinh = {
  /** Dòng của chứng từ gốc mà dòng điều chỉnh trỏ vào. */
  goc: HoaDonBanDong;
  /** Số lượng ± hoặc tiền trước thuế ±, chữ đang gõ (cho phép dấu trừ đầu). Chỉ một trong hai có chữ. */
  qty: string;
  tien: string;
  dien_giai: string;
};

/** Giữ dấu trừ đầu và chữ số; "-" một mình vẫn là chữ chưa xong. */
export const chuSoCoDau = (v: string) => {
  const am = v.trim().startsWith("-");
  return (am ? "-" : "") + v.replace(/\D/g, "");
};

export const soCoDau = (v: string): number | null => {
  if (!/^-?\d+$/.test(v)) return null;
  const n = Number(v);
  return n === 0 ? null : n;
};

export function dongDieuChinhMoi(goc: HoaDonBanDong): DongDieuChinh {
  return { goc, qty: "", tien: "", dien_giai: "" };
}

/** Dòng đã nhập (một trong hai ô có số khác 0). */
export const daNhapDieuChinh = (d: DongDieuChinh) => d.qty.trim() !== "" || d.tien.trim() !== "";

export function loiDieuChinh(d: DongDieuChinh): string | undefined {
  if (!daNhapDieuChinh(d)) return undefined;
  const v = d.qty.trim() !== "" ? d.qty : d.tien;
  if (soCoDau(v) == null) return "Nhập số khác 0, trừ thì thêm dấu trừ phía trước.";
  return undefined;
}

/** Thân lời gọi `POST /dieu-chinh`: chỉ dòng đã nhập; mỗi dòng đúng một trong qty / tien_truoc_thue. */
export function thanDieuChinh(
  dong: DongDieuChinh[],
  chung: Omit<HoaDonBanDieuChinh, "lines">,
): HoaDonBanDieuChinh {
  const lines: HoaDonBanDongDieuChinh[] = dong.filter(daNhapDieuChinh).map((d) => {
    const dg = d.dien_giai.trim() || null;
    return d.qty.trim() !== ""
      ? { goc_line_id: d.goc.id, qty: soCoDau(d.qty), dien_giai: dg }
      : { goc_line_id: d.goc.id, tien_truoc_thue: soCoDau(d.tien), dien_giai: dg };
  });
  return { ...chung, lines };
}
