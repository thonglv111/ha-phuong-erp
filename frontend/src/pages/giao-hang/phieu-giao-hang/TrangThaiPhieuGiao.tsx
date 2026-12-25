/** Ô trạng thái của một phiếu: nhãn, số ngày chờ lập hóa đơn, và hai cờ riêng (giao thiếu, khách trả). */
import type { PhieuGiaoHien } from "../../../api/phieuGiaoHang";
import { ChipTT } from "../../../components/LuoiDs";
import { MAU_TT, NHAN_TT } from "./loc";

export function TrangThaiPhieuGiao({ p }: { p: PhieuGiaoHien }) {
  return (
    <span className="pgh-tt">
      <ChipTT mau={MAU_TT[p.trang_thai_hien]}>{NHAN_TT[p.trang_thai_hien]}</ChipTT>
      {p.so_ngay_cho_hoa_don != null && p.so_ngay_cho_hoa_don > 0 && (
        <span className="pgh-tt__ngay">{`${p.so_ngay_cho_hoa_don} ngày chưa lập hóa đơn`}</span>
      )}
      {(p.giao_thieu || p.co_hang_tra) && (
        <span className="pgh-tt__co">
          {p.giao_thieu && <ChipTT mau="do" vuong>Giao thiếu</ChipTT>}
          {p.co_hang_tra && <ChipTT mau="ngoc" vuong>Có hàng trả</ChipTT>}
        </span>
      )}
    </span>
  );
}
