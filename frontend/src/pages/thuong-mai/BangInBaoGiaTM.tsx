import type { QuotationDetail } from "../../api/client";
import { docSoTien } from "../../utils/docSoTien";

const tienVN = (v: number) => Math.round(v).toLocaleString("vi-VN");

/**
 * Bảng hàng trên tờ in BÁO GIÁ THƯƠNG MẠI, khuôn theo báo giá văn phòng phẩm Hà Phương gửi khách
 * (file "Báo giá VPP ĐT Xuân Thành", 27/11/2026): đủ Thành tiền, Thuế suất, Tiền thuế, Thành tiền có
 * thuế, Ghi chú, dòng Tổng cộng và Bằng chữ. Khác báo giá in ấn (chỉ chào đơn giá): hàng thương mại
 * khách đặt đúng số lượng nên cần thấy tổng tiền. Không có cột ảnh, Tên xuất hoá đơn, Xuất xứ: phần
 * mềm chưa có các thông tin này. Tờ quay khổ A4 ngang cho đủ 10 cột.
 */
export function BangInBaoGiaTM({ d }: { d: QuotationDetail }) {
  const dong = d.items.map((it) => {
    const tien = Math.max(0, it.selling_price + (it.ke_gia ?? 0));
    // Đơn giá in = thành tiền / số lượng (đã trừ chiết khấu) để Số lượng × Đơn giá khớp Thành tiền.
    return { it, tien, gia: it.quantity > 0 ? tien / it.quantity : tien };
  });
  const tongTien = dong.reduce((s, x) => s + x.tien, 0);
  const tongThue = dong.reduce((s, x) => s + x.it.vat_amount, 0);
  const tongCo = dong.reduce((s, x) => s + x.it.final_amount, 0);

  return (
    <>
      <style>{"@media print { @page { size: A4 landscape; margin: 0; } }"}</style>
      <div className="q-tm-dvt">ĐVT: đồng</div>
      <table className="q-tbl q-tbl--tm">
        <colgroup>
          <col style={{ width: "5%" }} /><col style={{ width: "25%" }} />
          <col style={{ width: "7%" }} /><col style={{ width: "8%" }} />
          <col style={{ width: "9%" }} /><col style={{ width: "11%" }} />
          <col style={{ width: "6%" }} /><col style={{ width: "9%" }} />
          <col style={{ width: "11%" }} /><col style={{ width: "9%" }} />
        </colgroup>
        <thead>
          <tr>
            <th>STT</th>
            <th>Nội dung</th>
            <th>ĐVT</th>
            <th>Số lượng</th>
            <th>Đơn giá</th>
            <th>Thành tiền</th>
            <th>Thuế suất</th>
            <th>Tiền thuế</th>
            <th>Thành tiền có thuế</th>
            <th>Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {dong.length === 0 && (
            <tr><td className="c q-empty" colSpan={10}>Báo giá chưa có mặt hàng nào.</td></tr>
          )}
          {dong.map(({ it, tien, gia }, i) => (
            <tr key={it.id ?? i}>
              <td className="c">{i + 1}</td>
              <td>{it.product_name}</td>
              <td className="c q-dvt">{it.unit}</td>
              <td className="r">{it.quantity.toLocaleString("vi-VN")}</td>
              <td className="r">{gia.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}</td>
              <td className="r">{tienVN(tien)}</td>
              <td className="c">{it.vat_percent}%</td>
              <td className="r">{tienVN(it.vat_amount)}</td>
              <td className="r">{tienVN(it.final_amount)}</td>
              <td>{it.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="q-tm-tong">
            <td colSpan={5} className="c">Tổng cộng</td>
            <td className="r">{tienVN(tongTien)}</td>
            <td />
            <td className="r">{tienVN(tongThue)}</td>
            <td className="r">{tienVN(tongCo)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      <div className="q-tm-bangchu"><span>Bằng chữ:</span> {docSoTien(tongCo)}</div>
    </>
  );
}
