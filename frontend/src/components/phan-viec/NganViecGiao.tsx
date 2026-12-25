// Ngăn một việc được giao, theo `item-drawer.tsx` của qt-mold: việc gì, đang ở ai, đã qua những đâu, và
// những nút người đang xem bấm được (máy chủ quyết nút nào hiện).
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, X } from "lucide-react";

import { viecDuocGiaoApi, type NguoiViec, type ViecDuocGiao } from "../../api/viecDuocGiao";
import { nhacHopThu, SU_KIEN_HOP_THU } from "../../lib/demHopThu";
import { phatToast } from "../../lib/toastNoi";
import { luc } from "../../pages/cong-viec/chu";
import { money } from "../../utils/format";
import type { NavParams } from "../AppShell";
import { EmptyState } from "../EmptyState";
import { Select } from "../Select";
import { moDeLam, moNguon, TEN_NGUON } from "./lamViec";
import "../../pages/hop-thu/hop-thu.css";
import "./ngan-viec.css";

const loiCua = (e: unknown) => (e instanceof Error ? e.message : "Chưa thực hiện được. Thử lại.");

function trangThai(v: ViecDuocGiao["item"]): string {
  if (v.status === "queued") return v.queue === "pool" ? "Chờ nhận" : "Chờ chia";
  if (v.status === "assigned") return "Đang làm";
  return v.status === "done" ? "Đã xong" : "Đã hủy";
}

