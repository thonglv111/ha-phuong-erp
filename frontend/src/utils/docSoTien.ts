// Đọc số tiền thành chữ tiếng Việt cho dòng "Bằng chữ" trên báo giá in.
// Cách đọc theo hoá đơn thường gặp: "linh" cho hàng chục 0, "mốt" / "tư" / "lăm" ở hàng đơn vị,
// nhóm giữa số đọc đủ "không trăm" (1.005.000 = một triệu không trăm linh năm nghìn).

const SO = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

/** Đọc một nhóm 0..999. `du` = nhóm đứng sau nhóm khác nên phải đọc đủ "không trăm", "linh". */
function docNhom(n: number, du: boolean): string {
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const dv = n % 10;
  const ra: string[] = [];
  if (tram > 0 || du) ra.push(`${SO[tram]} trăm`);
  if (chuc === 0) {
    if (dv > 0 && ra.length > 0) ra.push("linh");
  } else if (chuc === 1) {
    ra.push("mười");
  } else {
    ra.push(`${SO[chuc]} mươi`);
  }
  if (dv > 0) {
    if (dv === 1 && chuc > 1) ra.push("mốt");
    else if (dv === 4 && chuc > 1) ra.push("tư");
    else if (dv === 5 && chuc > 0) ra.push("lăm");
    else ra.push(SO[dv]);
  }
  return ra.join(" ");
}

/** Phần dưới một tỷ (0..999.999.999), ba nhóm triệu / nghìn / đơn vị; nhóm bằng 0 thì bỏ. */
function docDuoiTy(n: number, du: boolean): string {
  const nhom: [number, string][] = [
    [Math.floor(n / 1_000_000), "triệu"],
    [Math.floor((n % 1_000_000) / 1000), "nghìn"],
    [n % 1000, ""],
  ];
  const ra: string[] = [];
  for (const [g, ten] of nhom) {
    if (g === 0) continue;
    ra.push(docNhom(g, du || ra.length > 0) + (ten ? ` ${ten}` : ""));
  }
  return ra.join(" ");
}

function docNguyen(n: number): string {
  if (n < 1_000_000_000) return docDuoiTy(n, false);
  const ty = Math.floor(n / 1_000_000_000);
  const du = n % 1_000_000_000;
  return `${docNguyen(ty)} tỷ` + (du > 0 ? ` ${docDuoiTy(du, true)}` : "");
}

/** 15400000 ⇒ "Mười lăm triệu bốn trăm nghìn đồng". Số lẻ làm tròn tới đồng; số âm có chữ "Âm". */
export function docSoTien(soTien: number): string {
  const n = Math.round(Math.abs(soTien));
  const chu = n === 0 ? "không" : docNguyen(n);
  const cau = `${soTien < 0 && n > 0 ? "âm " : ""}${chu} đồng`;
  return cau.charAt(0).toUpperCase() + cau.slice(1);
}
