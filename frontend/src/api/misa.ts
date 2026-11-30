// Nhập / xuất qua lại với MISA (docs/spec-dong-bo-misa.md, 30/11/2026). Máy chủ: `routers/misa.py`.
import { ApiError, authed, refreshSession } from "./client";
import type { ImportExcelOut } from "./rebuildCatalog";

export type DuongMisa = "khach-hang" | "nha-cung-cap" | "vat-tu" | "so-du/phai_thu" | "so-du/phai_tra";

interface NhapMisaOut {
  hop_le: boolean;
  da_ghi: boolean;
  tong_dong: number;
  tao_moi: number;
  cap_nhat: number;
  khong_doi: number;
  loi: { dong: number; ly_do: string }[];
  canh_bao: { dong: number; ly_do: string }[];
  ngay: string | null;
  tong_no: number;
  tong_co: number;
  thay_cu: number;
}

const tien = (n: number) => n.toLocaleString("vi-VN");

export const misa = {
  /** Tải file theo khuôn MISA. Trả blob + tên file máy chủ đặt. */
  async xuat(token: string, duong: Exclude<DuongMisa, `so-du/${string}`>): Promise<{ blob: Blob; ten: string }> {
    const goc = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");
    const goi = (bearer: string) => fetch(`${goc}/api/misa/${duong}.xlsx`, {
      credentials: "include", cache: "no-store", headers: { Authorization: `Bearer ${bearer}` },
    });
    let r = await goi(token);
    if (r.status === 401) {
      const moi = await refreshSession().catch(() => null);
      if (moi) r = await goi(moi.access_token);
    }
    if (!r.ok) throw new ApiError(`Xuất file thất bại (mã ${r.status}).`, r.status);
    const khop = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "");
    return { blob: await r.blob(), ten: khop ? khop[1] : `${duong}.xlsx` };
  },

  /** Nhập file MISA. `preview` chạy y lượt thật rồi bỏ, `commit` mới ghi. Đổi về khuôn kết quả
   *  chung của hộp Nhập Excel. Số dư công nợ thêm một dòng nhắc ngày và tổng tiền. */
  async nhap(token: string, duong: DuongMisa, file: File, mode: "preview" | "commit"): Promise<ImportExcelOut> {
    const form = new FormData();
    form.append("file", file);
    const kq = await authed<NhapMisaOut>(`/api/misa/${duong}?mode=${mode}`, token, { method: "POST", body: form });
    const canhBao = kq.canh_bao.map((c) => ({ dong: c.dong, noi_dung: c.ly_do }));
    // Số dư: dòng dư 0/0 máy chủ đếm vào khong_doi nhưng thực ra là bỏ qua — tách ra câu riêng để
    // hộp nhập không in "289 không đổi".
    const soDu = Boolean(kq.ngay);
    if (kq.ngay && kq.hop_le) {
      const [y, m, d] = kq.ngay.split("-");
      canhBao.unshift({
        dong: 0,
        noi_dung: `Số dư ngày ${d}/${m}/${y}: ${kq.tao_moi} đối tượng, dư Nợ ${tien(kq.tong_no)}, dư Có ${tien(kq.tong_co)}`
          + (kq.khong_doi > 0 ? `; bỏ qua ${kq.khong_doi} dòng dư bằng 0` : "")
          + (kq.thay_cu > 0 ? `. Thay ${kq.thay_cu} dòng số dư cũ.` : "."),
      });
    }
    return {
      hop_le: kq.hop_le, da_ghi: kq.da_ghi, tao_moi: kq.tao_moi, cap_nhat: kq.cap_nhat,
      tong_dong: soDu ? kq.tong_dong - kq.khong_doi : kq.tong_dong,
      khong_doi: soDu ? 0 : kq.khong_doi,
      loi: kq.loi.map((l) => ({ sheet: "", dong: l.dong, cot: "", ly_do: l.ly_do })),
      // Mảng rỗng để hộp nhập in đủ "thêm mới / cập nhật / không đổi".
      thay_doi: [],
      canh_bao: canhBao,
    };
  },
};
