// Tab Trạng thái (chỉ đọc): sơ đồ trạng thái của loại chứng từ bên trái, từng trạng thái đi tiếp đâu bên
// phải. Theo `flow/states-tab.tsx` của qt-mold; phần mềm mình không có tham số hay việc tự làm theo trạng
// thái nên cột phải chỉ có chip, người duyệt và các bước đi tiếp. Sơ đồ vẽ bằng SVG, không thư viện.
import { useCallback, useMemo, useRef, useState } from "react";

import { duyetApi, type TrangThaiLoai } from "../../../api/duyet";
import { EmptyState } from "../../../components/EmptyState";
import { Chip, useTai, type SacChip } from "../chung";

const RONG = 168;
const CAO = 40;
const HANG = 104;
const COT = 184;
const LAN = 96;

interface Canh { tu: string; den: string; chu: string }

/** Xếp hàng: trạng thái đầu ở trên, mỗi bước đi tới xuống thêm một hàng; bước quay lại đi làn bên trái,
 *  bước nhảy cóc đi làn bên phải. */
function xep(d: TrangThaiLoai) {
  const canh: Canh[] = [];
  for (const m of d.moves) {
    const cu = canh.find((c) => c.tu === m.from && c.den === m.to);
    if (cu) cu.chu = `${cu.chu} / ${m.label}`;
    else canh.push({ tu: m.from, den: m.to, chu: m.label });
  }
  // Cạnh quay lại là cạnh trỏ về một trạng thái đang nằm trên đường đang đi.
  const lui = new Set<Canh>();
  const dang = new Set<string>();
  const xong = new Set<string>();
  const di = (k: string) => {
    if (xong.has(k)) return;
    dang.add(k);
    for (const c of canh.filter((x) => x.tu === k)) {
      if (dang.has(c.den)) lui.add(c);
      else di(c.den);
    }
    dang.delete(k);
    xong.add(k);
  };
  d.states.forEach((s) => di(s.key));
  const hang = new Map<string, number>(d.states.map((s) => [s.key, 0]));
  for (let lap = 0; lap < d.states.length; lap += 1) {
    for (const c of canh) {
      if (!lui.has(c)) hang.set(c.den, Math.max(hang.get(c.den) ?? 0, (hang.get(c.tu) ?? 0) + 1));
    }
  }
  const theoHang: string[][] = [];
  for (const s of d.states) (theoHang[hang.get(s.key)!] ??= []).push(s.key);
  const rongNhat = Math.max(...theoHang.map((h) => h?.length ?? 0), 1);
  const ben = (c: Canh) => (lui.has(c) || hang.get(c.den)! <= hang.get(c.tu)! ? "trai" : hang.get(c.den)! - hang.get(c.tu)! > 1 ? "phai" : null);
  const trai = canh.filter((c) => ben(c) === "trai");
  const phai = canh.filter((c) => ben(c) === "phai");
  const leTrai = trai.length * LAN + 24;
  const giua = leTrai + (rongNhat * COT) / 2;
  const cho = new Map<string, { x: number; y: number }>();
  theoHang.forEach((h, i) => h.forEach((k, j) => cho.set(k, { x: giua + (j - (h.length - 1) / 2) * COT, y: 24 + i * HANG })));
  const rong = leTrai + rongNhat * COT + phai.length * LAN + 24;
  const cao = 24 + theoHang.length * HANG;

  const ve = canh.map((c) => {
    const a = cho.get(c.tu)!;
    const b = cho.get(c.den)!;
    const b_ = ben(c);
    if (!b_) {
      const mid = b.y - (HANG - CAO) / 2;
      return { ...c, d: `M${a.x} ${a.y + CAO}V${mid}H${b.x}V${b.y}`, x: b.x, y: mid };
    }
    const i = (b_ === "trai" ? trai : phai).indexOf(c);
    const x = b_ === "trai" ? leTrai - i * LAN - LAN / 2 : leTrai + rongNhat * COT + i * LAN + LAN / 2;
    const dau = b_ === "trai" ? -1 : 1;
    const y1 = a.y + CAO / 2 + 8;
    const y2 = b.y + CAO / 2 - 8;
    return { ...c, d: `M${a.x + (dau * RONG) / 2} ${y1}H${x}V${y2}H${b.x + (dau * RONG) / 2}`, x, y: (y1 + y2) / 2 };
  });
  return { cho, ve, rong, cao };
}

