// Kích thước các phần của sơ đồ (px). Thẻ bước cao theo số dòng chữ để không chữ nào bị cắt.
export const CO = {
  rong: 280, buoc: 94, re: 32, nhan: 34, hoRe: 76,
  /** Khoảng giữa hai khối: đủ chỗ cho nút "Thêm bước"; sơ đồ chỉ xem thì chỉ cần một đoạn nối. */
  ho: 58, hoXem: 28,
  /** Dưới điểm gửi duyệt và dưới chỗ các nhánh gặp lại: chỉ có dấu cộng nhỏ. */
  hoDau: 16, hoGop: 26,
  /** Nhánh không có bước: câu ghi và nút "Thêm bước". */
  trong: 82, trongXem: 26,
} as const;

/** Hàng đầu của thẻ có số thứ tự (26) và khe 10; dòng có ảnh chữ cái bớt thêm 32, có dấu lưu ý bớt 26. */
const CHU_TEN = CO.rong - 26 - 36;
const CHU_DONG = CO.rong - 26;

let but: CanvasRenderingContext2D | null | undefined;
let phong = "";
const nho = new Map<string, number>();

function do_(chu: string, font: string): number {
  const khoa = `${font}|${chu}`;
  const san = nho.get(khoa);
  if (san !== undefined) return san;
  if (but === undefined) {
    but = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    phong = typeof document === "undefined" ? "sans-serif" : getComputedStyle(document.body).fontFamily || "sans-serif";
    // Số đo lấy trước khi phông của trang về là đo sai phông.
    if (typeof document !== "undefined") void document.fonts?.ready.then(() => nho.clear());
  }
  if (!but) return chu.length * 7.4;
  but.font = `${font} ${phong}`;
  const w = but.measureText(chu).width;
  nho.set(khoa, w);
  return w;
}

function soDong(chu: string, font: string, rong: number): number {
  if (!chu) return 0;
  let dong = 1;
  let dang = "";
  for (const tu of chu.split(/\s+/u)) {
    const thu = dang ? `${dang} ${tu}` : tu;
    if (dang && do_(thu, font) > rong) {
      dong += 1;
      dang = tu;
    } else dang = thu;
  }
  return dong;
}

/** Bề ngang của nhánh không có bước: vừa tên nhánh, không hẹp hơn câu ghi trong nhánh. */
export const rongNhanh = (ten: string): number => Math.min(CO.rong, Math.max(160, Math.ceil(do_(ten, "400 13px")) + 30));

export function caoBuoc(c: { title: string; who: string; reject: string; anh?: string; nhac?: string }): number {
  const a = Math.max(1, soDong(c.title, "400 14px", CHU_TEN - (c.nhac ? 26 : 0)));
  const b = soDong(c.who, "400 13px", CHU_DONG - (c.anh ? 32 : 0));
  const d = soDong(c.reject, "400 13px", CHU_DONG);
  const ai = Math.min(b, 3) * 18;
  return 2 + 20 + Math.max(26, a * 20) + 1 + 16 + (c.anh ? Math.max(24, ai) : ai) + (b ? 4 : 0) + d * 18;
}
