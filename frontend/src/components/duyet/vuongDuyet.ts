// Việc nào trong danh sách không duyệt nhanh được và vì sao, hỏi máy chủ trước để nút nói đúng ngay từ đầu.
import { useEffect, useState } from "react";

import { hopThuApi, type VuongDuyet } from "../../api/hopThu";

/** Máy chủ nhận tối đa chừng này việc một lần. */
const MOI_LAN = 100;
const TRONG: ReadonlyMap<string, VuongDuyet> = new Map();

export function useVuongDuyet(token: string, taskIds: readonly string[]): ReadonlyMap<string, VuongDuyet> {
  const khoa = taskIds.join(",");
  const [kq, setKq] = useState(TRONG);
  useEffect(() => {
    const ds = khoa ? khoa.split(",") : [];
    if (!ds.length) return;
    let bo = false;
    void (async () => {
      const vuong = new Map<string, VuongDuyet>();
      for (let i = 0; i < ds.length; i += MOI_LAN) {
        const { blocked } = await hopThuApi.xemTruocDuyet(token, ds.slice(i, i + MOI_LAN));
        blocked.forEach((v) => vuong.set(v.taskId, v));
      }
      if (!bo) setKq(vuong);
    })().catch(() => {}); // Chưa hỏi được thì nút vẫn bấm được: lúc bấm hỏi lại và nói lỗi.
    return () => { bo = true; };
  }, [token, khoa]);
  return kq;
}

/** Máy chủ sẽ từ chối: câu lý do. Còn phải gõ thì không tính, bấm là mở hộp. */
export const lyDoKhoa = (v: VuongDuyet | undefined): string | undefined => (v && !v.input ? v.reason : undefined);

/** Câu đầu của lý do, cho chỗ hẹp trên dòng; cả câu nằm ở chú thích của nút. */
export const cauDau = (lyDo: string): string => lyDo.split(/(?<=\.)\s/)[0];
