// Phần tính thuần của trang bài ghép: không dính React để kiểm được riêng.
import type { BaiGhep2VatTuHieuLuc } from "../../../api/client";
import type { BaiThieu, BaiTrongLenh } from "../../../api/lsxGhep";

export interface NhapBai {
  giay_id: number | null;
  kho_in_dai: number | null;
  kho_in_rong: number | null;
  /** Chữ trong ô: trống = máy tính, 0 = không bù. */
  bu_hao: string;
  /** null = tách ngay sau In. */
  tach_sau_cong_doan_id: number | null;
  ghi_chu: string;
  /** `lsx_id` → chữ trong ô. 0 hiện thành ô trống. */
  so_con: Record<number, string>;
}

export function nhapTuBai(d: BaiTrongLenh): NhapBai {
  const hao = d.hao_hut_setup == null && d.hao_hut_chay == null
    ? "" : String((d.hao_hut_setup ?? 0) + (d.hao_hut_chay ?? 0));
  return {
    giay_id: d.giay_id,
    kho_in_dai: d.kho_in_dai,
    kho_in_rong: d.kho_in_rong,
    bu_hao: hao,
    tach_sau_cong_doan_id: d.tach_sau_cong_doan_id,
    ghi_chu: d.ghi_chu ?? "",
    so_con: Object.fromEntries(d.thanh_vien.map((t) => [t.lsx_id, t.so_con_tren_to ? String(t.so_con_tren_to) : ""])),
  };
}

/** Chỉ gửi trường đã đổi. null = chưa đổi gì. */
export function bodyLuuBai(d: BaiTrongLenh, n: NhapBai): Record<string, unknown> | null {
  const goc = nhapTuBai(d);
  const body: Record<string, unknown> = {};
  for (const k of ["giay_id", "kho_in_dai", "kho_in_rong", "tach_sau_cong_doan_id"] as const) {
    if (n[k] !== goc[k]) body[k] = n[k];
  }
  if (n.bu_hao !== goc.bu_hao) body.bu_hao = n.bu_hao === "" ? null : Number(n.bu_hao);
  if (n.ghi_chu !== goc.ghi_chu) body.ghi_chu = n.ghi_chu || null;
  const con = d.thanh_vien
    .filter((t) => (n.so_con[t.lsx_id] ?? "") !== goc.so_con[t.lsx_id])
    .map((t) => ({ lsx_id: t.lsx_id, so_con_tren_to: Number(n.so_con[t.lsx_id] || 0) }));
  if (con.length) body.so_con = con;
  return Object.keys(body).length ? body : null;
}

/** Danh sách ô "Tách sau bước" = đúng đoạn làm chung máy chủ trả. Giá trị rỗng của bài nghĩa là bước đầu. */
export function luaChonTach(d: Pick<BaiTrongLenh, "doan_chung">): { value: number; label: string }[] {
  return d.doan_chung.map((b) => ({ value: b.cong_doan_id, label: b.ten }));
}

export interface KhoaBai {
  chu: string;
  /** Màn phải mở để gỡ khoá. */
  man: "xep-lich" | "ke-hoach-vat-tu";
  nut: string;
}

/** Vì sao trang bài chỉ đọc và phải làm gì tiếp. null = không khoá. */
export function khoaCuaBai(d: { trang_thai: string; giu_cho_bat: boolean }): KhoaBai | null {
  if (d.trang_thai === "da_phat_hanh") {
    return { chu: "Bài đã phát hành nên chỉ xem được. Muốn sửa thì thu hồi bài ở Xếp lịch trước.", man: "xep-lich", nut: "Mở Xếp lịch" };
  }
  if (d.trang_thai === "da_lap_ke_hoach") {
    return { chu: "Bài đã nằm trong kế hoạch nên chỉ xem được. Muốn sửa thì gỡ bài ở Xếp lịch trước.", man: "xep-lich", nut: "Mở Xếp lịch" };
  }
  if (d.giu_cho_bat) {
    return { chu: "Bài đang giữ hàng nên chỉ xem được. Muốn sửa thì mở Kế hoạch vật tư, xem theo Lệnh, bấm Nhả hàng ở dòng của bài này.", man: "ke-hoach-vat-tu", nut: "Mở Kế hoạch vật tư" };
  }
  return null;
}

export type DichThieu =
  | { o: "con"; lsxId: number }
  | { o: "giay" | "kho" | "lenh-trong-bai" }
  | { o: "buoc-chung"; stepKey: string }
  | { o: "buoc-lenh"; lsxId: number; stepKey: string }
  | { o: "lenh"; lsxId: number };

/** Một mục thiếu dẫn tới ô nào. */
export function dichCuaThieu(t: BaiThieu): DichThieu {
  if (t.ma === "thieu_ups" && t.lsx_id != null) return { o: "con", lsxId: t.lsx_id };
  if (t.lsx_id != null && t.step_key) return { o: "buoc-lenh", lsxId: t.lsx_id, stepKey: t.step_key };
  if (t.lsx_id != null) return { o: "lenh", lsxId: t.lsx_id };
  if (t.step_key) return { o: "buoc-chung", stepKey: t.step_key };
  if (t.ma === "thieu_giay") return { o: "giay" };
  if (t.ma === "thieu_kho_in") return { o: "kho" };
  return { o: "lenh-trong-bai" };
}

/** Chỉ phần vật tư của bước làm chung, số cần cộng lại theo đúng phần đó. */
export function vatTuPhanBai(vt: BaiGhep2VatTuHieuLuc): BaiGhep2VatTuHieuLuc {
  return {
    ...vt,
    items: vt.items.flatMap((i) => {
      const dong = i.dong.filter((x) => x.pham_vi === "bai_ghep");
      return dong.length ? [{ ...i, dong, tong_can: dong.reduce((s, x) => s + (Number(x.nhu_cau) || 0), 0) }] : [];
    }),
  };
}

export interface OXep { lsxId: number; con: number; w: number; h: number }
export interface ManhXep { lsxId: number; x: number; y: number; w: number; h: number }

/** Xếp minh hoạ các con lên tờ in: mỗi lệnh một dải, thử xoay và thử chồng dọc rồi chồng ngang.
 *  null = cách xếp đơn giản này không đặt hết được, trang chỉ hiện số con. */
export function xepTo(items: OXep[], W: number, H: number): ManhXep[] | null {
  const thu = (doc: boolean): ManhXep[] | null => {
    const A = doc ? W : H;
    const B = doc ? H : W;
    let vach = 0;
    const ra: ManhXep[] = [];
    for (const it of items) {
      let tot: { c: number; w: number; h: number; day: number } | null = null;
      for (const [w, h] of [[it.w, it.h], [it.h, it.w]]) {
        for (let c = 1; c <= it.con && c * w <= B; c++) {
          const day = Math.ceil(it.con / c) * h;
          if (!tot || day < tot.day - 0.01) tot = { c, w, h, day };
        }
      }
      if (!tot || vach + tot.day > A + 0.01) return null;
      for (let i = 0; i < it.con; i++) {
        const u = (i % tot.c) * tot.w;
        const v = vach + Math.floor(i / tot.c) * tot.h;
        ra.push(doc ? { lsxId: it.lsxId, x: v, y: u, w: tot.h, h: tot.w } : { lsxId: it.lsxId, x: u, y: v, w: tot.w, h: tot.h });
      }
      vach += tot.day;
    }
    return ra;
  };
  return thu(false) ?? thu(true);
}
