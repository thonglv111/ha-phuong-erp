/** Phép cộng trên dòng phiếu đang lập: hai dòng cùng `ton_khoa` ăn chung một số tồn máy chủ đưa.
 *  Không tính lại công thức tồn ở đây, chỉ trừ số đang gõ. */
import { flushSync } from "react-dom";

import type { HangCuaDon } from "../../../api/phieuGiaoHang";

export type DongLap = Omit<HangCuaDon, "giao_duoc" | "ton"> & { so: string };

/** Ô hiện chấm nghìn nên mỗi phím viết lại chữ: ghi số thô rồi đặt con trỏ về sau đúng số chữ số đã đứng
 *  trước nó. */
export function goSoGiuConTro(el: HTMLInputElement, ghi: (so: string) => void) {
  const truoc = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, "").length;
  flushSync(() => ghi(el.value.replace(/\D/g, "")));
  let viTri = 0;
  for (let dem = 0; viTri < el.value.length && dem < truoc; viTri++) if (/\d/.test(el.value[viTri])) dem++;
  el.setSelectionRange(viTri, viTri);
}

export const soCua = (d: DongLap) => Number(d.so) || 0;

/** Làm tròn nửa về số chẵn, đúng như máy chủ. */
const tron = (v: number) => {
  const san = Math.floor(v);
  return v - san > 0.5 || (v - san === 0.5 && san % 2 !== 0) ? san + 1 : san;
};

/** Thành tiền của dòng đang soạn, cùng phép tính với máy chủ (`phieu_giao_hang/tien.py`): chia từ tiền cả
 *  dòng đơn theo số cộng dồn, KHÔNG nhân đơn giá đã làm tròn. */
export function tienDong(d: DongLap): number {
  if (d.tien_dat == null || !d.so_dat) return soCua(d) * (d.don_gia ?? 0);
  const truoc = d.so_truoc ?? 0;
  return tron((d.tien_dat * (truoc + soCua(d))) / d.so_dat) - tron((d.tien_dat * truoc) / d.so_dat);
}

/** Phần tồn còn lại của món sau khi trừ mọi dòng cùng món, theo đơn vị của dòng `d`. Âm = thiếu. */
export function tonSauKhiGiao(dong: DongLap[], d: DongLap): { ton: number; conLai: number } {
  const cung = d.ton_khoa ? dong.filter((x) => x.ton_khoa === d.ton_khoa) : [d];
  const can = cung.reduce((t, x) => t + soCua(x) * x.he_so, 0);
  const lam = (v: number) => Math.round((v / d.he_so) * 1000) / 1000;
  return { ton: lam(d.ton_kha_dung), conLai: lam(d.ton_kha_dung - can) };
}

export interface MonThieu {
  khoa: string | null;
  ten: string;
  dvt: string;
  co: number;
  thieu: number;
}

/** Mỗi món thiếu một dòng, dù nằm ở mấy đơn. */
export function cacMonThieu(dong: DongLap[]): MonThieu[] {
  const ra: MonThieu[] = [];
  const da = new Set<string>();
  for (const d of dong) {
    const khoa = d.ton_khoa ?? `dong:${d.order_line_id}`;
    if (da.has(khoa)) continue;
    da.add(khoa);
    const { ton, conLai } = tonSauKhiGiao(dong, d);
    if (conLai < -1e-9) {
      ra.push({ khoa: d.ton_khoa, ten: d.ten, dvt: d.dvt ?? "", co: Math.floor(ton + 1e-9),
        thieu: Math.ceil(-conLai - 1e-9) });
    }
  }
  return ra;
}

/** "Giao phần có": chia tồn cho các dòng cùng món theo thứ tự trên phiếu; dòng không còn gì thì bỏ. */
export function giaoPhanCo(dong: DongLap[], khoa: string | null): DongLap[] {
  let con: number | null = null;
  return dong.flatMap((d) => {
    if (d.ton_khoa !== khoa) return [d];
    con ??= d.ton_kha_dung;
    const lay = Math.min(soCua(d), Math.floor(con / d.he_so + 1e-9));
    con -= lay * d.he_so;
    return lay > 0 ? [{ ...d, so: String(lay) }] : [];
  });
}

/** Đơn sản xuất có nhiều kho thành phẩm: đúng một kho còn hàng của phiếu thì lấy kho đó, hai kho cùng có thì
 *  để người lập chọn (null), không kho nào có thì kho đầu. */
export function khoTuChon(dong: DongLap[], khoIds: number[]): number | null {
  const co = khoIds.filter((k) => dong.some((d) => d.ton_kho?.some((t) => t.kho_id === k && t.so_luong > 0)));
  return co.length > 1 ? null : co[0] ?? khoIds[0] ?? null;
}

/** Tồn của dòng theo kho đang chọn; chưa chọn kho thì cộng các kho. */
export const theoKho = (d: DongLap, khoId: number | null): DongLap => (d.ton_kho
  ? { ...d, ton_kha_dung: d.ton_kho.reduce((t, k) => t + (khoId == null || k.kho_id === khoId ? k.so_luong : 0), 0) }
  : d);

export const thieuTon = (dong: DongLap[], d: DongLap) => tonSauKhiGiao(dong, d).conLai < -1e-9;
export const vuotConPhaiGiao = (d: DongLap) => soCua(d) > d.con_phai_giao;
