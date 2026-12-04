// Cầu nối để màn con bắn toast của AppShell (app chưa có toast provider chung). AppShell nghe sự kiện
// này và gọi `pushToast`; màn con chỉ cần `phatToast(...)`.
export type SacToast = "ok" | "warn" | "info";

export const SU_KIEN_TOAST = "svn:toast";

export function phatToast(text: string, tone: SacToast = "info"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SU_KIEN_TOAST, { detail: { text, tone } }));
}
