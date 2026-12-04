/** Bộ lọc màn HÓA ĐƠN MUA (04/12/2026): kỳ theo mốc ngày + điều kiện → tham số máy chủ + URL. Hàm thuần,
 *  cùng khuôn `hoa-don-ban/loc.ts`. Lọc, đếm, phân trang chạy ở MÁY CHỦ. */
import { Building2, Scale } from "lucide-react";

import type { HoaDonMuaFacets, HoaDonMuaThamSo } from "../../../api/client";
import { soLenUrl, soTuUrl, thamSoKy, type KyDS } from "../../thanh-loc/ky-danh-sach";
import type { DieuKien, GiaTriDK } from "../../thanh-loc/thanh-loc";
import { chuThanhId, idThanhChu } from "../../thanh-loc/lua-chon";
import type { GiaTriUrl } from "../shared/urlMan";

/** Mã màn: khoá nhớ kỳ và dấu `man` trên URL. */
export const MAN = "ke-toan-hoa-don-mua";

/** Mốc kỳ tính theo: mặc định ngày hóa đơn. */
export const MOC_HDM: [string, string][] = [
  ["hoa_don", "Ngày hóa đơn"],
  ["ghi", "Ngày ghi"],
];

export type LocHDM = {
  ncc?: number;
  trang_thai?: "issued" | "cancelled";
  /** `lech` = số gõ khác số máy cộng từ dòng, `khop` = khớp. */
  lech?: "lech" | "khop";
};

export const LOC_HDM_TRONG: LocHDM = {};

export const NHAN_TRANG_THAI: Record<string, string> = { issued: "Còn hiệu lực", cancelled: "Đã hủy" };
export const NHAN_LECH: Record<string, string> = { lech: "Lệch so với dòng", khop: "Khớp với dòng" };

export function soDieuKien(l: LocHDM): number {
  return [l.ncc, l.trang_thai, l.lech].filter((v) => v != null).length;
}

export function thamSoLoc(l: LocHDM, tim: string, ky: KyDS): HoaDonMuaThamSo {
  return {
    ...thamSoKy(ky),
    q: tim.trim() || undefined,
    supplier_id: l.ncc,
    trang_thai: l.trang_thai,
    lech: l.lech == null ? undefined : l.lech === "lech",
  };
}

export function locTuUrl(p: URLSearchParams | null): { tim: string; loc: LocHDM } {
  if (!p) return { tim: "", loc: LOC_HDM_TRONG };
  const tt = p.get("tt");
  const lech = p.get("lech");
  return {
    tim: p.get("q") ?? "",
    loc: {
      ncc: soTuUrl(p.get("ncc")),
      trang_thai: tt === "issued" || tt === "cancelled" ? tt : undefined,
      lech: lech === "lech" || lech === "khop" ? lech : undefined,
    },
  };
}

export function locLenUrl(l: LocHDM, tim: string): GiaTriUrl {
  return { q: tim.trim() || undefined, ncc: soLenUrl(l.ncc), tt: l.trang_thai, lech: l.lech };
}

const giaTri = (nhan: Record<string, string>, dem?: Record<string, number>): GiaTriDK[] =>
  Object.entries(nhan).map(([value, n]) => ({ value, nhan: n, so: dem?.[value] }));

/** Điều kiện trên thanh lọc. Số đếm lấy từ `facets` máy chủ trả (đếm với mọi bộ lọc khác trừ chính nó).
 *  Trạng thái KHÔNG nằm ở đây: nó có hàng lọc nhanh có chấm màu riêng ở đầu bảng (như Phiếu thu). */
export function dieuKienHDM(f: HoaDonMuaFacets | null): DieuKien<LocHDM>[] {
  return [
    {
      khoa: "ncc", nhan: "Nhà cung cấp", icon: Building2, kieu: "mot", tim: true,
      giaTri: (f?.nha_cung_cap ?? []).map((k) => ({ value: String(k.id), nhan: k.ten, so: k.so })),
      doc: (l) => idThanhChu(l.ncc),
      ghi: (l, v) => ({ ...l, ncc: chuThanhId(v) }),
    },
    {
      khoa: "lech", nhan: "Lệch so với dòng", icon: Scale, kieu: "mot",
      giaTri: giaTri(NHAN_LECH, f?.lech as Record<string, number> | undefined),
      doc: (l) => l.lech,
      ghi: (l, v) => ({ ...l, lech: v as LocHDM["lech"] }),
    },
  ];
}
