// Lưới người của dải ghi và của phần sửa một lần ghi: mỗi người một dòng Tốt, Hỏng. Chia cột đổ từ trên
// xuống nên thứ tự trong trang là thứ tự đọc, cũng là thứ tự Tab.
import {
  forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState,
  type ChangeEvent, type KeyboardEvent,
} from "react";
import { OGoDinhDang } from "../../components/OGoDinhDang";
import { Icon } from "../../components/Icons";
import { dinhDangSo, viTriConTro, type SoGo, type SoNguoiGo } from "./tinhTungNguoi";

export interface DongLuoi {
  id: number;
  ten: string;
  /** Chữ xám sau tên: mã (khi trùng tên), tổ (người tổ khác). */
  phu: string[];
  nghi: string | null;
  coO: boolean;
  /** Có nút × để bỏ người vừa thêm. */
  bo: boolean;
}

export interface LuoiNguoiRef {
  /** Ô Tốt của người đầu tiên có ô. */
  vaoDau: () => void;
  /** Ô Tốt của một người; false khi dòng chưa vẽ. */
  vaoNguoi: (id: number) => boolean;
}

/** 1 cột tới 4 người, 2 cột tới 12, đông hơn thì 3 cột nếu khung rộng từ 1080px. */
export function soCot(soNguoi: number, rong: number): number {
  if (soNguoi <= 4) return 1;
  return soNguoi > 12 && rong >= 1080 ? 3 : 2;
}

export const LuoiNguoi = forwardRef<LuoiNguoiRef, {
  dong: DongLuoi[];
  so: SoNguoiGo;
  onSo?: (id: number, cot: keyof SoGo, chu: string) => void;
  onBo?: (id: number) => void;
  /** Enter hoặc mũi tên xuống ở người cuối. */
  onCuoi?: () => void;
  /** Chỉ xem: số là chữ, không có ô. */
  chiDoc?: boolean;
}>(function LuoiNguoi({ dong, so, onSo, onBo, onCuoi, chiDoc }, ref) {
  const khung = useRef<HTMLDivElement>(null);
  const [rong, setRong] = useState(0);
  useLayoutEffect(() => {
    const el = khung.current;
    if (!el) return;
    setRong(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setRong(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(ref, () => ({
    vaoDau: () => khung.current?.querySelector<HTMLInputElement>('input[data-cot="tot"]')?.focus(),
    vaoNguoi: (id) => {
      const o = khung.current?.querySelector<HTMLInputElement>(`input[data-cot="tot"][data-id="${id}"]`);
      o?.focus();
      return !!o;
    },
  }));

  function phim(e: KeyboardEvent<HTMLInputElement>, cot: keyof SoGo) {
    // Ctrl+Enter là phím ghi của cả dải, để cho form bắt.
    if (e.ctrlKey || e.metaKey) return;
    if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const ds = [...(khung.current?.querySelectorAll<HTMLInputElement>(`input[data-cot="${cot}"]`) ?? [])];
    const ke = ds.indexOf(e.currentTarget) + (e.key === "ArrowUp" ? -1 : 1);
    if (ke >= ds.length) onCuoi?.();
    else ds[ke]?.focus();
  }

  /** Chấm nghìn ngay khi gõ, giữ con trỏ đúng chỗ. Bộ gõ đang giữ từ thì để nguyên chữ, chốt xong mới chấm. */
  function go(e: ChangeEvent<HTMLInputElement>, id: number, cot: keyof SoGo) {
    const el = e.target;
    if ((e.nativeEvent as InputEvent).isComposing) { onSo?.(id, cot, el.value); return; }
    const cu = el.value;
    const moi = dinhDangSo(cu);
    if (moi !== cu) {
      const tro = viTriConTro(cu, el.selectionStart ?? cu.length, moi);
      el.value = moi;
      el.setSelectionRange(tro, tro);
    }
    onSo?.(id, cot, moi);
  }

  const cot = soCot(dong.length, rong);
  const moiCot = Math.ceil(dong.length / cot);
  const cacCot = Array.from({ length: cot }, (_, i) => dong.slice(i * moiCot, (i + 1) * moiCot)).filter((c) => c.length > 0);

  return (
    <div ref={khung} className="sxx-tn__luoi">
      {cacCot.map((c, i) => (
        <div key={i} className="sxx-tn__cot">
          <div className="sxx-tn__dong sxx-tn__dong--dau" aria-hidden="true">
            <span>Người</span><span>Tốt</span><span>Hỏng</span><span />
          </div>
          {c.map((d) => (
            <div key={d.id} className={`sxx-tn__dong${d.nghi && !d.coO ? " nghi" : ""}`}>
              <span className="sxx-tn__ten" title={[d.ten, ...d.phu].join(" ")}>
                <span className="sxx-tn__hoten">{d.ten}</span>
                {d.phu.map((p) => <span key={p} className="sxx-tn__phu">{p}</span>)}
                {d.nghi && d.coO && <span className="sxx-tn__loi">{d.nghi}</span>}
              </span>
              {chiDoc ? (["tot", "hong"] as const).map((k) => (
                <span key={k} className="sxx-tn__gt">{so[d.id]?.[k] || "0"}</span>
              )) : d.coO ? (["tot", "hong"] as const).map((k) => (
                <OGoDinhDang key={k} className={`sxx-tn__so sxx-tn__so--${k}`} inputMode="decimal" data-cot={k} data-id={d.id}
                  aria-label={`${k === "tot" ? "Tốt" : "Hỏng"} của ${d.ten}`} value={so[d.id]?.[k] ?? ""}
                  onChange={(e) => go(e, d.id, k)} onKeyDown={(e) => phim(e, k)} onFocus={(e) => e.currentTarget.select()} />
              )) : <span className="sxx-tn__lydo">{d.nghi}</span>}
              {d.bo ? (
                <button type="button" className="sxx-tn__bo" tabIndex={-1} aria-label={`Bỏ ${d.ten}`} onClick={() => onBo?.(d.id)}>
                  <Icon name="x" size={14} />
                </button>
              ) : <span />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
});
