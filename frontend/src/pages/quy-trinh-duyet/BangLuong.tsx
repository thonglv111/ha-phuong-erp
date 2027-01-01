// Tab "Luồng duyệt": mọi loại chứng từ, gom theo phân hệ, ai duyệt nói một dòng, kết quả soát lỗi.
// Một lần gọi (`GET /duyet/types`) cho cả bảng.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronRight, GitBranch, Search, UserCheck } from "lucide-react";

import { duyetApi, type FlowRow } from "../../api/duyet";
import { useAuth } from "../../auth/useAuth";
import { EmptyState } from "../../components/EmptyState";
import { ChonCot, useCauHinhLuoi, type CotLuoi } from "../../components/LuoiDs";
import { khopGanDung } from "../../utils/timGanDung";
import { Chip, ngayNgan, useTai, canDuyetKhi } from "./chung";
import { IconLoai } from "../../components/duyet/IconLoai";
import { haChuDau } from "../../components/duyet/duongDi";
import { nguonNgan, tenRieng, type TenGoi } from "./luong/chu";

type Loc = "tat-ca" | "can" | "khong" | "loi";

interface Cot extends CotLuoi { w?: number; lop?: string }

const COT: Cot[] = [
  { key: "ten", label: "Loại chứng từ", coDinh: true, w: 320 },
  { key: "ai", label: "Ai duyệt" },
  { key: "kiem", label: "Kiểm tra", w: 130 },
  { key: "luc", label: "Sửa lần cuối", w: 130 },
];

const coLuuY = (r: FlowRow) => Boolean(r.flow && (r.flow.issues.errors || r.flow.issues.warnings));
const canDuyet = (r: FlowRow) => canDuyetKhi(Boolean(r.flow?.active), r.flow?.steps ?? 0);

type Tom = NonNullable<FlowRow["flow"]>["summary"];

/** Tên bước người đặt thì giữ; còn tên chung "Duyệt" hay để trống thì nói ai duyệt, bằng chữ của thẻ bước. */
function chuBuoc(buoc: Tom["chain"][number], ten_: Tom["names"]): string {
  const tenBuoc = tenRieng(buoc.title);
  if (tenBuoc) return tenBuoc;
  const ten: TenGoi = {
    nguoi: (id) => ten_.users[id] ?? "Người đã nghỉ",
    vai: (id) => {
      const v = ten_.roles[id];
      if (!v) return "Vai trò không còn";
      return v.total ? v.name : `${v.name} (chưa ai giữ)`;
    },
    phong: (id) => ten_.units[id] ?? "đơn vị không còn",
    danhMuc: () => "…",
  };
  const [dau, ...con] = buoc.who;
  if (!dau) return "Chưa chọn người duyệt";
  let chu = nguonNgan(dau, ten_.fields, ten);
  if (con.length) chu += ` và ${con.length} ${buoc.who.every((s) => s.kind === "role") ? "vai" : "nguồn"} khác`;
  return chu;
}

function AiDuyet({ r }: { r: FlowRow }) {
  if (!canDuyet(r) || !r.flow) return <Chip sac="slate">Không cần duyệt</Chip>;
  const s = r.flow.summary;
  if (s.kind === "branched") {
    return (
      <span className="qtd__ai">
        <span className="qtd__the"><GitBranch size={14} aria-hidden="true" />{s.fieldTitle ? `Theo ${haChuDau(s.fieldTitle)}` : "Theo điều kiện"}</span>
        <span className="qtd__mo">{s.branches} {s.fieldTitle ? "mức" : "nhánh"}</span>
      </span>
    );
  }
  return (
    <span className="qtd__ai">
      {s.chain.map((b, i) => (
        <Fragment key={i}>
          {i > 0 && <ArrowRight size={13} aria-label="rồi tới" />}
          <span className="qtd__the"><UserCheck size={14} aria-hidden="true" />{chuBuoc(b, s.names)}</span>
        </Fragment>
      ))}
    </span>
  );
}

function KiemTra({ r }: { r: FlowRow }) {
  const v = r.flow?.issues;
  if (!v || (!v.errors && !v.warnings)) return null;
  return v.errors
    ? <Chip sac="do">{v.errors} lỗi</Chip>
    : <Chip sac="vang">{v.warnings} lưu ý</Chip>;
}

function oCot(key: string, r: FlowRow) {
  if (key === "ten") return <span className="qtd__ten-loai"><IconLoai type={r.type} />{r.title}</span>;
  if (key === "ai") return <AiDuyet r={r} />;
  if (key === "luc") return <span className="qtd__mo">{ngayNgan(r.flow?.savedAt)}</span>;
  return <KiemTra r={r} />;
}

