// Tab "Luồng duyệt": mọi loại chứng từ, gom theo phân hệ, ai duyệt nói một dòng, kết quả soát lỗi.
// Một lần gọi (`GET /duyet/types`) cho cả bảng.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Search } from "lucide-react";

import { duyetApi, type FlowRow } from "../../api/duyet";
import { useAuth } from "../../auth/useAuth";
import { EmptyState } from "../../components/EmptyState";
import { khopGanDung } from "../../utils/timGanDung";
import { Chip, IconPhanHe, useTai } from "./chung";

type Loc = "tat-ca" | "can" | "khong" | "loi";

const canDuyet = (r: FlowRow) => Boolean(r.flow?.active && r.flow.steps > 0);

function AiDuyet({ r }: { r: FlowRow }) {
  if (!canDuyet(r) || !r.flow) return null;
  const s = r.flow.summary;
  if (s.kind === "branched") {
    return (
      <span className="qtd__ai">
        <span>{s.fieldTitle ? `Theo ${s.fieldTitle}` : "Theo điều kiện"}</span>
        <span className="qtd__the">{s.branches} nhánh</span>
      </span>
    );
  }
  return (
    <span className="qtd__ai">
      {s.titles.map((t, i) => (
        <span key={i} className="qtd__ai-buoc">
          {i > 0 && <ArrowRight size={13} aria-label="rồi tới" />}
          <span>{t}</span>
        </span>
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

export function BangLuong({ onMo }: { onMo: (type: string) => void }) {
  const { token } = useAuth();
  const tai = useTai(token ? "types" : null, () => duyetApi.types(token!));
  const [tim, setTim] = useState("");
  const [loc, setLoc] = useState<Loc>("tat-ca");
  const oTim = useRef<HTMLInputElement>(null);
  const ds = tai.data;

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
  const soLoi = (ds ?? []).filter((r) => (r.flow?.issues.errors ?? 0) > 0).length;
  const nhom = useMemo(() => {
    const hien = (ds ?? []).filter(
      (r) =>
        (loc === "tat-ca" ||
          (loc === "loi" ? (r.flow?.issues.errors ?? 0) > 0 : (loc === "can") === canDuyet(r))) &&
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
    ...(soLoi ? [{ id: "loi" as const, ten: "Có lỗi", so: soLoi }] : []),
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
      </div>

      <div className="qtd__khung">
        <table className="qtd__bang">
          <thead>
            <tr>
              <th>Loại chứng từ</th>
              <th className="qtd__cot-duyet">Duyệt</th>
              <th>Ai duyệt</th>
              <th className="qtd__cot-kiem">Kiểm tra</th>
            </tr>
          </thead>
          {nhom.map(([ten, hang]) => (
            <tbody key={ten}>
              <tr className="qtd__nhom">
                <th colSpan={4} scope="rowgroup">
                  <span className="qtd__ten-loai">
                    <IconPhanHe ten={ten} />
                    {ten}
                    <span className="qtd__mo">{hang.length} loại</span>
                  </span>
                </th>
              </tr>
              {hang.map((r) => (
                <tr key={r.type} className="qtd__dong" tabIndex={0} onClick={() => onMo(r.type)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onMo(r.type); } }}>
                  <td className="qtd__o-ten">
                    <span className="qtd__ten-loai"><IconPhanHe ten={ten} />{r.title}</span>
                  </td>
                  <td>{canDuyet(r) ? <Chip sac="xanh">Cần duyệt</Chip> : <Chip sac="slate">Không cần duyệt</Chip>}</td>
                  <td className="qtd__mo"><AiDuyet r={r} /></td>
                  <td><KiemTra r={r} /></td>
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
