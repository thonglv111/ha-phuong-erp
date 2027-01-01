// Mảnh dùng chung của màn Quy trình duyệt: nạp dữ liệu, chip, dải tab, công tắc.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export interface TaiVe<T> {
  data: T | undefined;
  loi: string | null;
  dangTai: boolean;
  nap: () => void;
}

/** Gọi `goi` mỗi khi `khoa` đổi. Giữ kết quả cũ trong lúc nạp lại để màn không giật; đổi khoá thì bỏ
 *  kết quả cũ (của loại/luồng khác). `khoa` null = chưa cần gọi. */
export function useTai<T>(khoa: string | null, goi: () => Promise<T>): TaiVe<T> {
  const [luot, setLuot] = useState(0);
  const [kq, setKq] = useState<{ khoa: string | null; data?: T; loi: string | null; xong: string }>({
    khoa: null, loi: null, xong: "",
  });
  const goiRef = useRef(goi);
  goiRef.current = goi;
  const dau = `${khoa}#${luot}`;
  useEffect(() => {
    if (khoa === null) return;
    let song = true;
    goiRef.current().then(
      (data) => { if (song) setKq({ khoa, data, loi: null, xong: dau }); },
      (e: unknown) => {
        if (!song) return;
        const loi = e instanceof Error && e.message ? e.message : "Không đọc được dữ liệu";
        setKq((cu) => ({ khoa, data: cu.khoa === khoa ? cu.data : undefined, loi, xong: dau }));
      },
    );
    return () => { song = false; };
  }, [khoa, dau]);
  const nap = useCallback(() => setLuot((n) => n + 1), []);
  const cung = kq.khoa === khoa;
  return {
    data: cung ? kq.data : undefined,
    loi: cung && kq.xong === dau ? kq.loi : null,
    dangTai: khoa !== null && kq.xong !== dau,
    nap,
  };
}

export type SacChip = "xanh" | "la" | "vang" | "cam" | "do" | "xam" | "slate" | "cham" | "tim" | "cyan" | "ngoc";

export function Chip({ sac, cham, children, title }: { sac: SacChip; cham?: boolean; children: ReactNode; title?: string }) {
  return (
    <span className={`qtd__chip qtd__chip--${sac}`} title={title}>
      {cham && <span className="qtd__cham" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function DaiTab<T extends string>({ ds, chon, onChon, nhan }: {
  ds: readonly { id: T; ten: string }[];
  chon: T;
  onChon: (id: T) => void;
  nhan: string;
}) {
  return (
    <div className="qtd__tabs" role="tablist" aria-label={nhan}>
      {ds.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={chon === t.id}
          className={`qtd__tab${chon === t.id ? " is-chon" : ""}`} onClick={() => onChon(t.id)}>
          {t.ten}
        </button>
      ))}
    </div>
  );
}

/** Một loại chứng từ cần duyệt khi luồng đang bật VÀ có ít nhất một bước; danh sách và trang luồng cùng dùng. */
export const canDuyetKhi = (bat: boolean, soBuoc: number) => bat && soBuoc > 0;

export function CongTac({ bat, onDoi, khoa, nhan }: { bat: boolean; onDoi: (v: boolean) => void; khoa?: boolean; nhan: string }) {
  return (
    <button type="button" role="switch" aria-checked={bat} disabled={khoa} className="qtd__gat"
      onClick={() => onDoi(!bat)}>
      <span className="qtd__gat-ray" aria-hidden="true"><span className="qtd__gat-num" /></span>
      <span>{nhan}</span>
    </button>
  );
}

/** Ngày giờ ngắn: "24/12" (thêm năm khi khác năm nay). */
export function ngayNgan(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hai = (n: number) => String(n).padStart(2, "0");
  const nam = d.getFullYear() === new Date().getFullYear() ? "" : `/${d.getFullYear()}`;
  return `${hai(d.getDate())}/${hai(d.getMonth() + 1)}${nam}`;
}

export function ngayGio(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hai = (n: number) => String(n).padStart(2, "0");
  return `${hai(d.getHours())}:${hai(d.getMinutes())} ${ngayNgan(iso)}`;
}
