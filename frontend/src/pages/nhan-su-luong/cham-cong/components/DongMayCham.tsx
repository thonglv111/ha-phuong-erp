// Dòng "Máy chấm công" trong thẻ Trung tâm Chấm công (tab Chấm công của tôi): một câu trạng thái và
// tối đa một nút. Lý do chặn chấm vẫn do `check_block_reason` nói, dòng này không nhắc lại.
import { useState } from "react";
import { Smartphone } from "lucide-react";
import { ApiError, api, type MayChamStatus } from "../../../../api/client";
import { ConfirmDialog } from "../../../../components/ConfirmDialog";
import { phatToast } from "../../../../lib/toastNoi";
import { dongMayCham } from "../shared/mayCham";

export function DongMayCham({
  token,
  may,
  onDoi,
}: {
  token: string;
  may: MayChamStatus;
  /** Gọi sau khi gửi/huỷ thành công → nạp lại trạng thái chấm công. */
  onDoi: () => void;
}) {
  const [dangGui, setDangGui] = useState(false);
  const [hoiHuy, setHoiHuy] = useState(false);
  const dong = dongMayCham(may);

  async function chay(viec: () => Promise<unknown>, thanhCong: string) {
    setDangGui(true);
    try {
      await viec();
      phatToast(thanhCong, "ok");
      onDoi();
    } catch (e) {
      phatToast(e instanceof ApiError || e instanceof Error ? e.message : "Không gửi được, thử lại sau.", "warn");
    } finally {
      setDangGui(false);
      setHoiHuy(false);
    }
  }

  function bamNut() {
    if (!dong.nut || dangGui) return;
    if (dong.nut.hanhDong === "huy") setHoiHuy(true);
    else void chay(() => api.attendance.registerDevice(token), "Đã gửi yêu cầu duyệt máy");
  }

  return (
    <>
      <div className={`cc-may-cham${dong.mo ? " cc-may-cham--mo" : ""}`}>
        <Smartphone size={14} className="cc-may-cham__ic" aria-hidden="true" />
        <span className="cc-may-cham__cau" title={dong.cau}>{dong.cau}</span>
        {dong.nut && (
          <button type="button" className="btn btn--ghost cc-may-cham__nut" onClick={bamNut} disabled={dangGui}>
            {dangGui && dong.nut.hanhDong === "dang_ky" ? "Đang gửi…" : dong.nut.nhan}
          </button>
        )}
      </div>
      <ConfirmDialog
        open={hoiHuy}
        title="Huỷ yêu cầu duyệt máy?"
        message="Máy này sẽ không được duyệt nữa. Muốn chấm công trên máy này, bạn đăng ký lại."
        confirmLabel="Huỷ yêu cầu"
        cancelLabel="Giữ lại"
        busy={dangGui}
        onConfirm={() => void chay(() => api.attendance.cancelDevice(token), "Đã huỷ yêu cầu duyệt máy")}
        onCancel={() => setHoiHuy(false)}
      />
    </>
  );
}
