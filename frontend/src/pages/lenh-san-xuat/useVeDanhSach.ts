import { useEffect, useRef } from "react";

/** Bấm lại mục trên thanh bên khi đang mở một trang con: `yeuCau` tăng thì chạy `ve`. Trang con truyền
 *  vào đúng hàm của nút Quay lại, nên còn thay đổi chưa lưu thì vẫn hỏi như cũ. */
export function useVeDanhSach(yeuCau: number, ve: () => void) {
  const viec = useRef(ve);
  viec.current = ve;
  const cu = useRef(yeuCau);
  useEffect(() => {
    if (yeuCau === cu.current) return;
    cu.current = yeuCau;
    viec.current();
  }, [yeuCau]);
}
