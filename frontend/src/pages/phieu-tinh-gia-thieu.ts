/** Vì sao một sản phẩm của phiếu tính giá còn thiếu khổ hoặc tiền giấy. `null` = không thiếu. */
export function lyDoThieu(
  c: {
    ten: string;
    giay_id: number | null;
    dai_thanh_pham: number;
    rong_thanh_pham: number;
    kho_nguyen_dai: number;
    kho_nguyen_rong: number;
  },
  /** `co_giay` của kết quả tính gần nhất: false = tiền giấy ra 0đ. */
  coTienGiay: boolean | undefined,
  canhBao: string[],
): string | null {
  const thieu: string[] = [];
  if (c.giay_id == null) thieu.push("Chưa chọn giấy.");
  if (c.dai_thanh_pham <= 0 || c.rong_thanh_pham <= 0) thieu.push("Chưa đủ khổ thành phẩm.");
  // Giấy tính theo tờ không cần khổ nguyên: tiền giấy đã ra thì khổ trống không phải là thiếu.
  if (coTienGiay !== true && (c.kho_nguyen_dai <= 0 || c.kho_nguyen_rong <= 0)) thieu.push("Chưa nhập Dài nguyên, Rộng nguyên.");
  if (thieu.length) return thieu.join(" ");
  if (coTienGiay !== false) return null;
  const dau = `Thành phần '${c.ten}': `;
  const noi = canhBao.filter((w) => w.startsWith(dau) && w.includes("tiền")).map((w) => w.slice(dau.length));
  return noi.join(" ") || "Tiền giấy đang ra 0đ.";
}
