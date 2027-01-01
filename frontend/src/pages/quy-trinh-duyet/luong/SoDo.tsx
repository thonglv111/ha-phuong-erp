// Sơ đồ luồng: thẻ HTML đặt tuyệt đối trên một lớp SVG vẽ đường, vị trí lấy từ `layoutFlow`. Không thư
// viện đồ thị. Chuyển từ `flow/canvas.tsx` của qt-mold.
import { Fragment, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { ThieuNguoiDuyet } from "../../../api/duyet";
import { AlertCircle, AlertTriangle, CheckCircle2, GitBranch, Plus, Send, Split, XCircle } from "lucide-react";

import {
  indexNodes, layoutFlow, locate, placeKey,
  type FlowGraph, type FlowIssue, type Layout, type Place, type PlacedNode,
} from "../../../lib/so-do-duyet/index.ts";
import type { MoTa } from "./chu";
import { NHANH_KHAC } from "./duongChay";
import { CO, caoBuoc, rongNhanh } from "./kichThuoc";
import { loiTai, nhanhTrong, soBuoc } from "./sua";

export interface SoDoProps {
  graph: FlowGraph;
  issues: readonly FlowIssue[];
  /** Bước đang không ra người duyệt. */
  thieu?: readonly ThieuNguoiDuyet[];
  moTa: MoTa;
  chon: string | null;
  /** Bước đang mở menu từ chối: vẽ đường trả về của nó. Rê lên dòng "Từ chối thì" cũng vẽ. */
  tuChoiCua: string | null;
  zoom: number;
  chiXem: boolean;
  /** Đường một chứng từ thử đi qua: nút ngoài đường thì mờ. */
  duong?: ReadonlySet<string>;
  /** Làm mờ phần không đi qua và tô đường nối. */
  lamMo?: boolean;
  /** Nhánh chứng từ thử đã vào ở mỗi chỗ rẽ theo điều kiện. */
  nhanhDi?: Readonly<Record<string, string>>;
  /** So hai bản: nút (hoặc `re:nhanh`) thêm, bỏ hay đổi. */
  dau?: ReadonlyMap<string, "them" | "bo" | "doi">;
  /** Một lượt chạy: dòng hai của mỗi bước nói đã xảy ra gì, viền theo tình trạng. */
  tinhTrang?: ReadonlyMap<string, { chu: string; loai: "qua" | "cho" | "ket" | "chua" }>;
  onChon: (id: string | null) => void;
  onThem?: (cho: Place, neo: HTMLElement) => void;
  onMenu?: (id: string, neo: HTMLElement) => void;
  onTuChoi?: (id: string, neo: HTMLElement) => void;
}

interface Diem { x: number; y: number }

function veDuong(graph: FlowGraph, layout: Layout) {
  const dat = new Map(layout.nodes.map((n) => [n.id, n]));
  const cot = new Map(layout.slots.map((s) => [`${s.fork}:${s.branch}`, s]));
  const byId = indexNodes(graph);
  const duong: { id: string; d: string; tu: string; den: string; nhanh?: string }[] = [];
  const cong: { cho: Place; tai: Diem; gon: boolean }[] = [];
  const giua = (n: PlacedNode) => n.x + n.width / 2;
  for (const e of layout.edges) {
    const tu = dat.get(e.from);
    const den = dat.get(e.to);
    if (!tu || !den) continue;
    const nTu = byId.get(e.from)!;
    const nDen = byId.get(e.to)!;
    const laRe = nTu.kind === "condition" || nTu.kind === "parallel";
    const o = e.branch ? cot.get(`${e.from}:${e.branch}`) : undefined;
    const x1 = giua(tu);
    const y1 = tu.y + tu.height;
    const x2 = nDen.kind === "join" ? (o?.cx ?? x1) : giua(den);
    const y2 = den.y;
    const xs = !laRe && nTu.kind !== "join" && nDen.kind === "join" ? x1 : x2;
    const mid = laRe ? y1 + 16 : (y1 + y2) / 2;
    duong.push({
      id: e.id, tu: e.from, den: e.to, nhanh: e.branch,
      d: xs === x1 ? `M${x1} ${y1}V${y2}` : `M${x1} ${y1}V${mid}H${xs}V${y2}`,
    });
    const cho: Place = laRe ? { from: e.from, branch: e.branch! } : { from: e.from };
    const trong = laRe && o && nDen.kind === "join";
    const dauLuong = nTu.kind === "start" && nDen.kind !== "end";
    cong.push({
      cho,
      // Nút đứng ngay dưới khối nó nối tiếp, không trôi xuống đáy khi nhánh bên cạnh dài hơn.
      tai: trong ? { x: xs, y: o.y + CO.trong - 17 } : laRe ? { x: xs, y: y2 - 9 }
        : { x: xs, y: y1 + (nTu.kind === "start" && dauLuong ? CO.hoDau : nTu.kind === "join" ? CO.hoGop : nTu.kind === "start" ? y2 - y1 : CO.ho) / 2 },
      // Chỗ ít chèn (trước bước đầu, sau chỗ các nhánh gặp lại) chỉ có dấu cộng nhỏ.
      gon: (laRe && !trong) || dauLuong || nTu.kind === "join",
    });
  }
  return { duong, cong };
}

/** Chữ "Bị từ chối" đứng bên phải điểm cuối, rộng chừng này. */
const BI_TU_CHOI_O = 96;
const BI_TU_CHOI_RONG = 140;
const RONG_DAU = 184;
const RONG_CUOI = 124;
const THOANG = 12;
const LE = 24;
const LE_TREN = 16;

interface Hop { x: number; y: number; w: number; h: number }
const dung = (h: Hop, x1: number, y1: number, x2: number, y2: number) =>
  Math.max(x1, x2) > h.x - THOANG && Math.min(x1, x2) < h.x + h.w + THOANG
  && Math.max(y1, y2) > h.y - THOANG && Math.min(y1, y2) < h.y + h.h + THOANG;

/** Đường đứt nét của lần từ chối: ra từ mép trái thẻ, đi một làn không chạm thẻ nào, vào mép trái nơi trả về. */
function duongTuChoi(nodes: readonly PlacedNode[], tu: PlacedNode, den: PlacedNode, kieu: "dau" | "the" | "cuoi"): string {
  const hop = nodes.filter((n) => n.kind !== "join").map((n) => {
    const cx = n.x + n.width / 2;
    const h: Hop = n.kind === "start" ? { x: cx - RONG_DAU / 2, y: n.y, w: RONG_DAU, h: n.height }
      : n.kind === "end" ? { x: cx - RONG_CUOI / 2, y: n.y, w: BI_TU_CHOI_O + BI_TU_CHOI_RONG + RONG_CUOI / 2, h: 40 }
        : { x: n.x, y: n.y, w: n.width, h: n.height };
    return { id: n.id, h };
  });
  const khac = hop.filter((i) => i.id !== tu.id && i.id !== den.id);
  const y1 = tu.y + tu.height / 2;
  const hopDen = hop.find((i) => i.id === den.id)!.h;
  const x2 = kieu === "dau" ? hopDen.x - 6 : kieu === "cuoi" ? den.x + den.width / 2 + BI_TU_CHOI_O + 8 : den.x - 2;
  const y2 = kieu === "cuoi" ? den.y + 52 : den.y + (kieu === "dau" ? den.height / 2 : Math.min(den.height / 2, 40));
  const lan = new Set<number>([Math.min(...hop.map((i) => i.h.x)) - 16]);
  for (const i of hop) {
    lan.add(i.h.x - 16);
    lan.add(i.h.x + i.h.w + 16);
  }
  const trong = (l: number) => khac.every((i) =>
    !dung(i.h, l, y1, l, y2) && !dung(i.h, Math.min(l, tu.x), y1, Math.max(l, tu.x), y1)
    && (kieu === "cuoi" || !dung(i.h, Math.min(l, x2), y2, Math.max(l, x2), y2)));
  const muon = [...lan].filter((l) => l <= tu.x - THOANG && (kieu === "cuoi" || l <= x2 - THOANG)).sort((a, b) => b - a);
  const l = muon.find(trong) ?? muon.at(-1) ?? tu.x - 16;
  return kieu === "cuoi" ? `M${tu.x} ${y1}H${l}V${y2}H${x2}V${den.y + 30}` : `M${tu.x} ${y1}H${l}V${y2}H${x2}`;
}

const HEP = "(max-width: 639px)";
/** Điện thoại: sơ đồ thành danh sách dọc (mục 5.7 của thiết kế). */
function useHep(): boolean {
  return useSyncExternalStore(
    (bao) => { const m = window.matchMedia?.(HEP); m?.addEventListener("change", bao); return () => m?.removeEventListener("change", bao); },
    () => window.matchMedia?.(HEP).matches ?? false,
    () => false,
  );
}

/** Ảnh chữ cái: hai chữ đầu của hai tiếng cuối trong tên. */
export function AnhChu({ ten }: { ten: string }) {
  const chu = ten.trim().split(/\s+/u).slice(-2).map((x) => x[0]?.toLocaleUpperCase("vi") ?? "").join("");
  return <span className="qtl__anh" aria-hidden="true">{chu}</span>;
}

export function SoDo(props: SoDoProps) {
  const hep = useHep();
  const { graph, moTa, zoom, issues, tinhTrang, thieu } = props;
  const [reTuChoi, setReTuChoi] = useState<string | null>(null);
  const suaDuoc = !props.chiXem && Boolean(props.onThem);
  const ho = suaDuoc ? CO.ho : CO.hoXem;
  const byId = useMemo(() => indexNodes(graph), [graph]);
  const so = useMemo(() => soBuoc(graph), [graph]);
  // Lỗi chặn lưu thay chỗ dòng "ai duyệt", nên thẻ được đo theo đúng chữ đó.
  const the = useMemo(() => {
    const ra = new Map<string, { title: string; who: string; reject: string; anh?: string; loi: boolean; nhac?: string; boQua?: boolean }>();
    for (const node of graph.nodes) {
      if (node.kind !== "step") continue;
      const chu = moTa.buoc(node, so.get(node.id) ?? 0);
      const cua = loiTai(issues, node.id);
      const loi = cua.find((i) => i.level === "error");
      const tt = tinhTrang?.get(node.id);
      const n = thieu?.find((x) => x.node === node.id);
      const nhac = [n?.message, ...cua.filter((i) => i.level !== "error" && !(n && i.code === "roleEmpty")).map(moTa.cauLoi)]
        .filter(Boolean).join(" ");
      // Bước vừa thêm chưa chọn ai: mời chọn, chưa coi là lỗi của người dùng. Số lỗi ở đầu trang vẫn chặn lưu.
      if (loi?.code === "noApprover") {
        ra.set(node.id, { ...chu, anh: undefined, who: "Bấm để chọn người duyệt", loi: false });
        continue;
      }
      ra.set(node.id, loi ? { ...chu, anh: undefined, who: moTa.cauLoi(loi), loi: true }
        : { ...chu, ...(tt ? { who: tt.chu, anh: undefined } : {}), loi: false, nhac, boQua: n?.skip });
    }
    return ra;
  }, [graph, moTa, so, issues, tinhTrang, thieu]);
  const layout = useMemo(() => layoutFlow(graph, {
    nodeWidth: CO.rong, stepHeight: CO.buoc, forkHeight: CO.re, forkGap: CO.hoRe,
    joinGap: ho, gapY: ho, gapX: 28, labelHeight: CO.nhan, // Câu ghi và nút của nhánh trống lấn vào khoảng dưới nhánh, chừa một đoạn nối 16px.
    emptyBranch: suaDuoc ? CO.trong - ho + 16 : CO.trongXem,
    startGap: !suaDuoc ? CO.hoXem : graph.nodes.some((n) => n.kind === "step" || n.kind === "condition" || n.kind === "parallel") ? CO.hoDau : CO.ho, afterJoinGap: suaDuoc ? CO.hoGop : CO.hoXem,
    emptyWidth: (fork, khoa) => {
      const n = byId.get(fork);
      return n?.kind === "condition" || n?.kind === "parallel" ? rongNhanh(moTa.nhanh(n, n.branches.findIndex((b) => b.key === khoa))) : CO.rong;
    },
    heightFor: (node) => node.kind === "step" ? caoBuoc(the.get(node.id)!) : undefined,
  }), [graph, the, ho, suaDuoc, byId, moTa]);
  const { duong, cong } = useMemo(() => veDuong(graph, layout), [graph, layout]);
  const vi = useMemo(() => locate(graph), [graph]);
  const dat = useMemo(() => new Map(layout.nodes.map((n) => [n.id, n])), [layout]);
  const cuoi = layout.nodes.find((n) => n.kind === "end");
  const giuaCuoi = cuoi ? cuoi.x + cuoi.width / 2 : layout.width / 2;
  // Chừa đều hai bên cho khối "Bị từ chối" cạnh điểm cuối để luồng vẫn nằm giữa khung.
  const nua = Math.max(layout.width / 2 + LE, BI_TU_CHOI_O + BI_TU_CHOI_RONG + LE);
  const rong = nua * 2;
  const leTrai = nua - giuaCuoi;
  const cao = layout.height + LE * 2 + 40;
  const goc = useRef<HTMLDivElement>(null);

  const tuChoi = useMemo(() => {
    const id = props.tuChoiCua ?? reTuChoi;
    const node = id ? byId.get(id) : undefined;
    const tu = id ? dat.get(id) : undefined;
    if (node?.kind !== "step" || !tu) return null;
    const dich = node.returnTo === "submitter" ? "start" : node.returnTo === "end" ? "end"
      : node.returnTo === "previous" ? vi.above.get(node.id) ?? "start" : node.returnTo === "step" ? node.returnStep : undefined;
    const den = dich ? dat.get(dich) : undefined;
    return den ? { d: duongTuChoi(layout.nodes, tu, den, dich === "start" ? "dau" : dich === "end" ? "cuoi" : "the"), ket: dich === "end" } : null;
  }, [props.tuChoiCua, reTuChoi, byId, dat, vi, layout]);

  const thuTu = useMemo(
    () => layout.nodes.filter((n) => n.kind !== "join").sort((a, b) => a.y - b.y || a.x - b.x),
    [layout],
  );
  const diChuyen = (e: KeyboardEvent, id: string) => {
    const o = thuTu.findIndex((n) => n.id === id);
    const day = thuTu[o];
    if (!day) return;
    let sau: PlacedNode | undefined;
    if (e.key === "ArrowDown") sau = thuTu[o + 1];
    else if (e.key === "ArrowUp") sau = thuTu[o - 1];
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const dau = e.key === "ArrowLeft" ? -1 : 1;
      sau = thuTu.filter((n) => (n.x - day.x) * dau > 0)
        .sort((a, b) => Math.abs(a.y - day.y) - Math.abs(b.y - day.y) || Math.abs(a.x - day.x) - Math.abs(b.x - day.x))[0];
    } else return;
    if (!sau) return;
    e.preventDefault();
    goc.current?.querySelector<HTMLElement>(`[data-nut="${sau.id}"]`)?.focus();
  };

  const mo = Boolean(props.duong);
  // Xem một lượt thật thì mờ phần không đi qua; lúc thử thì chỉ viền xanh bước và nhánh được chọn.
  const lamMo = mo && props.lamMo;
  const tren = (id: string) => !props.duong || props.duong.has(id);
  const diNhanh = (re: string, khoa?: string) => !khoa || !props.nhanhDi?.[re] || props.nhanhDi[re] === khoa;
  const lop = (id: string, them = "") => {
    const d = props.dau?.get(id);
    return [
      "qtl__the",
      d && `is-${d}`,
      loiTai(issues, id).some((i) => i.level === "error") && "is-loi",
      props.chon === id && "is-chon",
      lamMo && !tren(id) && "is-mo",
      mo && tren(id) && byId.get(id)?.kind === "step" && "is-di",
      them,
    ].filter(Boolean).join(" ");
  };
  const phim = (e: KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      props.onChon(id);
    } else diChuyen(e, id);
  };

  // Thẻ của một bước hay một chỗ rẽ, dùng chung cho sơ đồ và danh sách dọc.
  const theBuoc = (id: string, vuong?: CSSProperties) => {
    const chu = the.get(id)!;
    const veTuChoi = {
      onPointerEnter: () => setReTuChoi(id), onPointerLeave: () => setReTuChoi(null),
      onFocus: () => setReTuChoi(id), onBlur: () => setReTuChoi(null),
    };
    return (
      <div key={id} role="button" tabIndex={0} data-nut={id} aria-pressed={props.chon === id}
        className={lop(id, tinhTrang?.get(id) && `is-tt-${tinhTrang.get(id)!.loai}`)} style={vuong}
        onClick={() => props.onChon(id)}
        onKeyDown={(e) => phim(e, id)}
        onContextMenu={(e) => { if (props.onMenu) { e.preventDefault(); props.onMenu(id, e.currentTarget); } }}>
        <span className="qtl__ten">
          <span className="qtl__stt">{so.get(id)}</span>
          <span>{chu.title}</span>
          {chu.nhac && (
            <span className={`qtl__canh-icon${chu.boQua ? " is-bo-qua" : ""}`} role="img" aria-label={chu.nhac} title={chu.nhac}>
              <AlertTriangle size={16} aria-hidden="true" />
            </span>
          )}
        </span>
        <span className="qtl__than-the">
          {chu.who && (
            <span className={`qtl__ai${chu.loi ? " is-loi" : ""}`}>
              {chu.loi ? <AlertCircle size={14} aria-hidden="true" /> : chu.anh && <AnhChu ten={chu.anh} />}
              <span title={chu.who}>{chu.who}</span>
            </span>
          )}
          {props.chiXem || !props.onTuChoi ? <span className="qtl__tu-choi" {...veTuChoi}>{chu.reject}</span> : (
            <button type="button" className="qtl__tu-choi" {...veTuChoi}
              onClick={(e) => { e.stopPropagation(); props.onTuChoi?.(id, e.currentTarget); }}
              onKeyDown={(e) => e.stopPropagation()}>
              {chu.reject}
            </button>
          )}
        </span>
      </div>
    );
  };
  const theRe = (id: string, vuong?: CSSProperties) => {
    const nguon = byId.get(id);
    if (nguon?.kind !== "condition" && nguon?.kind !== "parallel") return null;
    const Icon = nguon.kind === "condition" ? GitBranch : Split;
    return (
      <div key={id} role="button" tabIndex={0} data-nut={id} aria-pressed={props.chon === id}
        className={`${lop(id)} qtl__the--re`} style={vuong}
        onClick={() => props.onChon(id)} onKeyDown={(e) => phim(e, id)}
        onContextMenu={(e) => { if (props.onMenu) { e.preventDefault(); props.onMenu(id, e.currentTarget); } }}>
        <Icon size={16} aria-hidden="true" /><span>{moTa.re(nguon).title}</span>
      </div>
    );
  };
  const nutThem = (cho: Place, gon = false) => (
    <button type="button" aria-label="Thêm vào đây" className={`qtl__them${gon ? " is-gon" : ""}`}
      onClick={(e) => props.onThem?.(cho, e.currentTarget)}>
      <Plus size={14} aria-hidden="true" />{!gon && "Thêm bước"}
    </button>
  );
  const nutNhanh = (fork: string, khoa: string, vuong?: CSSProperties) => {
    const re = byId.get(fork);
    if (re?.kind !== "condition" && re?.kind !== "parallel") return null;
    const i = re.branches.findIndex((b) => b.key === khoa);
    const nhanh = re.branches[i]!;
    const id = `${fork}:${khoa}`;
    const loi = loiTai(issues, fork, khoa).some((x) => x.level === "error");
    const d = props.dau?.get(id);
    return (
      <button key={id} type="button" data-nut={id}
        className={["qtl__nhanh", props.chon === id && "is-chon", loi && "is-loi", !nhanh.active && "is-tat",
          d && `is-${d}`, lamMo && (!tren(fork) || !diNhanh(fork, khoa)) && "is-mo",
          mo && tren(fork) && props.nhanhDi?.[fork] === khoa && "is-di"].filter(Boolean).join(" ")}
        style={vuong} onClick={() => props.onChon(id)} onKeyDown={(e) => diChuyen(e, id)}>
        {loi && <AlertCircle size={14} aria-hidden="true" />}
        {moTa.nhanh(re, i)}{nhanh.active ? "" : " (tắt)"}
      </button>
    );
  };

  if (hep) {
    const cong = (cho: Place, gon = false) => (suaDuoc ? <Fragment key={`+${placeKey(cho)}`}>{nutThem(cho, gon)}</Fragment> : null);
    const chuoi = (tu: string, dung: string | undefined, truoc: Place): ReactNode[] => {
      // Đoạn đã có khối thì không để nút trước khối đầu: thêm sau rồi bấm Chuyển lên trong ngăn. Đoạn trống thì có nút.
      const dau = byId.get(tu)?.kind === "start" ? (byId.get(tu) as { next: string }).next : tu;
      const ra: ReactNode[] = [dau !== dung && byId.get(dau)?.kind !== "end" ? null : cong(truoc)];
      let id = tu;
      for (let buoc = 0; buoc < 500 && id !== dung; buoc += 1) {
        const n = byId.get(id);
        if (!n || n.kind === "end") break;
        if (n.kind === "start") { id = n.next; continue; }
        if (n.kind === "step") {
          ra.push(theBuoc(n.id), cong({ from: n.id }));
          id = n.next;
          continue;
        }
        if (n.kind !== "condition" && n.kind !== "parallel") break;
        ra.push(
          <div key={n.id} className="qtl__ds-re">
            {theRe(n.id)}
            {n.branches.map((b) => {
              const trong = n.kind === "condition" && b.key !== NHANH_KHAC ? nhanhTrong(graph, n, b) : null;
              return (
                <div key={b.key} className="qtl__ds-nhanh">
                  {nutNhanh(n.id, b.key)}
                  <div className="qtl__ds-con">
                    {trong && <span className="qtl__ds-trong">{trong}</span>}
                    {chuoi(b.next, n.join, { from: n.id, branch: b.key })}
                  </div>
                </div>
              );
            })}
          </div>,
          cong({ from: n.join }, true),
        );
        const gop = byId.get(n.join);
        id = gop?.kind === "join" ? gop.next : "";
      }
      return ra;
    };
    return (
      <div ref={goc} className="qtl__ds">
        <span className="qtl__mut"><Send size={14} aria-hidden="true" />Người lập gửi duyệt</span>
        {chuoi("start", undefined, { from: "start" })}
        <span className="qtl__mut is-xong"><CheckCircle2 size={14} aria-hidden="true" />Duyệt xong</span>
      </div>
    );
  }

  return (
    <div className="qtl__khung" style={{ width: rong * zoom, height: cao * zoom }}>
      <div ref={goc} className="qtl__to" style={{ width: rong, height: cao, transform: `scale(${zoom})` }}
        onPointerDown={(e) => { if (e.target === e.currentTarget) props.onChon(null); }}>
        <svg width={rong} height={cao} className="qtl__net" aria-hidden="true">
          <defs>
            <marker id="qtl-mui" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
              <path d="M0 0L10 5L0 10z" className="qtl__mui" />
            </marker>
          </defs>
          <g transform={`translate(${leTrai} ${LE_TREN})`} fill="none">
            {duong.map((l) => {
              const sang = !lamMo || (tren(l.tu) && tren(l.den) && diNhanh(l.tu, l.nhanh));
              return <path key={l.id} d={l.d} className={`qtl__duong${lamMo ? (sang ? " is-sang" : " is-mo") : ""}`} />;
            })}
            {tuChoi && <path d={tuChoi.d} className="qtl__tu-choi-net" markerEnd="url(#qtl-mui)" />}
          </g>
        </svg>
        <div className="qtl__lop" style={{ left: leTrai, top: LE_TREN }}>
          {layout.nodes.map((n) => {
            const nguon = byId.get(n.id)!;
            if (nguon.kind === "join") {
              // Vạch chỉ chạy giữa tâm hai nhánh ngoài cùng đang vẽ; khi xem đường đi thì chỉ sáng đoạn có đi.
              const cot = layout.slots.filter((o) => { const re = byId.get(o.fork); return (re?.kind === "condition" || re?.kind === "parallel") && re.join === n.id; });
              const vach = (xs: number[], lop: string) => (
                <div className={`qtl__gop${lop}`} aria-hidden="true"
                  style={{ left: Math.min(...xs), top: n.y - 1, width: Math.max(...xs) - Math.min(...xs) }} />
              );
              const di = cot.filter((o) => tren(o.fork) && diNhanh(o.fork, o.branch));
              return (
                <Fragment key={n.id}>
                  {vach(cot.map((o) => o.cx), lamMo ? " is-mo" : "")}
                  {lamMo && tren(n.id) && di.length > 0 && vach([n.x + n.width / 2, ...di.map((o) => o.cx)], " is-sang")}
                </Fragment>
              );
            }
            if (nguon.kind === "start") {
              return (
                <div key={n.id} className="qtl__mut"
                  style={{ left: n.x + n.width / 2 - RONG_DAU / 2, top: n.y, width: RONG_DAU, height: n.height }}>
                  <Send size={14} aria-hidden="true" />Người lập gửi duyệt
                </div>
              );
            }
            if (nguon.kind === "end") {
              const x = n.x + n.width / 2;
              return (
                <div key={n.id}>
                  <div className="qtl__mut is-xong" style={{ left: x - RONG_CUOI / 2, top: n.y, width: RONG_CUOI, height: n.height }}>
                    <CheckCircle2 size={14} aria-hidden="true" />Duyệt xong
                  </div>
                  {tuChoi?.ket && (
                    <div className="qtl__bi-tu-choi" style={{ left: x + BI_TU_CHOI_O, top: n.y, width: BI_TU_CHOI_RONG }}>
                      <span><XCircle size={14} aria-hidden="true" />Bị từ chối</span>
                      <span>{moTa.ket.short}</span>
                    </div>
                  )}
                </div>
              );
            }
            const vuong = { left: n.x, top: n.y, width: n.width, height: n.height };
            return nguon.kind === "step" ? theBuoc(n.id, vuong)
              : theRe(n.id, { left: n.x + n.width / 2, top: n.y, height: n.height });
          })}
          {layout.slots.map((o) => nutNhanh(o.fork, o.branch, { left: o.cx, top: o.y - CO.hoRe + 45 }))}
          {layout.slots.map((o) => {
            const re = byId.get(o.fork);
            if (re?.kind !== "condition") return null;
            const nhanh = re.branches.find((b) => b.key === o.branch);
            const chu = nhanh && nhanh.key !== NHANH_KHAC ? nhanhTrong(graph, re, nhanh) : null;
            if (!chu) return null;
            return <span key={`trong:${o.fork}:${o.branch}`} className={`qtl__trong-nhanh${lamMo && (!tren(o.fork) || !diNhanh(o.fork, o.branch)) ? " is-mo" : ""}`}
              style={{ left: o.cx, top: o.y + 18 }}>{chu}</span>;
          })}
          {suaDuoc && cong.map((c) => (
            <div key={placeKey(c.cho)} className={`qtl__cong${byId.get(c.cho.from)?.kind === "join" ? " is-luon" : ""}`} style={{ left: c.tai.x, top: c.tai.y }}>{nutThem(c.cho, c.gon)}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