export function NganViecGiao({ token, viecId, onDong, onMo }: {
  token: string;
  viecId: number;
  onDong: () => void;
  onMo: (nav: string, params?: NavParams) => void;
}) {
  const [du, setDu] = useState<ViecDuocGiao | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [lan, setLan] = useState(0);
  const [hop, setHop] = useState<"tra" | "chia" | "tach" | null>(null);
  const [lyDo, setLyDo] = useState("");
  const [nguoi, setNguoi] = useState<(NguoiViec & { open: number })[]>([]);
  const [chon, setChon] = useState("");
  const [dong, setDong] = useState<ReadonlySet<number>>(new Set());
  const [dangGui, setDangGui] = useState(false);

  const taiLai = useCallback(() => setLan((n) => n + 1), []);

  useEffect(() => {
    let song = true;
    viecDuocGiaoApi.xem(token, viecId)
      .then((ra) => { if (song) { setDu(ra); setLoi(null); } })
      .catch((e: unknown) => { if (song) { setDu(null); setLoi(loiCua(e)); } });
    return () => { song = false; };
  }, [token, viecId, lan]);

  useEffect(() => {
    window.addEventListener(SU_KIEN_HOP_THU, taiLai);
    return () => window.removeEventListener(SU_KIEN_HOP_THU, taiLai);
  }, [taiLai]);

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".cdlg-overlay")) onDong();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onDong]);

  /** `roiTay`: làm xong thì việc không còn là của mình (trả lại), đóng ngăn luôn. */
  async function lam(viec: () => Promise<unknown>, xong: string, roiTay = false) {
    setDangGui(true);
    try {
      await viec();
      phatToast(xong, "ok");
      setHop(null);
      setLyDo("");
      setDong(new Set());
      if (roiTay) onDong();
    } catch (e) {
      phatToast(loiCua(e), "warn");
    } finally {
      setDangGui(false);
      // Người khác làm trước cũng đọc lại: nút đổi theo đúng tình trạng mới.
      taiLai();
      nhacHopThu();
    }
  }

  async function moChia(vaiId: number) {
    try {
      const ra = await viecDuocGiaoApi.nguoiDeChia(token, vaiId);
      setNguoi(ra.people);
      setChon("");
      setHop("chia");
    } catch (e) {
      phatToast(loiCua(e), "warn");
    }
  }

  const v = du?.item;
  const co = du?.actions;
  const nguon = v && moNguon(v.source);
  // Người chia việc thì giao đi chứ không làm ở đây; tự nhận về mới có nút làm.
  const deLam = v && co?.create && !(co.dispatch && !co.giveBack) ? moDeLam(v.step, v.source) : null;
  const tenNguon = v ? TEN_NGUON[v.source.type] ?? "Chứng từ" : "";

  return (
    <>
      <div className="cv-phu" onClick={onDong} aria-hidden="true" />
      <div className="ht-ngan" role="dialog" aria-label={v ? v.title : "Việc được giao"}>
        <div className="ht-ngan__dau">
          <span className="ht-ngan__vitri" />
          <button type="button" className="ht-nut" aria-label="Đóng" onClick={onDong}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {loi ? (
          <EmptyState trangThai="loi" tieuDeLoi="Không mở được việc này" loi={loi} onThuLai={taiLai} />
        ) : !du || !v || !co ? (
          <EmptyState trangThai="dang-tai" />
        ) : (
          <div className="ht-doc">
            <div className="ht-doc__than">
              <div className="ht-doc__dau">
                <div className="ht-doc__ten">
                  <h2>{v.title}</h2>
                  <span className="ht-chip">{trangThai(v)}</span>
                  {v.summary.party && <span className="ht-doc__doitac">{v.summary.party}</span>}
                </div>
                {v.summary.amount !== null && <p className="ht-doc__tien">{money(v.summary.amount)}</p>}
              </div>

              <dl className="nv-su">
                <div><dt>{tenNguon}</dt><dd>{v.source.number}</dd></div>
                {v.unit && <div><dt>Vai nhận</dt><dd>{v.unit.title}</dd></div>}
                {v.assignee && <div><dt>Người làm</dt><dd>{v.assignee.name}</dd></div>}
                {v.assignedBy && v.assignedBy.id !== v.assignee?.id && (
                  <div><dt>Người giao</dt><dd>{v.assignedBy.name}</dd></div>
                )}
                {v.dueAt && (
                  <div>
                    <dt>Hạn</dt>
                    <dd>{luc(v.dueAt)}{v.overdue && <span className="ht-chip ht-chip--do">Quá hạn</span>}</dd>
                  </div>
                )}
              </dl>

              {du.lines.length > 0 && (
                <section className="nv-khoi">
                  <h3>Còn phải làm</h3>
                  <ul className="nv-mon">
                    {du.lines.map((m) => (
                      <li key={m.id}>
                        <label>
                          {hop === "tach" && (
                            <input type="checkbox" checked={dong.has(m.id)} onChange={(e) => {
                              const moi = new Set(dong);
                              if (e.target.checked) moi.add(m.id); else moi.delete(m.id);
                              setDong(moi);
                            }} />
                          )}
                          <span>{m.name}</span>
                        </label>
                        <span className="nv-sl">{m.left.toLocaleString("vi-VN")} {v.summary.uom}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {du.history.length > 0 && (
                <section className="nv-khoi">
                  <h3>Đã qua</h3>
                  <ol className="nv-qua">
                    {du.history.map((h, i) => (
                      <li key={i}>
                        <span>{h.action}</span>
                        <span>{h.by?.name}</span>
                        <time>{luc(h.at)}</time>
                        {h.detail && <p>{h.detail}</p>}
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>

            {hop && (
              <form className="nv-hop" onSubmit={(e) => {
                e.preventDefault();
                if (hop === "tra") void lam(() => viecDuocGiaoApi.traLai(token, v.id, lyDo.trim()), "Đã trả lại.", true);
                else if (hop === "chia") void lam(() => viecDuocGiaoApi.chia(token, v.id, Number(chon)), "Đã chia việc.");
                else void lam(() => viecDuocGiaoApi.tachDong(token, v.id, [...dong]), "Đã tách thành việc riêng.");
              }}>
                {hop === "tra" && (
                  <label className="nv-hop__o">
                    <span>Lý do trả lại</span>
                    <textarea autoFocus rows={3} maxLength={500} value={lyDo} onChange={(e) => setLyDo(e.target.value)} />
                  </label>
                )}
                {hop === "chia" && (
                  <div className="nv-hop__o">
                    <span>Người nhận</span>
                    <Select ariaLabel="Người nhận" value={chon} onChange={setChon} options={[
                      { value: "", label: nguoi.length ? "Chọn người" : "Vai này chưa có người" },
                      ...nguoi.map((n) => ({ value: String(n.id), label: `${n.name} (đang làm ${n.open} việc)` })),
                    ]} />
                  </div>
                )}
                {hop === "tach" && <p className="nv-hop__o">Tích những dòng tách thành việc riêng ở trên.</p>}
                <div className="nv-nut">
                  <button type="button" className="btn btn--secondary" onClick={() => setHop(null)}>Thôi</button>
                  <button type="submit" className="btn btn--accent" disabled={dangGui
                    || (hop === "tra" ? !lyDo.trim() : hop === "chia" ? !chon : !dong.size || dong.size >= du.lines.length)}>
                    {hop === "tra" ? "Trả lại" : hop === "chia" ? "Chia việc" : "Tách"}
                  </button>
                </div>
              </form>
            )}

            {!hop && (
              <div className="ht-doc__day nv-day">
                {nguon && (
                  <button type="button" className="btn btn--secondary" onClick={() => onMo(nguon.nav, nguon.params)}>
                    <ExternalLink size={16} aria-hidden="true" />Mở {tenNguon.toLocaleLowerCase("vi")}
                  </button>
                )}
                <div className="nv-nut">
                  {co.giveBack && (
                    <button type="button" className="btn btn--secondary" onClick={() => setHop("tra")}>Trả lại</button>
                  )}
                  {co.takeBack && (
                    <button type="button" className="btn btn--secondary" disabled={dangGui}
                      onClick={() => void lam(() => viecDuocGiaoApi.thuLai(token, v.id), "Đã thu lại việc.")}>Thu lại</button>
                  )}
                  {co.split && (
                    <button type="button" className="btn btn--secondary" onClick={() => setHop("tach")}>Tách dòng</button>
                  )}
                  {co.selfAssign && (
                    <button type="button" className="btn btn--secondary" disabled={dangGui}
                      onClick={() => void lam(() => viecDuocGiaoApi.tuLam(token, v.id), "Bạn đã nhận làm việc này.")}>
                      Tự làm
                    </button>
                  )}
                  {co.dispatch && v.unit && (
                    <button type="button" className={`btn ${v.status === "queued" ? "btn--accent" : "btn--secondary"}`}
                      onClick={() => void moChia(v.unit!.id)}>
                      {v.status === "assigned" ? "Chia lại" : "Chia cho…"}
                    </button>
                  )}
                  {co.claim && (
                    <button type="button" className="btn btn--accent" disabled={dangGui}
                      onClick={() => void lam(() => viecDuocGiaoApi.nhan(token, v.id), "Bạn đã nhận việc.")}>Nhận việc</button>
                  )}
                  {deLam && (
                    <button type="button" className="btn btn--accent" onClick={() => onMo(deLam.nav, deLam.params)}>
                      {v.title}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
