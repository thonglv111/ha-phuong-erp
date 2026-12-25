// "Người làm": ai đang cầm việc và danh sách để chọn, theo `assignee.tsx` của qt-mold. Người ít việc nhất
// đứng đầu; người vừa trả lại được ghi rõ.
import { useState } from "react";
import { ChevronDown } from "lucide-react";

import type { NguoiViec } from "../../api/viecDuocGiao";
import { AnhNguoi } from "../duyet/ChuoiNguoi";
import { PopoverO } from "../PopoverO";

export type UngVien = NguoiViec & { open: number };

/** Ít việc đứng trước; người vừa trả lại xuống cuối. */
export const xepNguoi = (ds: readonly UngVien[], traId: number | null) =>
  [...ds].sort((a, b) => Number(a.id === traId) - Number(b.id === traId) || a.open - b.open);

export function ChonNguoi({ nguoi, dang, traId, tuLam, khoa, onChon }: {
  /** `null` = đang tải. */
  nguoi: readonly UngVien[] | null;
  dang: NguoiViec | null;
  traId: number | null;
  /** Có thì cuối danh sách có "Tôi tự làm". */
  tuLam?: () => void;
  khoa: boolean;
  onChon: (n: UngVien) => void;
}) {
  const [neo, setNeo] = useState<HTMLElement | null>(null);
  const ds = xepNguoi(nguoi ?? [], traId);
  const anh = (n: NguoiViec) => <AnhNguoi nguoi={{ id: String(n.id), name: n.name }} />;
  return (
    <>
      <button type="button" className={`nv-chon${dang ? "" : " is-trong"}`} disabled={khoa || !nguoi}
        aria-label="Người làm" aria-haspopup="dialog" aria-expanded={!!neo}
        onClick={(e) => setNeo(neo ? null : e.currentTarget)}>
        {dang && anh(dang)}
        <span className="nv-chon__ten">{dang?.name ?? (nguoi ? "Chọn người" : "Đang tải")}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {neo && (
        <PopoverO anchor={neo} label="Chọn người làm" width={320} onDong={() => setNeo(null)}>
          <ul className="nv-ds">
            {ds.map((n, i) => {
              const vuaTra = n.id === traId;
              const ghi = vuaTra ? "Vừa trả lại" : i === 0 ? "Ít việc nhất" : "";
              return (
                <li key={n.id}>
                  <button type="button" className={dang?.id === n.id ? "on" : undefined} aria-pressed={dang?.id === n.id}
                    onClick={() => { setNeo(null); onChon(n); }}>
                    {anh(n)}
                    <span className="nv-ds__ai">
                      <span>{n.name}</span>
                      {ghi && <span className={vuaTra ? "nv-ds__tra" : "nv-mu"}>{ghi}</span>}
                    </span>
                    <span className="nv-mu">{n.open ? `đang làm ${n.open} việc` : "đang rảnh"}</span>
                  </button>
                </li>
              );
            })}
            {!ds.length && !tuLam && <li className="nv-mu nv-ds__het">Vai này chưa có người.</li>}
            {tuLam && (
              <li className="nv-ds__toi">
                <button type="button" onClick={() => { setNeo(null); tuLam(); }}>Tôi tự làm</button>
              </li>
            )}
          </ul>
        </PopoverO>
      )}
    </>
  );
}
