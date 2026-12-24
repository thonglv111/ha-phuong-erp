// Duyệt chờ 5 giây, có Hoàn tác, dùng chung cho mọi nơi (Hộp thư, Công việc, ngăn chứng từ).
// Theo `deferred-decisions.tsx` của qt-mold. Kho nằm ngoài cây React nên đổi màn vẫn đếm tiếp; đóng hay tải lại
// trang thì gửi ngay bằng `fetch(keepalive)`, không mất việc người duyệt đã thấy là xong.
//
// Chỉ Duyệt phải chờ. Trả lại, hỏi ý kiến, chuyển gửi ngay.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";

import { ApiError } from "../../api/client";
import { duyetViecApi } from "../../api/duyetViec";
import { phatToast } from "../../lib/toastNoi";
import "./hoan-duyet.css";

export const CHO_HOAN_TAC_MS = 5000;

export interface ViecHoanDuyet {
  taskId: string;
  /** Tên đơn nói trong thông báo, vd "Đơn mua hàng PMH-0001". */
  tieuDe: string;
  yKien?: string;
  /** Ô người duyệt phải điền; chỉ gửi được khi duyệt từng việc. */
  nhap?: Record<string, unknown>;
}

export interface KetQuaDuyet {
  xong: string[];
  hong: { taskId: string; tieuDe: string; message: string }[];
}

interface Nhom {
  id: number;
  token: string;
  viec: ViecHoanDuyet[];
  hen: ReturnType<typeof setTimeout>;
}

const nhom = new Map<number, Nhom>();
/** Đã bấm mà chưa có câu trả lời: dòng của chúng đọc là "Đã duyệt". */
let dangCho: ReadonlySet<string> = new Set();
/** Các nhóm còn hoàn tác được, cho thông báo. */
let chuaGui: readonly Nhom[] = [];
const ngheKho = new Set<() => void>();
const ngheKetQua = new Set<(kq: KetQuaDuyet) => void>();
let so = 0;

function bao() {
  chuaGui = [...nhom.values()];
  for (const f of ngheKho) f();
}
function doiDangCho(them: readonly string[], bo: readonly string[]) {
  const moi = new Set(dangCho);
  for (const i of them) moi.add(i);
  for (const i of bo) moi.delete(i);
  dangCho = moi;
}

function cauLoi(e: unknown): string {
  return e instanceof ApiError || e instanceof Error ? e.message : "Chưa thực hiện được. Thử lại.";
}

async function gui(n: Nhom) {
  nhom.delete(n.id);
  clearTimeout(n.hen);
  bao();
  const kq: KetQuaDuyet = { xong: [], hong: [] };
  const ten = (id: string) => n.viec.find((v) => v.taskId === id)?.tieuDe ?? "đơn";
  try {
    // Một lượt nhiều việc đi một đường: loại "được cả hoặc không phiếu nào" (tạm ứng) cần máy chủ thấy cả lô.
    if (n.viec.length === 1) {
      const v = n.viec[0]!;
      await duyetViecApi.lam(n.token, v.taskId, "approve", { comment: v.yKien, inputs: v.nhap });
      kq.xong.push(v.taskId);
    } else {
      const ra = await duyetViecApi.nhieu(n.token, n.viec.map((v) => v.taskId));
      kq.xong = ra.done;
      kq.hong = ra.failed.map((f) => ({ ...f, tieuDe: ten(f.taskId) }));
    }
  } catch (e) {
    kq.hong = n.viec.map((v) => ({ taskId: v.taskId, tieuDe: v.tieuDe, message: cauLoi(e) }));
  }
  doiDangCho([], n.viec.map((v) => v.taskId));
  bao();
  for (const h of kq.hong) phatToast(`Không duyệt được ${h.tieuDe}. ${h.message}`, "warn");
  for (const f of ngheKetQua) f(kq);
}

/** Gửi ngay mọi nhóm còn đang chờ: trang sắp đóng. */
export function guiHetKhiRoi() {
  for (const n of [...nhom.values()]) {
    nhom.delete(n.id);
    clearTimeout(n.hen);
    if (n.viec.length === 1) {
      const v = n.viec[0]!;
      duyetViecApi.guiKhiRoi(n.token, v.taskId, { comment: v.yKien, inputs: v.nhap });
    } else {
      duyetViecApi.guiKhiRoi(n.token, "bulk", { taskIds: n.viec.map((v) => v.taskId), decision: "approve" });
    }
  }
  bao();
}