export function BangLuong({ onMo }: { onMo: (type: string) => void }) {
  const { token } = useAuth();
  const tai = useTai(token ? "types" : null, () => duyetApi.types(token!));
  const [tim, setTim] = useState("");
  const [loc, setLoc] = useState<Loc>("tat-ca");
  const oTim = useRef<HTMLInputElement>(null);
  const ds = tai.data;
  const luoi = useCauHinhLuoi("qtd-loai");
  const cot = luoi.rongHien(luoi.xep(COT).filter((c) => !luoi.an.has(c.key)));

  // Phím "/" đưa con trỏ vào ô tìm (không cướp phím khi đang gõ ở chỗ khác).
  useEffect(() => {
    const nghe = (e: KeyboardEvent) => {
      const dang = (e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=true]");
      if (e.key === "/" && !dang && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        oTim.current?.focus();
      }
    };
    document.addEventListener("keydown", nghe);
    return () => document.removeEventListener("keydown", nghe);
  }, []);

  const soCan = (ds ?? []).filter(canDuyet).length;
  const soLuuY = (ds ?? []).filter(coLuuY).length;
  const nhom = useMemo(() => {
    const hien = (ds ?? []).filter(
      (r) =>
        (loc === "tat-ca" ||
          (loc === "loi" ? coLuuY(r) : (loc === "can") === canDuyet(r))) &&
        (!tim.trim() || khopGanDung(r.title, tim)),
    );
    const theo = new Map<string, FlowRow[]>();
    for (const r of hien) theo.set(r.subsystem, [...(theo.get(r.subsystem) ?? []), r]);
    return [...theo.entries()];
  }, [ds, loc, tim]);

  if (!ds) {
    return (
      <EmptyState trangThai={tai.loi ? "loi" : "dang-tai"} loi={tai.loi} onThuLai={tai.nap}
        nhanTai="Đang tải danh sách loại chứng từ…" />
    );
  }
  if (!ds.length) {
    return <EmptyState title="Chưa có loại chứng từ nào cần duyệt" sub="Các loại chứng từ hiện ra khi phân hệ của chúng được bật." />;
  }

  const cac: { id: Loc; ten: string; so?: number }[] = [
    { id: "tat-ca", ten: "Tất cả" },
    { id: "can", ten: "Cần duyệt", so: soCan },
    { id: "khong", ten: "Không cần duyệt", so: ds.length - soCan },
    ...(soLuuY ? [{ id: "loi" as const, ten: "Có lưu ý", so: soLuuY }] : []),
  ];

  return (
    <div className="qtd__bang-khoi">
      <div className="qtd__thanh">
        <label className="qtd__tim">
          <Search size={15} aria-hidden="true" />
          <input ref={oTim} value={tim} onChange={(e) => setTim(e.target.value)}
            placeholder="Tìm loại chứng từ" aria-label="Tìm loại chứng từ" />
          <kbd>/</kbd>
        </label>
        <div className="qtd__segs" role="group" aria-label="Lọc theo duyệt">
          {cac.map((c) => (
            <button key={c.id} type="button" className={`seg${loc === c.id ? " is-active" : ""}`}
              aria-pressed={loc === c.id} onClick={() => setLoc(c.id)}>
              {c.ten}
              {c.so !== undefined && <span className="chip-count">{c.so}</span>}
            </button>
          ))}
        </div>
        <span className="qtd__cot-nut"><ChonCot cot={COT} {...luoi.chonCot} ghim={undefined} onGhim={undefined} /></span>
      </div>

      <div className="qtd__khung" data-khong-the="">
        <table className="qtd__bang">
          <colgroup>
            {cot.map((c) => <col key={c.key} style={c.w ? { width: c.w } : undefined} />)}
            <col style={{ width: 40 }} />
          </colgroup>
          <thead>
            <tr>
              {cot.map((c) => <th key={c.key}>{c.label}{luoi.keo(c.key)}</th>)}
              <th aria-hidden="true" />
            </tr>
          </thead>
          {nhom.map(([ten, hang]) => (
            <tbody key={ten}>
              <tr className="qtd__nhom">
                <th colSpan={cot.length + 1} scope="rowgroup">
                  <span className="qtd__ten-loai">
                    {ten}
                  </span>
                </th>
              </tr>
              {hang.map((r) => (
                <tr key={r.type} className="qtd__dong" tabIndex={0} onClick={() => onMo(r.type)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onMo(r.type); } }}>
                  {cot.map((c) => <td key={c.key} className={`qtd__o-${c.key}`}>{oCot(c.key, r)}</td>)}
                  <td className="qtd__o-mo" aria-hidden="true"><ChevronRight size={16} /></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {!nhom.length && (
          <div className="qtd__trong">
            Không có loại chứng từ nào khớp.{" "}
            <button type="button" className="qtd__link" onClick={() => { setTim(""); setLoc("tat-ca"); }}>Bỏ lọc</button>
          </div>
        )}
      </div>
    </div>
  );
}
