// Điều kiện tự viết của một nhánh: mỗi dòng là trường, phép so và giá trị; mọi dòng phải đúng.
import { Plus, X } from "lucide-react";

import type { PhongChon, TruongLoai } from "../../../api/duyet";
import { ChonNgay } from "../../../components/ChonNgay";
import { Select } from "../../../components/Select";
import { GRAPH_LIMITS, type ConditionOp, type FlowCondition } from "../../../lib/so-do-duyet/index.ts";
import { laNgay, laSo, TOAN_TU } from "./chu";
import { ChonNhieuNguoi } from "./NguonDuyet";
import type { NguCanh } from "./BangCauHinh";
import { OSo } from "./OSo";

function phepCua(t: TruongLoai | undefined): ConditionOp[] {
  if (!t) return ["eq"];
  if (t.kind === "boolean") return ["eq"];
  if (laSo(t) || laNgay(t)) return ["gte", "gt", "lt", "lte", "eq", "empty", "notEmpty"];
  if (t.ref === "unit") return ["within", "eq", "ne", "empty", "notEmpty"];
  return ["eq", "ne", "in", "empty", "notEmpty"];
}

function giaTriDau(t: TruongLoai | undefined, op: ConditionOp): FlowCondition["value"] {
  if (op === "empty" || op === "notEmpty") return undefined;
  if (t?.kind === "boolean") return "true";
  if (op === "in") return t?.options ? [t.options[0]?.value ?? ""] : [];
  if (laSo(t)) return 0;
  if (laNgay(t)) return new Date().toISOString().slice(0, 10);
  return t?.options?.[0]?.value ?? "";
}

const dong = (field: string, op: ConditionOp, value: FlowCondition["value"]): FlowCondition =>
  ({ field, op, ...(value !== undefined ? { value } : {}) });

export function DieuKien({ ds, nc, phong, onDoi }: {
  ds: readonly FlowCondition[];
  nc: NguCanh;
  phong: readonly PhongChon[];
  onDoi: (ds: FlowCondition[]) => void;
}) {
  const { truong, chiXem } = nc;
  const thay = (i: number, c: FlowCondition) => onDoi(ds.map((x, o) => (o === i ? c : x)));
  return (
    <div className="qtl__dk">
      {!ds.length && <p className="qtl__phu">Chưa có điều kiện, nhánh này nhận tất cả.</p>}
      {ds.map((c, i) => {
        const t = truong.find((x) => x.name === c.field);
        const doiGiaTri = (value: FlowCondition["value"]) => thay(i, dong(c.field, c.op, value));
        let oGiaTri = null;
        if (c.op !== "empty" && c.op !== "notEmpty") {
          if (t?.kind === "boolean") {
            oGiaTri = <Select portal disabled={chiXem} ariaLabel="Giá trị" value={String(c.value ?? "true")} onChange={doiGiaTri}
              options={[{ value: "true", label: "Có" }, { value: "false", label: "Không" }]} />;
          } else if (t?.ref === "user") {
            const ids = Array.isArray(c.value) ? c.value.map(String) : c.value ? [String(c.value)] : [];
            oGiaTri = <ChonNhieuNguoi nc={nc} ids={ids} onDoi={(v) => doiGiaTri(c.op === "in" ? v : v.at(-1) ?? "")} />;
          } else if (t?.ref === "unit") {
            oGiaTri = <Select portal searchable disabled={chiXem} ariaLabel="Phòng" placeholder="Chọn phòng" value={String(c.value ?? "")}
              onChange={doiGiaTri} options={phong.map((p) => ({ value: p.id, label: p.name }))} />;
          } else if (t?.options && c.op === "in") {
            const chon = Array.isArray(c.value) ? c.value.map(String) : [];
            oGiaTri = (
              <div className="qtl__tick">
                {t.options.map((o) => (
                  <label key={o.value} className="qtl__o-chon">
                    <input type="checkbox" disabled={chiXem} checked={chon.includes(o.value)}
                      onChange={(e) => doiGiaTri(e.target.checked ? [...chon, o.value] : chon.filter((v) => v !== o.value))} />
                    {o.title}
                  </label>
                ))}
              </div>
            );
          } else if (t?.options) {
            oGiaTri = <Select portal disabled={chiXem} ariaLabel="Giá trị" value={String(c.value ?? "")} onChange={doiGiaTri}
              options={t.options.map((o) => ({ value: o.value, label: o.title }))} />;
          } else if (laSo(t)) {
            oGiaTri = <OSo nhan="Giá trị" khoa={chiXem} value={typeof c.value === "number" ? c.value : null}
              onChange={(v) => doiGiaTri(v ?? 0)} />;
          } else if (laNgay(t)) {
            oGiaTri = <ChonNgay required disabled={chiXem} aria-label="Ngày" value={String(c.value ?? "")} onChange={(v) => doiGiaTri(v)} />;
          } else {
            oGiaTri = <input className="input" aria-label="Giá trị" disabled={chiXem} value={String(c.value ?? "")}
              onChange={(e) => doiGiaTri(e.target.value)} />;
          }
        }
        return (
          <div key={i} className="qtl__dk-dong">
            <div className="qtl__dk-hang">
              <Select portal searchable={truong.length > 8} disabled={chiXem} ariaLabel="Trường" value={c.field}
                options={truong.map((x) => ({ value: x.name, label: x.title }))}
                onChange={(field) => {
                  const moi = truong.find((x) => x.name === field);
                  const op = phepCua(moi)[0]!;
                  thay(i, dong(field, op, giaTriDau(moi, op)));
                }} />
              {!chiXem && (
                <button type="button" className="qtl__nut-icon" aria-label="Bỏ điều kiện này"
                  onClick={() => onDoi(ds.filter((_, o) => o !== i))}><X size={16} /></button>
              )}
            </div>
            <div className="qtl__dk-hang qtl__dk-hang--so">
              {t?.kind !== "boolean" && (
                <Select portal disabled={chiXem} ariaLabel="Phép so" value={c.op}
                  options={phepCua(t).map((op) => ({ value: op, label: TOAN_TU[op] ?? op }))}
                  onChange={(op) => thay(i, dong(c.field, op, giaTriDau(t, op)))} />
              )}
              {oGiaTri}
            </div>
          </div>
        );
      })}
      {!chiXem && ds.length < GRAPH_LIMITS.conditions && truong.length > 0 && (
        <button type="button" className="qtl__nut-chu" onClick={() => {
          const t = truong[0]!;
          const op = phepCua(t)[0]!;
          onDoi([...ds, dong(t.name, op, giaTriDau(t, op))]);
        }}><Plus size={15} />Thêm điều kiện</button>
      )}
    </div>
  );
}