export function hoanTac(id: number) {
  const n = nhom.get(id);
  if (!n) return;
  clearTimeout(n.hen);
  nhom.delete(id);
  doiDangCho([], n.viec.map((v) => v.taskId));
  bao();
}

/** Bấm Duyệt: báo đã duyệt ngay, 5 giây sau mới gửi. */
export function duyetSau5Giay(token: string, viec: readonly ViecHoanDuyet[]) {
  const moi = viec.filter((v) => !dangCho.has(v.taskId));
  if (!moi.length) return;
  dungThongBao();
  const n: Nhom = { id: ++so, token, viec: [...moi], hen: setTimeout(() => void gui(n), CHO_HOAN_TAC_MS) };
  nhom.set(n.id, n);
  doiDangCho(moi.map((v) => v.taskId), []);
  bao();
}

const dangKy = (f: () => void) => {
  ngheKho.add(f);
  return () => void ngheKho.delete(f);
};

/** Mã các việc đã bấm Duyệt mà chưa xong. */
export function useDangChoDuyet(): ReadonlySet<string> {
  return useSyncExternalStore(dangKy, () => dangCho);
}

/** Gọi sau khi một lượt duyệt đã tới máy chủ (được hay không), để màn nạp lại. */
export function useKhiDuyetXong(goi: (kq: KetQuaDuyet) => void) {
  const ref = useRef(goi);
  ref.current = goi;
  useEffect(() => {
    const f = (kq: KetQuaDuyet) => ref.current(kq);
    ngheKetQua.add(f);
    return () => void ngheKetQua.delete(f);
  }, []);
}

/** Chân ngăn, chân hộp: nơi đặt nút chính. Thanh Hoàn tác phải đứng trên chúng. */
const CHAN_NUT = '.dy-quyet--day, .ht-doc__day, footer, [class*="__foot"], [class*="__chan"], [class*="-foot"]';

/** Đẩy thanh lên trên mọi chân nút nó đang đè. Chân hiện ra sau (sang việc kế tiếp) nên đo lại theo nhịp. */
function neChanNut(thanh: HTMLElement) {
  thanh.style.bottom = "";
  for (let lan = 0; lan < 3; lan++) {
    const t = thanh.getBoundingClientRect();
    let tren = Infinity;
    for (const chan of document.querySelectorAll<HTMLElement>(CHAN_NUT)) {
      const c = chan.getBoundingClientRect();
      const de = c.height > 0 && c.left < t.right && c.right > t.left && c.top < t.bottom && c.bottom > t.top;
      if (de && chan.querySelector("button, a, input, textarea")) tren = Math.min(tren, c.top);
    }
    if (tren === Infinity) return;
    thanh.style.bottom = `${window.innerHeight - tren + 8}px`;
  }
}

function ThongBao() {
  const ds = useSyncExternalStore(dangKy, () => chuaGui);
  const thanh = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!ds.length) return;
    const ne = () => thanh.current && neChanNut(thanh.current);
    ne();
    const nhip = setInterval(ne, 250);
    window.addEventListener("resize", ne);
    return () => { clearInterval(nhip); window.removeEventListener("resize", ne); };
  }, [ds]);
  return (
    <div ref={thanh} className="dy-hoan" role="status" aria-live="polite">
      {ds.map((n) => (
        <div key={n.id} className="dy-hoan__muc">
          <span>{n.viec.length === 1 ? `Đã duyệt ${n.viec[0]!.tieuDe}` : `Đã duyệt ${n.viec.length} đơn`}</span>
          <button type="button" className="dy-hoan__nut" onClick={() => hoanTac(n.id)}>Hoàn tác</button>
        </div>
      ))}
    </div>
  );
}

let goc: Root | null = null;
/** Gắn một lần, ở ngoài cây của app: mọi màn dùng được mà không phải bọc thêm gì. */
function dungThongBao() {
  if (goc || typeof document === "undefined") return;
  const cho = document.createElement("div");
  document.body.appendChild(cho);
  goc = createRoot(cho);
  goc.render(<ThongBao />);
  window.addEventListener("pagehide", guiHetKhiRoi);
  window.addEventListener("beforeunload", guiHetKhiRoi);
}
