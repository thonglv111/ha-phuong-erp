/** Ô chọn nhà cung cấp của ngăn ghi hóa đơn mua: gõ tên, mã hoặc mã số thuế rồi chọn một dòng bằng chuột hoặc
 *  bằng phím (mũi tên lên xuống đổi dòng, Enter chọn, Esc gập danh sách). Đã chọn thì hiện thẻ tên kèm nút
 *  Đổi (khoá khi sửa hóa đơn vì máy chủ không cho đổi nhà cung cấp). */
import { useEffect, useId, useState, type KeyboardEvent } from "react";

import { api, type SupplierRow } from "../../../api/client";
import { useAuth } from "../../../auth/useAuth";

export type NccDaChon = { id: number; name: string };

export function ChonNcc({ value, onChange, khoa }: {
  value: NccDaChon | null;
  onChange: (n: NccDaChon) => void;
  khoa?: boolean;
}) {
  const { token } = useAuth();
  const idDs = useId();
  const [doi, setDoi] = useState(false);
  const [q, setQ] = useState("");
  const [kq, setKq] = useState<SupplierRow[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  /** Dòng đang tô bằng phím; -1 = chưa tô dòng nào. */
  const [tro, setTro] = useState(-1);
  const [gap, setGap] = useState(false);
  const hien = value == null || doi;

  useEffect(() => {
    if (!token || !hien) return;
    let conHieuLuc = true;
    const h = window.setTimeout(() => {
      api.suppliers.list(token, { q: q.trim() || undefined, status: "active", size: 8 })
        .then((r) => {
          if (!conHieuLuc) return;
          setKq(r.items);
          setLoi(null);
          setTro(-1);
        })
        .catch(() => conHieuLuc && setLoi("Không tải được danh sách nhà cung cấp."));
    }, q ? 300 : 0);
    return () => {
      conHieuLuc = false;
      window.clearTimeout(h);
    };
  }, [token, hien, q]);

  function chon(n: SupplierRow) {
    setDoi(false);
    setQ("");
    setTro(-1);
    setGap(false);
    onChange({ id: n.id, name: n.name });
  }

  function phim(e: KeyboardEvent<HTMLInputElement>) {
    const dem = kq?.length ?? 0;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (dem === 0) return;
      e.preventDefault();
      setGap(false);
      setTro((t) => (e.key === "ArrowDown" ? (t + 1) % dem : (t <= 0 ? dem - 1 : t - 1)));
    } else if (e.key === "Enter") {
      // Enter chỉ chọn khi đã tô một dòng; không thì để form chứa nó xử lý như phím Enter thường.
      if (tro >= 0 && kq && kq[tro]) {
        e.preventDefault();
        chon(kq[tro]);
      }
    } else if (e.key === "Escape" && kq && kq.length > 0 && !gap) {
      e.preventDefault();
      setGap(true);
    }
  }

  if (!hien && value) {
    return (
      <div className="hdm-ncc">
        <span className="hdm-ncc__the">{value.name}</span>
        {!khoa && <button type="button" className="kt-btn kt-btn--nho" onClick={() => setDoi(true)}>Đổi</button>}
      </div>
    );
  }
  const moDs = !!kq && kq.length > 0 && !gap;
  return (
    <div className="hdm-ncc hdm-ncc--tim">
      <input type="search" className="hdb-in" aria-label="Tìm nhà cung cấp" placeholder="Gõ tên, mã hoặc mã số thuế…" autoFocus
        role="combobox" aria-expanded={moDs} aria-controls={idDs} aria-autocomplete="list"
        aria-activedescendant={moDs && tro >= 0 ? `${idDs}-${tro}` : undefined}
        value={q} onKeyDown={phim}
        onChange={(e) => {
          setQ(e.target.value);
          setGap(false);
        }} />
      {loi && <span className="kt-o__loi" role="alert">{loi}</span>}
      {kq && kq.length === 0 && <span className="lds-mu">Không tìm thấy nhà cung cấp nào.</span>}
      {moDs && kq && (
        <div className="hdm-ncc__ds" role="listbox" id={idDs} aria-label="Nhà cung cấp">
          {kq.map((n, i) => (
            <button key={n.id} id={`${idDs}-${i}`} type="button" role="option" tabIndex={-1} aria-selected={i === tro}
              className={`hdm-ncc__dong${i === tro ? " is-tro" : ""}`} onClick={() => chon(n)}>
              <span>{n.name}</span>
              {n.code && <span className="lds-mu">{n.code}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
