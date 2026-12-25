// API phiếu giao hàng — gọi tới /api/phieu-giao-hang.
import { authed } from "./client";

export interface PhieuGiaoDongIn {
  order_id: number;
  order_no: string;
  order_line_id: number;
  ten: string;
  dvt: string | null;
  ma_hang: string | null;
  /** Số khách thực nhận (mẫu có giá) và số kho thực xuất (mẫu 02-VT). */
  so_luong: number;
  so_xuat: number;
  /** Chỉ có khi người xem có Xem tiền. */
  thanh_tien?: number;
  tien_vat?: number;
  vat_pct?: number | null;
}

export interface PhieuGiaoDuLieuIn {
  ma: string;
  in_khong_tien: boolean;
  so_phieu: string[];
  ngay: string;
  nguoi_lap: string | null;
  nguoi_mua: string | null;
  khach_ten: string | null;
  khach_ma_so_thue: string | null;
  khach_dia_chi: string | null;
  khach_dien_thoai: string | null;
  orders: { id: number; no: string; po: string | null; sale_name: string | null }[];
  dong: PhieuGiaoDongIn[];
}

export const phieuGiaoHangApi = {
  duLieuIn(token: string, id: number): Promise<PhieuGiaoDuLieuIn> {
    return authed<PhieuGiaoDuLieuIn>(`/api/phieu-giao-hang/${id}/du-lieu-in`, token);
  },
  daIn(token: string, id: number, mau: "co_gia" | "khong_gia"): Promise<void> {
    return authed<void>(`/api/phieu-giao-hang/${id}/in`, token, { method: "POST", body: JSON.stringify({ mau }) });
  },
};
