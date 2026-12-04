/** Bộ lọc màn HÓA ĐƠN BÁN (04/12/2026): kỳ theo mốc ngày + điều kiện → tham số máy chủ + URL. Hàm thuần,
 *  theo khuôn `loc-kinh-doanh/dieu-kien-bao-gia.ts`. Lọc, đếm, phân trang chạy ở MÁY CHỦ. */
import { FileText, Layers, Users } from "lucide-react";

import type { HoaDonBanFacets, HoaDonBanThamSo } from "../../../api/client";
import { soLenUrl, soTuUrl, thamSoKy, type KyDS } from "../../thanh-loc/ky-danh-sach";
import type { DieuKien, GiaTriDK } from "../../thanh-loc/thanh-loc";
import { chuThanhId, idThanhChu } from "../../thanh-loc/lua-chon";
import type { GiaTriUrl } from "../shared/urlMan";

/** Mã màn: khoá nhớ kỳ và dấu `man` trên URL. */
export const MAN = "ke-toan-hoa-don-ban";

/** Mốc kỳ tính theo: mặc định ngày chứng từ. */
export const MOC_HDB: [string, string][] = [
  ["chung_tu", "Ngày chứng từ"],
  ["hoa_don", "Ngày hóa đơn"],
  ["ghi", "Ngày ghi"],
];

export type LocHDB = {
  khach?: number;
  loai?: "goc" | "thay_the" | "dieu_chinh";
  trang_thai?: "issued" | "replaced" | "cancelled";
  /** `co` = có số hóa đơn, `khong` = bán không hóa đơn. */
  co_so?: "co" | "khong";
  /** Chỉ xem hóa đơn của một đơn (mở từ Tiến độ đơn, Công nợ, Quy trình). */
  don?: number;
};

export const LOC_HDB_TRONG: LocHDB = {};

export const NHAN_LOAI: Record<string, string> = { goc: "Gốc", thay_the: "Thay thế", dieu_chinh: "Điều chỉnh" };
export const NHAN_TRANG_THAI: Record<string, string> = {
  issued: "Còn hiệu lực", replaced: "Bị thay thế", cancelled: "Đã hủy",
};

export function soDieuKien(l: LocHDB): number {
  return [l.khach, l.loai, l.trang_thai, l.co_so, l.don].filter((v) => v != null).length;
}

export function thamSoLoc(l: LocHDB, tim: string, ky: KyDS): HoaDonBanThamSo {
  return {
    ...thamSoKy(ky),
    q: tim.trim() || undefined,
    loai: l.loai,
    trang_thai: l.trang_thai,
    co_so: l.co_so == null ? undefined : l.co_so === "co",
    customer_id: l.khach,
    order_id: l.don,
  };
}

const LOAI_HOP_LE = ["goc", "thay_the", "dieu_chinh"];
const TT_HOP_LE = ["issued", "replaced", "cancelled"];

export function locTuUrl(p: URLSearchParams | null): { tim: string; loc: LocHDB } {
  if (!p) return { tim: "", loc: LOC_HDB_TRONG };
  const loai = p.get("loai");
  const tt = p.get("tt");
  const so = p.get("so");
  return {
    tim: p.get("q") ?? "",
    loc: {
      khach: soTuUrl(p.get("khach")),
      loai: loai && LOAI_HOP_LE.includes(loai) ? (loai as LocHDB["loai"]) : undefined,
      trang_thai: tt && TT_HOP_LE.includes(tt) ? (tt as LocHDB["trang_thai"]) : undefined,
      co_so: so === "co" || so === "khong" ? so : undefined,
      don: soTuUrl(p.get("don")),
    },
  };
}

export function locLenUrl(l: LocHDB, tim: string): GiaTriUrl {
  return {
    q: tim.trim() || undefined,
    khach: soLenUrl(l.khach),
    loai: l.loai,
    tt: l.trang_thai,
    so: l.co_so,
    don: soLenUrl(l.don),
  };
}

const giaTri = (nhan: Record<string, string>, dem?: Record<string, number>): GiaTriDK[] =>
  Object.entries(nhan).map(([value, n]) => ({ value, nhan: n, so: dem?.[value] }));

/** Điều kiện trên thanh lọc. Số đếm lấy từ `facets` máy chủ trả (đếm với mọi bộ lọc khác trừ chính nó).
 *  Trạng thái KHÔNG nằm ở đây: nó có hàng lọc nhanh có chấm màu riêng ở đầu bảng (như Phiếu thu). */
export function dieuKienHDB(f: HoaDonBanFacets | null): DieuKien<LocHDB>[] {
  return [
    {
      khoa: "khach", nhan: "Khách hàng", icon: Users, kieu: "mot", tim: true,
      giaTri: (f?.khach_hang ?? []).map((k) => ({ value: String(k.id), nhan: k.ten, so: k.so })),
      doc: (l) => idThanhChu(l.khach),
      ghi: (l, v) => ({ ...l, khach: chuThanhId(v) }),
    },
    {
      khoa: "loai", nhan: "Loại", icon: Layers, kieu: "mot",
      giaTri: giaTri(NHAN_LOAI, f?.loai),
      doc: (l) => l.loai,
      ghi: (l, v) => ({ ...l, loai: v as LocHDB["loai"] }),
    },
    {
      khoa: "co_so", nhan: "Số hóa đơn", icon: FileText, kieu: "mot",
      giaTri: [
        { value: "co", nhan: "Có số", so: f?.co_so?.co },
        { value: "khong", nhan: "Không số", so: f?.co_so?.khong },
      ],
      doc: (l) => l.co_so,
      ghi: (l, v) => ({ ...l, co_so: v as LocHDB["co_so"] }),
    },
  ];
}
