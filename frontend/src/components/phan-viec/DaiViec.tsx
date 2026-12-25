// Dải việc đầu một màn lập mở từ việc được giao (theo `work-form-bar.tsx` của qt-mold): chứng từ nguồn, ai
// giao, ai làm, xong thì tới đâu; nút "Trả lại việc" đứng ở chân màn lập.
import { useCallback, useEffect, useState } from "react";
import { Undo2 } from "lucide-react";

import { viecDuocGiaoApi, type DuongViec, type ViecDuocGiao } from "../../api/viecDuocGiao";
import { nhacHopThu, SU_KIEN_HOP_THU } from "../../lib/demHopThu";
import { phatToast } from "../../lib/toastNoi";
import { luc } from "../../pages/cong-viec/chu";
import { docThamSoMan, useDongBoUrl } from "../../pages/ke-toan/shared/urlMan";
import { ConfirmDialog } from "../ConfirmDialog";
import { moNguon, TEN_NGUON } from "./lamViec";
import "./dai-viec.css";

const loiCua = (e: unknown) => (e instanceof Error ? e.message : "Chưa thực hiện được. Thử lại.");

export interface ViecTrenPhieu {
  viecId: number | null;
  du: (ViecDuocGiao & { duong: DuongViec }) | null;
  loi: boolean;
  /** Rời việc: màn về lại bình thường. */
  bo: () => void;
}

/** Việc mà màn `man` đang làm. Nằm trên địa chỉ (`workItem`) nên tải lại trang vẫn đúng việc. */
export function useViecTrenPhieu(token: string | null, man: string, viecMo?: number | null): ViecTrenPhieu {
  const [viecId, setViecId] = useState<number | null>(
    () => viecMo ?? (Number(docThamSoMan(man)?.get("workItem")) || null));
  useEffect(() => { if (viecMo) setViecId(viecMo); }, [viecMo]);
  useDongBoUrl(man, { workItem: viecId ? String(viecId) : undefined });

  const [du, setDu] = useState<ViecTrenPhieu["du"]>(null);
  const [loi, setLoi] = useState(false);
  const [lan, setLan] = useState(0);
  const taiLai = useCallback(() => setLan((n) => n + 1), []);
  useEffect(() => {
    window.addEventListener(SU_KIEN_HOP_THU, taiLai);
    return () => window.removeEventListener(SU_KIEN_HOP_THU, taiLai);
  }, [taiLai]);
  useEffect(() => {
    if (!token || !viecId) { setDu(null); setLoi(false); return; }
    let song = true;
    Promise.all([viecDuocGiaoApi.xem(token, viecId), viecDuocGiaoApi.duong(token, viecId)])
      .then(([viec, duong]) => { if (song) { setDu({ ...viec, duong }); setLoi(false); } })
      .catch(() => { if (song) { setDu(null); setLoi(true); } });
    return () => { song = false; };
  }, [token, viecId, lan]);

  const bo = useCallback(() => { setViecId(null); setDu(null); }, []);
  // Vừa đổi việc thì số liệu cũ không còn nói về việc này.
  return { viecId, du: du?.item.id === viecId ? du : null, loi, bo };
}

/** Câu nói khi việc không còn làm được; `null` = vẫn đang là việc của người này. */
function hetViec(du: NonNullable<ViecTrenPhieu["du"]>, toiId: number | null): string | null {
  if (du.item.status === "done") return "Việc này đã xong. Không cần lập nữa.";
  if (du.item.status === "cancelled") return "Việc này đã hủy.";
  if (du.item.status !== "assigned" || du.item.assignee?.id !== toiId)
    return "Việc này không còn của bạn: đã trả lại hoặc chuyển người khác.";
  return null;
}

function Muc({ nhan, gia, phu, lop }: { nhan: string; gia: React.ReactNode; phu?: string; lop?: string }) {
  return (
    <div className={lop ? `dv-muc ${lop}` : "dv-muc"}>
      <dt>{nhan}</dt>
      <dd>
        <span>{gia}</span>
        {phu && <span className="dv-phu">{phu}</span>}
      </dd>
    </div>
  );
}

export function DaiViec({ viec, toiId, onMo }: {
  viec: ViecTrenPhieu;
  toiId: number | null;
  onMo?: (nav: string, params?: Record<string, unknown>) => void;
}) {
  if (viec.loi) {
    return (
      <div className="dv dv--het" role="status">
        Không mở được việc này: có thể đã trả lại hoặc chuyển người khác.
      </div>
    );
  }
  if (!viec.du) return null;
  const { item: v, duong } = viec.du;
  const nguon = moNguon(v.source);
  const het = hetViec(viec.du, toiId);
  const giao = !v.assignedBy ? "Máy giao" : v.assignedBy.id === v.assignee?.id ? "Tự nhận" : v.assignedBy.name;
  const sau = duong.next;
  const boPhan = [...new Set(sau.flatMap((s) => (s.unit ? [s.unit] : [])))].join(" và ");
  const buoc = [...new Set(sau.map((s) => s.title))].join(" và ");
  return (
    <section className="dv" aria-label="Việc đang làm">
      {het && <p className="dv__het" role="status">{het}</p>}
      <dl className="dv__duong">
        <Muc nhan={TEN_NGUON[v.source.type] ?? "Chứng từ"}
          gia={nguon && onMo
            ? <button type="button" className="dv-so" onClick={() => onMo(nguon.nav, { ...nguon.params })}>{v.source.number}</button>
            : v.source.number}
          phu={duong.source.approvers.length ? `${duong.source.approvers.join(" và ")} đã duyệt` : undefined} />
        <Muc nhan="Người giao" gia={giao} phu={v.assignedAt ? luc(v.assignedAt) : undefined} />
        <Muc nhan="Người làm" gia={v.assignee?.name ?? "Chưa có"} lop={het ? undefined : "dv-muc--minh"} />
        <Muc nhan="Xong thì tới" gia={boPhan || buoc || "Hết việc"} phu={boPhan ? buoc : undefined} />
      </dl>
    </section>
  );
}

/** "Trả lại việc" ở chân màn lập, cho người đang giữ việc. Trả xong thì gọi `onXong`. */
export function NutTraViec({ token, viec, onXong }: { token: string; viec: ViecTrenPhieu; onXong: () => void }) {
  const [mo, setMo] = useState(false);
  const [lyDo, setLyDo] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const du = viec.du;
  if (!du?.actions.giveBack) return null;

  async function tra() {
    setDangGui(true);
    try {
      await viecDuocGiaoApi.traLai(token, du!.item.id, lyDo.trim());
      phatToast("Đã trả lại.", "ok");
      setMo(false);
      nhacHopThu();
      onXong();
    } catch (e) {
      phatToast(loiCua(e), "warn");
      nhacHopThu();
    } finally {
      setDangGui(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn--secondary dv-tra" onClick={() => setMo(true)}>
        <Undo2 size={16} aria-hidden="true" /> Trả lại việc
      </button>
      <ConfirmDialog open={mo} title="Trả lại việc" confirmLabel="Trả lại" cancelLabel="Thôi"
        busy={dangGui} confirmDisabled={!lyDo.trim()} closeOnBackdrop={false} onCancel={() => setMo(false)}
        onConfirm={() => void tra()}>
        <label className="dv-lydo">
          <span>Lý do trả lại (bắt buộc)</span>
          <textarea autoFocus rows={3} maxLength={500} value={lyDo} onChange={(e) => setLyDo(e.target.value)} />
        </label>
      </ConfirmDialog>
    </>
  );
}
