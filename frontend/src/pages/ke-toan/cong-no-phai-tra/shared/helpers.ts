// Hàm dùng chung của màn Công nợ phải trả.
import type { PayableItemRow, PayablesDetail } from "../../../../api/client";

/** Khoản dịch vụ (04/12/2026): một hóa đơn mua có dòng dịch vụ, không thuộc đơn mua nào. */
export const laDichVu = (row: PayableItemRow) => row.loai === "dich_vu" || row.purchase_invoice_id != null;

/** Nhãn một khoản nợ trong phạm vi MỘT đơn: "Đợt 2", hoặc "Cả đơn" với đơn cũ không theo đợt; "Dịch vụ" với
 *  hóa đơn dịch vụ. */
export function tenKhoan(row: PayableItemRow): string {
  if (laDichVu(row)) return "Dịch vụ";
  return row.seq_no != null ? `Đợt ${row.seq_no}` : "Cả đơn";
}

/** Khoá để TÍCH một khoản trả: id đợt giao với khoản hàng, số âm của id hóa đơn với khoản dịch vụ (hai
 *  loại id không đụng nhau). null = khoản không tích được (đơn cũ không theo đợt). */
export function khoaChon(row: PayableItemRow): number | null {
  if (laDichVu(row)) return row.purchase_invoice_id != null ? -row.purchase_invoice_id : null;
  return row.delivery_id;
}

/** Khoá một dòng trong bảng (không phải khoá tích). */
export function khoaDong(row: PayableItemRow): string {
  return laDichVu(row) ? `hd:${row.purchase_invoice_id}` : `${row.purchase_request_id}:${row.delivery_id ?? "don"}`;
}

/** Gom các khoản nợ theo ĐƠN MUA, giữ nguyên thứ tự server đã sắp (hạn trả, chưa-có-hạn lên đầu).
 *
 *  Vì sao phải gom (chủ 07/08/2026): đổ phẳng mọi đợt của mọi PMH vào một bảng thì có 3 đơn là ba
 *  nhóm đợt trộn lẫn, và dòng "Đặt cọc cho cả đơn" ở dưới gộp cọc của cả ba — ghi "cả đơn" mà liệt
 *  kê ba mã, không ai biết cọc nào của đơn nào. Gom lại thì mỗi đơn tự mang cọc của chính nó. */
export function gomTheoDon(items: PayableItemRow[], cocs: PayablesDetail["coc_chung"]) {
  const cocTheoDon = new Map(cocs.map((c) => [c.purchase_request_id, c]));
  const nhom = new Map<
    number | null,
    { code: string; items: PayableItemRow[]; coc: PayablesDetail["coc_chung"][number] | null }
  >();
  for (const row of items) {
    // Mọi khoản dịch vụ chung MỘT nhóm "Dịch vụ" (không thuộc đơn mua nào), nhóm này không có cọc.
    const khoa = laDichVu(row) ? null : row.purchase_request_id;
    let g = nhom.get(khoa);
    if (!g) {
      g = {
        code: khoa == null ? "Dịch vụ" : row.code,
        items: [],
        coc: khoa == null ? null : cocTheoDon.get(khoa) ?? null,
      };
      nhom.set(khoa, g);
    }
    g.items.push(row);
  }
  return [...nhom.entries()].map(([id, g]) => ({
    purchase_request_id: id,
    ...g,
    con_no: g.items.reduce((sum, r) => sum + r.con_no, 0),
  }));
}
