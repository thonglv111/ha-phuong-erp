import { useCallback, useEffect, useRef, useState } from "react";

/** Tự đặt ô "Xuất từ kho" theo kho máy chủ gợi ý (kho đang có nhiều hàng nhất) khi mở phiếu xuất.
 *
 *  Gợi ý và danh sách kho là hai lời gọi riêng, về trước về sau tuỳ mạng, nên giữ gợi ý lại rồi mới
 *  đặt khi danh sách đã có kho đó. Người lập đã chọn kho hoặc đã sửa số thì gợi ý về muộn bị bỏ: đè
 *  lên là phiếu lấy hàng ở kho khác với kho người ta vừa chọn.
 *
 *  Trả về hàm `giuKho`: gọi khi người lập chạm vào phiếu, từ đó không tự đổi kho nữa.
 *
 *  Không dùng cờ huỷ ở effect hỏi: StrictMode chạy effect hai lần, lần dọn đầu sẽ vứt mất kết quả
 *  trong khi `daHoi` đã chặn lần hỏi thứ hai.
 */
export function useKhoGoiY({ bat, hoi, khoList, datKho }: {
  bat: boolean;
  hoi: () => Promise<{ kho_id: number | null }>;
  khoList: { id: number }[];
  datKho: (khoId: number) => void;
}): () => void {
  const daHoi = useRef(false);
  const giu = useRef(false);
  const [goiY, setGoiY] = useState<number | null>(null);

  useEffect(() => {
    if (!bat || daHoi.current) return;
    daHoi.current = true;
    hoi().then((r) => setGoiY(r.kho_id)).catch(() => {});
  }, [bat, hoi]);

  useEffect(() => {
    if (goiY == null || giu.current || !khoList.some((k) => k.id === goiY)) return;
    giu.current = true;
    datKho(goiY);
  }, [goiY, khoList, datKho]);

  return useCallback(() => { giu.current = true; }, []);
}
