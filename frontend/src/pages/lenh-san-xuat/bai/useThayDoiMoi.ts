import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../../api/client";

/** Mốc sửa mới nhất trong các mốc (chuỗi ISO). */
export const mocMoiNhat = (ds: (string | null | undefined)[]): string | null =>
  ds.reduce<string | null>((a, b) => (b && (!a || Date.parse(b) > Date.parse(a)) ? b : a), null);

/** Có ai khác vừa sửa bản đang mở không. Tín hiệu real-time (`eventTick`) chỉ nói CÓ gì đó đổi ở đâu
 *  đó trong xưởng, kể cả việc của chính mình hay đơn mua của người khác, nên phải hỏi lại mốc sửa trên
 *  máy chủ: mới hơn mốc đang hiện thì mới báo.
 *  - `moc`: mốc sửa của bản đang hiện.
 *  - `docMoc`: đọc mốc sửa hiện tại của máy chủ; trả 404 thì gọi `onMat` (bản ghi không còn).
 *  - `dangLam`: đang tự ghi, mốc trên màn chưa kịp đổi nên chưa báo. */
export function useThayDoiMoi(
  eventTick: number, moc: string | null, docMoc: () => Promise<string | null>,
  { dangLam = false, onMat }: { dangLam?: boolean; onMat?: () => void } = {},
): boolean {
  const [mayChu, setMayChu] = useState<string | null>(null);
  const viec = useRef({ docMoc, onMat });
  viec.current = { docMoc, onMat };
  const tickCu = useRef(eventTick);
  const luot = useRef(0);
  useEffect(() => {
    if (eventTick === tickCu.current) return;
    tickCu.current = eventTick;
    const l = ++luot.current;
    viec.current.docMoc().then((m) => {
      if (l === luot.current) setMayChu(m);
    }).catch((e: unknown) => {
      if (l === luot.current && e instanceof ApiError && e.status === 404) viec.current.onMat?.();
    });
  }, [eventTick]);
  return !dangLam && !!mayChu && !!moc && Date.parse(mayChu) > Date.parse(moc);
}
