// Đơn nào đang chờ CHÍNH người xem: nút quyết ở dòng chỉ hiện cho những đơn này.
import { useEffect, useState } from "react";

import { authed } from "../../../api/client";
import { SU_KIEN_HOP_THU } from "../../../lib/demHopThu";

export function useViecDangGiu(token: string, loai: string, tick?: unknown): ReadonlySet<number> {
  const [ds, setDs] = useState<ReadonlySet<number>>(new Set());
  const [lan, setLan] = useState(0);
  useEffect(() => {
    const doi = () => setLan((n) => n + 1);
    window.addEventListener(SU_KIEN_HOP_THU, doi);
    return () => window.removeEventListener(SU_KIEN_HOP_THU, doi);
  }, []);
  useEffect(() => {
    let bo = false;
    authed<{ items: { recordId: string }[] }>(`/api/duyet/tasks?view=pending&type=${loai}&limit=100`, token)
      .then((r) => { if (!bo) setDs(new Set((r.items ?? []).map((x) => Number(x.recordId)))); })
      .catch(() => { if (!bo) setDs(new Set()); });
    return () => { bo = true; };
  }, [token, loai, tick, lan]);
  return ds;
}
