// Đọc lại một thứ khi có sự kiện đẩy, mỗi lúc MỘT lượt (phiếu giao đứng ở "Đang tải…" 3,4 giây: mỗi sự
// kiện lại bỏ lượt đang đọc để đọc lại từ đầu). Sự kiện tới giữa chừng chỉ hẹn đúng một lượt đọc tiếp;
// lượt nào về cũng được hiện, nên câu cũ không thể đè câu mới.
import { useCallback, useEffect, useRef } from "react";

/** `khoa` là thứ đang đọc (rỗng = chưa đọc được), đổi thì bỏ lượt dở. `nhip` đổi thì đọc lại.
 *  Trả `bo`: gọi khi vừa ghi xong và đã có số mới, để lượt đọc đang treo không đè lên. */
export function useDocNoiTiep<T>(
  khoa: string,
  nhip: string,
  doc: () => Promise<T>,
  nhan: (v: T) => void,
  hong: (e: unknown) => void,
): () => void {
  const st = useRef({ dang: false, lai: false, the: 0 });
  const moi = useRef({ doc, nhan, hong });
  moi.current = { doc, nhan, hong };

  const chay = useCallback(function chayLuot() {
    const s = st.current;
    if (s.dang) {
      s.lai = true;
      return;
    }
    s.dang = true;
    s.lai = false;
    const the = s.the;
    moi.current.doc()
      .then(
        (v) => { if (the === s.the) moi.current.nhan(v); },
        (e) => { if (the === s.the) moi.current.hong(e); },
      )
      .finally(() => {
        if (the !== s.the) return;
        s.dang = false;
        if (s.lai) chayLuot();
      });
  }, []);

  useEffect(() => {
    const s = st.current;
    return () => {
      s.the++;
      s.dang = false;
      s.lai = false;
    };
  }, [khoa]);

  useEffect(() => {
    if (khoa) chay();
  }, [khoa, nhip, chay]);

  return useCallback(() => {
    const s = st.current;
    s.the++;
    s.dang = false;
    if (s.lai) chay();
  }, [chay]);
}
