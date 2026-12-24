// Phần đọc bên phải (và trong ngăn khi màn hẹp): một việc duyệt hoặc một tin. Theo `approval-drawer.tsx` và
// `pane-bodies.tsx` của qt-mold: tiêu đề, mã, tiền lớn, hạn, dải đã qua ai, bảng dòng hàng, dữ kiện; đáy là
// thanh quyết.
import { useCallback, useEffect, useState } from "react";
import { Clock, ExternalLink } from "lucide-react";

import type { VongDuyet } from "../../api/duyet";
import { duyetViecApi, type ChiTietViec, type TomTat } from "../../api/duyetViec";
import { hopThuApi, type DongTin, type DongViec } from "../../api/hopThu";
import { DaiQuaAi, oTuVong } from "../../components/duyet/DaiQuaAi";
import { ThanhQuyet } from "../../components/duyet/ThanhQuyet";
import { EmptyState } from "../../components/EmptyState";
import { navCuaKenh } from "../../lib/thongBaoMan";
import { money } from "../../utils/format";
import type { NavParams } from "../../components/AppShell";
import { CHU_TRANG_THAI_VIEC, chuHan, gio, tenNgay } from "./chu";

type MoMan = (nav: string, params?: NavParams) => void;

interface Du {
  viec: ChiTietViec;
  vong: VongDuyet | null;
  dong: { id: string; ten: string }[];
}