export function TrangThai({ token, loai, onLuong }: { token: string; loai: string; onLuong: () => void }) {
  const tai = useTai<TrangThaiLoai>(`trang-thai:${loai}`, () => duyetApi.states(token, loai));
  const [sang, setSang] = useState<string | null>(null);
  const khoi = useRef(new Map<string, HTMLElement>());
  const so = useMemo(() => (tai.data?.states.length ? xep(tai.data) : null), [tai.data]);

  // Thu sơ đồ cho vừa bề ngang, không dưới 70% (hẹp hơn nữa thì cuộn).
  const [ti, setTi] = useState(1);
  const theo = useRef<ResizeObserver | null>(null);
  const rong = so?.rong ?? 0;
  const khung = useCallback((k: HTMLElement | null) => {
    theo.current?.disconnect();
    if (!k || !rong || typeof ResizeObserver === "undefined") return;
    theo.current = new ResizeObserver(() => setTi(Math.max(0.7, Math.min(1, (k.clientWidth - 24) / rong))));
    theo.current.observe(k);
  }, [rong]);

  if (tai.loi) return <EmptyState trangThai="loi" loi={tai.loi} onThuLai={tai.nap} />;
  const d = tai.data;
  if (!d || !so) {
    return d
      ? <EmptyState trangThai="rong" title="Loại này chưa khai trạng thái" />
      : <EmptyState trangThai="dang-tai" nhanTai="Đang tải trạng thái" />;
  }
  const tenCua = (k: string) => d.states.find((s) => s.key === k)?.label ?? k;
  const chon = (k: string) => {
    setSang(k);
    khoi.current.get(k)?.scrollIntoView({ block: "nearest" });
  };
  return (
    <div className="qtl__hai">
      <section ref={khung} className="qtl__tt-so" aria-label="Sơ đồ trạng thái">
        <div style={{ width: so.rong * ti, height: so.cao * ti, margin: "0 auto" }}>
        <div className="qtl__tt-to" style={{ width: so.rong, height: so.cao, transform: `scale(${ti})` }}>
          <svg width={so.rong} height={so.cao} className="qtl__net" aria-hidden="true">
            <defs>
              <marker id="qtl-tt-mui" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 0L10 5L0 10z" className="qtl__tt-mui" />
              </marker>
            </defs>
            {so.ve.map((c) => (
              <path key={`${c.tu}>${c.den}`} d={c.d} fill="none" markerEnd="url(#qtl-tt-mui)"
                className={`qtl__duong${sang ? (c.tu === sang ? " is-sang" : " is-mo") : ""}`} />
            ))}
          </svg>
          {so.ve.map((c) => (
            <span key={`${c.tu}>${c.den}`} className={`qtl__tt-chu${sang && c.tu !== sang ? " is-mo" : ""}`}
              style={{ left: c.x, top: c.y }}>{c.chu}</span>
          ))}
          {d.states.map((s) => {
            const o = so.cho.get(s.key)!;
            return (
              <button key={s.key} type="button" aria-pressed={sang === s.key}
                className={`qtl__tt-o qtd__chip--${s.tone as SacChip}${sang === s.key ? " is-chon" : ""}`}
                style={{ left: o.x - RONG / 2, top: o.y, width: RONG, height: CAO }} onClick={() => chon(s.key)}>
                {s.label}
              </button>
            );
          })}
        </div>
        </div>
      </section>
      <section className="qtl__tt-cot" aria-label="Theo trạng thái">
        <h2>Theo trạng thái</h2>
        {d.states.map((s) => {
          const tiep = d.moves.filter((m) => m.from === s.key);
          return (
            <article key={s.key} className={sang === s.key ? "is-chon" : undefined} onClick={() => setSang(s.key)}
              ref={(e) => { if (e) khoi.current.set(s.key, e); else khoi.current.delete(s.key); }}>
              <header>
                <Chip sac={s.tone as SacChip} cham>{s.label}</Chip>
                {s.key === "cho_duyet" && (
                  <button type="button" className="qtl__link" onClick={onLuong}>Ai duyệt: xem Luồng duyệt</button>
                )}
              </header>
              {tiep.length ? (
                <ul>
                  {tiep.map((m) => <li key={`${m.to}:${m.label}`}>{m.label} sang {tenCua(m.to)}</li>)}
                </ul>
              ) : <p className="qtl__phu">Trạng thái cuối</p>}
            </article>
          );
        })}
      </section>
    </div>
  );
}
