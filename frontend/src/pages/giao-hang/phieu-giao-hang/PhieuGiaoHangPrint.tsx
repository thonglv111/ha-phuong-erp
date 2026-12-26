// In phiếu giao hàng (một hay nhiều đơn của một khách) trên CÙNG hai mẫu với bản in ở ngăn đơn.
import { useEffect, useState } from "react";
import { ApiError } from "../../../api/client";
import { phieuGiaoHangApi, type PhieuGiaoDuLieuIn } from "../../../api/phieuGiaoHang";
import { useAuth } from "../../../auth/useAuth";
import { ToPhieuXuat, type DuLieuToIn } from "./ToPhieuXuat";

export function duLieuToCuaPhieu(p: PhieuGiaoDuLieuIn): DuLieuToIn {
  const nhieuDon = p.orders.length > 1;
  return {
    soPhieu: p.so_phieu.join(", "), phieuGiao: p.ma, ngay: p.ngay, nguoiMua: p.nguoi_mua,
    khach: p.khach_ten ?? "", khachDiaChi: p.khach_dia_chi, khachDienThoai: p.khach_dien_thoai,
    khachMaSoThue: p.khach_ma_so_thue,
    dienGiai: p.orders.map((o) => `${o.no}${o.po ? ` - PO ${o.po}` : ""}`).join(", "),
    banHang: [...new Set(p.orders.map((o) => o.sale_name).filter(Boolean))].join(", "),
    bienSoXe: p.bien_so_xe,
    dong: p.dong.map((d) => ({
      key: `${d.order_id}-${d.order_line_id}`,
      maHang: d.ma_hang ?? "",
      // Nhiều đơn chung một tờ thì cột tên hàng ghi thêm số đơn.
      ten: d.ten,
      donSo: nhieuDon ? d.order_no : undefined,
      donViTinh: d.dvt ?? "",
      yeuCau: 1,
      khachNhan: d.so_luong,
      khoXuat: d.so_xuat,
      thanhTien: d.thanh_tien ?? 0,
      tienVat: d.tien_vat ?? 0,
      vatPct: d.vat_pct ?? null,
    })),
  };
}

export function PhieuGiaoHangPrint({
  phieuId,
  coTien,
  onClose,
}: {
  phieuId: number;
  /** Người có Xem tiền; không có thì chỉ in mẫu không giá. */
  coTien: boolean;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const [p, setP] = useState<PhieuGiaoDuLieuIn | null>(null);
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let huy = false;
    phieuGiaoHangApi
      .duLieuIn(token, phieuId)
      .then((r) => { if (!huy) setP(r); })
      .catch((e) => { if (!huy) setLoi(e instanceof ApiError ? e.message : "Không tải được phiếu xuất."); });
    return () => { huy = true; };
  }, [token, phieuId]);

  return (
    <ToPhieuXuat
      du={p ? duLieuToCuaPhieu(p) : null}
      loi={loi}
      onClose={onClose}
      coTien={coTien}
      mauDau={p?.in_khong_tien ? "khong_gia" : "co_gia"}
      // Nhật ký "đã in" hỏng thì vẫn in được.
      onIn={(mau) => { if (token) void phieuGiaoHangApi.daIn(token, phieuId, mau).catch(() => {}); }}
    />
  );
}