export function NganViec({
  token,
  dong,
  phien,
  coViecKe,
  onDuyet,
  onThayDoi,
  onMo,
}: {
  token: string;
  dong: DongViec;
  /** Đổi số này là đọc lại (có người vừa quyết, hoặc vừa lỗi). */
  phien: number;
  coViecKe: boolean;
  onDuyet: (sangViecKe: boolean) => void;
  onThayDoi: () => void;
  onMo: MoMan;
}) {
  const [du, setDu] = useState<Du | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [lai, setLai] = useState(0);
  const { taskId } = dong;

  useEffect(() => {
    let song = true;
    setLoi(null);
    (async () => {
      const viec = await duyetViecApi.chiTiet(token, taskId);
      // Dải người và dòng hàng là phần thêm: hỏng thì vẫn đọc và quyết được.
      const [vongs, hang] = await Promise.all([
        hopThuApi.tienTrinh(token, viec.type, viec.recordId).catch(() => [] as VongDuyet[]),
        viec.actions.reject ? hopThuApi.dongHang(token, taskId).then((r) => r.items).catch(() => []) : [],
      ]);
      if (song) setDu({ viec, vong: vongs.find((v) => v.runId === viec.runId) ?? vongs[0] ?? null, dong: hang });
    })().catch((e: unknown) => {
      if (song) setLoi(e instanceof Error ? e.message : "Không mở được việc này.");
    });
    return () => { song = false; };
  }, [token, taskId, phien, lai]);

  const thu = useCallback(() => setLai((n) => n + 1), []);
  // Đang hiện việc cũ trong lúc đọc việc mới thì không để bấm nhầm.
  if (loi) return <EmptyState trangThai="loi" tieuDeLoi="Không mở được việc này" loi={loi} onThuLai={thu} />;
  if (!du || du.viec.taskId !== taskId) return <EmptyState trangThai="dang-tai" />;

  const { viec } = du;
  const tom = viec.summary;
  const mo = tom.open;
  const trangThai = viec.status !== "pending" ? CHU_TRANG_THAI_VIEC[viec.status] : null;
  const han = !trangThai ? chuHan(dong) : null;
  const tieuDe = trangThai
    ? viec.typeTitle
    : `${viec.typeTitle} ${viec.kind === "consult" ? "chờ bạn cho ý kiến" : "chờ bạn duyệt"}`;
  const moChungTu = mo ? () => onMo(mo.nav, mo.params as NavParams) : null;

  return (
    <div className="ht-doc">
      <div className="ht-doc__than">
        <div className="ht-doc__dau">
          <div className="ht-doc__ten">
            <h2>{tieuDe}</h2>
            {viec.number &&
              (moChungTu ? (
                <button type="button" className="ht-doc__ma" onClick={moChungTu}>{viec.number}</button>
              ) : (
                <span className="ht-doc__ma ht-doc__ma--chu">{viec.number}</span>
              ))}
            {tom.party && <span className="ht-doc__doitac">{tom.party}</span>}
          </div>
          {dong.amount !== null && <p className="ht-doc__tien">{money(dong.amount)}</p>}
        </div>
        {(han || trangThai || viec.delegatedFrom || viec.addedBy) && (
          <div className="ht-doc__nhan">
            {trangThai && <span className={`ht-chip ht-chip--${trangThai.sac}`}>{trangThai.chu}</span>}
            {han && (
              <span className={`ht-chip ht-chip--${dong.overdue ? "do" : "vang"}`}>
                <Clock size={12} aria-hidden="true" />
                {han}
              </span>
            )}
            {viec.delegatedFrom && <span className="ht-doc__ghi">Bạn duyệt thay {viec.delegatedFrom.name}</span>}
            {viec.addedBy && <span className="ht-doc__ghi">{viec.addedBy.name} thêm bạn vào duyệt</span>}
          </div>
        )}
        {du.vong && <DaiQuaAi o={oTuVong(du.vong)} />}
        {viec.comment && trangThai && (
          <dl className="ht-doc__kien">
            <dt>Ý kiến của bạn</dt>
            <dd>{viec.comment}</dd>
          </dl>
        )}
        <BangDong tom={tom} />
        {tom.facts.length > 0 && (
          <dl className="ht-doc__dukien">
            {tom.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd className={f.tone ? `is-${f.tone}` : undefined}>{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <ThanhQuyet
        token={token}
        viec={viec}
        dong={du.dong}
        coViecKe={coViecKe}
        onDuyet={onDuyet}
        onThayDoi={() => { thu(); onThayDoi(); }}
        truoc={
          moChungTu ? (
            <button
              type="button"
              className={`btn btn--secondary${viec.number ? " ht-doc__mo" : ""}`}
              onClick={moChungTu}
            >
              <ExternalLink size={16} aria-hidden="true" />Mở chứng từ
            </button>
          ) : undefined
        }
      />
    </div>
  );
}

function BangDong({ tom }: { tom: TomTat }) {
  if (tom.columns.length === 0 || tom.rows.length === 0) return null;
  const so = (kind: string) => kind !== "text";
  const chu = (kind: string, v: string | number | null | undefined) => {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v !== "number") return v;
    return kind === "money" ? money(v) : v.toLocaleString("vi-VN");
  };
  return (
    <div className="ht-doc__bang">
      <table>
        <thead>
          <tr>{tom.columns.map((c) => <th key={c.key} className={so(c.kind) ? "is-so" : undefined}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {tom.rows.map((r, i) => (
            <tr key={i}>
              {tom.columns.map((c) => (
                <td key={c.key} data-nhan={c.label} className={so(c.kind) ? "is-so" : undefined}>
                  {chu(c.kind, r[c.key])}
                  {c.note && r[c.note] != null && r[c.note] !== "" && <span className="ht-doc__chu">{r[c.note]}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {tom.moreRows > 0 && <p className="ht-doc__them">Còn {tom.moreRows} dòng nữa</p>}
    </div>
  );
}

export function NganTin({ dong, onMo }: { dong: DongTin; onMo: MoMan }) {
  const nav = dong.target.kenh ? navCuaKenh(dong.target.kenh) : null;
  return (
    <div className="ht-doc">
      <div className="ht-doc__than">
        <div className="ht-doc__ten">
          <span className="ht-doc__ghi">{tenNgay(dong.day)} lúc {gio(dong.at)}</span>
          <h2>{dong.title}</h2>
          {dong.sub && <span className="ht-doc__doitac">{dong.sub}</span>}
          {dong.count > 1 && <span className="ht-doc__ghi">Đã gửi {dong.count} lần trong ngày</span>}
        </div>
      </div>
      {nav && (
        <div className="ht-doc__day">
          <button type="button" className="btn btn--accent" onClick={() => onMo(nav, dong.target.params as NavParams)}>
            <ExternalLink size={16} aria-hidden="true" />Mở trang liên quan
          </button>
        </div>
      )}
    </div>
  );
}
