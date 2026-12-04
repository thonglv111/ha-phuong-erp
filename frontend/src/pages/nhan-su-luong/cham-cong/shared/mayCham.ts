// Câu trạng thái dòng "Máy chấm công" ở tab Chấm công của tôi (spec 2026-12-04-may-cham-cong-design.md).
// Tách thuần để test: chọn câu + nút theo `trang_thai_may_nay`, không đụng React.
import type { MayChamStatus, TrangThaiMayCham } from "../../../../api/client";

export type HanhDongMay = "dang_ky" | "huy";

export interface DongMay {
  /** Một câu trạng thái. */
  cau: string;
  /** Tối đa một nút phụ; `null` = không nút. */
  nut: { nhan: string; hanhDong: HanhDongMay } | null;
  /** `true` = chỉ là dòng chữ mờ (máy đang dùng, không cần làm gì). */
  mo: boolean;
}

/** "08:12" theo giờ Việt Nam; chuỗi thiếu múi giờ coi là UTC như `fmtDateTime`. */
export function gioPhut(iso: string | null | undefined): string {
  if (!iso) return "";
  const coMui = /[zZ]|[+-]\d{2}:?\d{2}$/.test(iso);
  const d = new Date(coMui ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false });
}

/** Bỏ dấu chấm cuối lý do để câu không dính ".." khi nối thêm dấu chấm kết câu. */
function boChamCuoi(s: string): string {
  return s.trim().replace(/[.\s]+$/u, "");
}

/** Công tắc bật mà máy này chưa hợp lệ: băng vàng phía trên đã nói lý do, nên dòng máy chỉ dùng câu ngắn. */
export function chanVayMay(m: MayChamStatus): boolean {
  return m.bat_buoc && m.trang_thai_may_nay !== "dang_dung";
}

export function dongMayCham(m: MayChamStatus): DongMay {
  const ngan = chanVayMay(m);
  switch (m.trang_thai_may_nay) {
    case "dang_dung":
      return {
        cau: `Máy chấm công: ${m.may_nay?.ten_may ?? m.may_dang_dung?.ten_may ?? "máy này"}`,
        nut: null,
        mo: true,
      };
    case "chua_dang_ky":
      return m.may_dang_dung
        ? {
            cau: ngan
              ? `Máy chấm công của bạn: ${m.may_dang_dung.ten_may}`
              : `Máy chấm công của bạn là ${m.may_dang_dung.ten_may}. Muốn chấm trên máy này thì xin đổi máy.`,
            nut: { nhan: "Xin đổi sang máy này", hanhDong: "dang_ky" },
            mo: false,
          }
        : {
            cau: ngan ? "Máy này chưa đăng ký chấm công." : "Máy này chưa là máy chấm công của bạn.",
            nut: { nhan: "Đăng ký máy này", hanhDong: "dang_ky" },
            mo: false,
          };
    case "cho_duyet": {
      const gio = gioPhut(m.may_nay?.requested_at);
      const goc = gio ? `Đang chờ duyệt máy này (gửi ${gio})` : "Đang chờ duyệt máy này";
      return { cau: ngan ? goc : `${goc}.`, nut: { nhan: "Huỷ yêu cầu", hanhDong: "huy" }, mo: false };
    }
    case "tu_choi": {
      const lyDo = boChamCuoi(m.may_nay?.decision_note ?? "");
      return {
        cau: ngan ? "Máy này bị từ chối" : lyDo ? `Máy này bị từ chối: ${lyDo}.` : "Máy này bị từ chối.",
        nut: { nhan: "Đăng ký lại", hanhDong: "dang_ky" },
        mo: false,
      };
    }
    case "thu_hoi":
      return {
        cau: ngan ? "Máy này đã bị thu hồi" : "Máy này đã bị thu hồi.",
        nut: { nhan: "Đăng ký lại", hanhDong: "dang_ky" },
        mo: false,
      };
    case "cua_nguoi_khac":
      return {
        cau: ngan ? "Máy này là máy chấm công của người khác" : "Máy này đang là máy chấm công của người khác.",
        nut: null,
        mo: false,
      };
  }
}

/** Nhãn + lớp chip của một máy ở bảng người duyệt. Màu theo bộ `--tt-*`: chờ duyệt vàng, đang dùng lá,
 *  từ chối đỏ, thu hồi cam, đã huỷ xám. */
export const NHAN_MAY: Record<TrangThaiMayCham, [string, string]> = {
  cho_duyet: ["cc-badge-status--pending", "Chờ duyệt"],
  dang_dung: ["cc-badge-status--approved", "Đang dùng"],
  tu_choi: ["cc-badge-status--rejected", "Từ chối"],
  thu_hoi: ["cc-badge-status--thuhoi", "Thu hồi"],
  huy: ["cc-badge-status--cancelled", "Đã huỷ"],
};
