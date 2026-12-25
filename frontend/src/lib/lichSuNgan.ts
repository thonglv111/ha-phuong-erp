// App không có router, nên nút lùi của trình duyệt không tự biết có ngăn đang mở. Ngăn mở thì thêm một
// mục lịch sử tạm: bấm lùi là đóng ngăn, không rời màn.
import { useEffect, useRef } from "react";

const laMucNgan = () => Boolean((window.history.state as { ngan?: boolean } | null)?.ngan);
// Gỡ mục tạm chậm một nhịp: ngăn dựng lại ngay (StrictMode, đổi bản ghi) thì dùng tiếp mục cũ.
let henLui: ReturnType<typeof setTimeout> | undefined;

export function useBackDong(dangMo: boolean, dong: () => void): void {
  const dongRef = useRef(dong);
  dongRef.current = dong;
  useEffect(() => {
    if (!dangMo) return;
    clearTimeout(henLui);
    if (!laMucNgan()) window.history.pushState({ ...(window.history.state as object | null), ngan: true }, "");
    const lui = () => {
      if (!laMucNgan()) dongRef.current();
    };
    window.addEventListener("popstate", lui);
    return () => {
      window.removeEventListener("popstate", lui);
      henLui = setTimeout(() => {
        if (laMucNgan()) window.history.back();
      }, 0);
    };
  }, [dangMo]);
}
