// Cầu nối giữa trang web và vỏ app SVN Chấm công (Capacitor, thư mục `mobile/`).
// Vỏ app nạp thẳng trang web thật nên chính frontend phải biết mình đang chạy trong app để gọi hai plugin
// native (mã điện thoại, vị trí kèm cờ GPS giả). Mở trên trình duyệt thường thì `trongApp()` là false và
// mọi đường app bị bỏ qua. Spec: docs/superpowers/specs/2026-12-05-app-cham-cong-design.md.
import { Capacitor, registerPlugin } from "@capacitor/core";

// Kiểu hai plugin chép từ mobile/src/plugins.d.ts (không import xuyên thư mục).
export interface ThongTinThietBi {
  /** SHA-256 hex (64 ký tự thường) của mã phần cứng; máy chủ băm thêm một lần nữa trước khi lưu. */
  maThietBi: string;
  heDieuHanh: "android" | "ios";
  /** versionName (Android) hoặc CFBundleShortVersionString (iOS), dạng x.y.z. */
  phienBan: string;
}

export interface ThietBiPlugin {
  layThongTin(): Promise<ThongTinThietBi>;
}

export interface LayViTriTuyChon {
  doChinhXacCao?: boolean;
  /** Mili giây, mặc định 15000; native kẹp trong 1000–60000. */
  hetGioMs?: number;
}

export interface ViTriThat {
  latitude: number;
  longitude: number;
  /** Sai số ngang, mét. */
  accuracy: number;
  /** true khi vị trí do ứng dụng giả lập. */
  gpsGia: boolean;
}

/** Mã lỗi (thuộc tính `code` của lỗi plugin). */
export type MaLoiViTri = "TU_CHOI_QUYEN" | "HET_GIO" | "DANG_BAN";

export interface ViTriThatPlugin {
  layViTri(tuyChon?: LayViTriTuyChon): Promise<ViTriThat>;
}

let thietBi: ThietBiPlugin | null = null;
let viTriThat: ViTriThatPlugin | null = null;
const plugThietBi = () => (thietBi ??= registerPlugin<ThietBiPlugin>("ThietBi"));
const plugViTri = () => (viTriThat ??= registerPlugin<ViTriThatPlugin>("ViTriThat"));

/** Trang đang chạy trong vỏ app (Android hoặc iPhone). */
export function trongApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

let thongTinDaDoc: Promise<ThongTinThietBi> | null = null;

/** Mã máy, hệ điều hành, phiên bản app. Gọi plugin một lần rồi nhớ; lỗi thì lần sau thử lại. */
export function thongTinApp(): Promise<ThongTinThietBi> {
  if (!thongTinDaDoc) {
    thongTinDaDoc = plugThietBi()
      .layThongTin()
      .catch((e: unknown) => {
        thongTinDaDoc = null;
        throw e;
      });
  }
  return thongTinDaDoc;
}

/** Vị trí lấy bằng plugin native, kèm cờ `gpsGia`. Lỗi có `code` = `TU_CHOI_QUYEN` | `HET_GIO` | `DANG_BAN`. */
export function viTriApp(tuyChon: LayViTriTuyChon = { doChinhXacCao: true, hetGioMs: 15000 }): Promise<ViTriThat> {
  return plugViTri().layViTri(tuyChon);
}

/** Ba header gắn vào mọi request API khi chạy trong app; ngoài app hoặc plugin lỗi thì rỗng. */
export async function headerApp(): Promise<Record<string, string>> {
  if (!trongApp()) return {};
  try {
    const t = await thongTinApp();
    return {
      "X-Ma-Thiet-Bi": t.maThietBi,
      "X-He-Dieu-Hanh": t.heDieuHanh,
      "X-App-Phien-Ban": t.phienBan,
    };
  } catch {
    return {};
  }
}

export interface MoiTruongMay {
  userAgent: string;
  maxTouchPoints: number;
  /** Cạnh ngắn của màn hình, px. */
  canhNganManHinh: number;
}

const UA_DIEN_THOAI = /Android|iPhone|iPad|iPod|Mobile/i;

function moiTruongHienTai(): MoiTruongMay {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const scr = typeof screen !== "undefined" ? screen : undefined;
  return {
    userAgent: nav?.userAgent ?? "",
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    canhNganManHinh: scr ? Math.min(scr.width, scr.height) : Number.POSITIVE_INFINITY,
  };
}

/**
 * Luật K: đây là điện thoại hoặc máy tính bảng khi User-Agent khớp mẫu di động, hoặc iPad bật "Trang cho máy
 * tính" (UA là Macintosh nhưng cảm ứng nhiều điểm), hoặc có cảm ứng mà cạnh ngắn màn hình dưới 600 px.
 * Laptop màn cảm ứng (cạnh ngắn từ 600 px) vẫn là máy tính.
 */
export function laDienThoai(env: MoiTruongMay = moiTruongHienTai()): boolean {
  if (UA_DIEN_THOAI.test(env.userAgent)) return true;
  if (env.maxTouchPoints > 1 && /Macintosh/i.test(env.userAgent)) return true;
  return env.maxTouchPoints > 0 && env.canhNganManHinh < 600;
}
