// Camera cho lượt chấm công có ảnh mặt. Không có gì tự chụp: `chupKhungHinh` chỉ được gọi khi người
// dùng bấm nút Chụp.

/** Cạnh ảnh gửi đi (px) và chất lượng JPEG — khoảng 20 KB một ảnh. */
const CANH = 320;
const CHAT_LUONG = 0.8;
const TIEN_TO = "data:image/jpeg;base64,";

/** Camera không ra hình trong khoảng này thì coi là không mở được. */
export const CHO_CAMERA_MS = 10_000;

/** Phải gọi NGAY trong lần bấm nút (iPhone chỉ cho mở camera từ thao tác của người dùng). Trình duyệt
 *  cũ, trang không bảo mật, app bản cũ không có `mediaDevices` ⇒ lời hứa bị từ chối, không ném. */
export function moCamera(): Promise<MediaStream> {
  let hua: Promise<MediaStream>;
  try {
    const md = navigator.mediaDevices;
    hua = md?.getUserMedia
      ? md.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } } })
      : Promise.reject(new Error("Thiết bị này không mở được camera."));
  } catch (e) {
    hua = Promise.reject(e);
  }
  // Nơi nhận gắn xử lý lỗi sau một nhịp vẽ; gắn sẵn để không thành lỗi "không ai bắt".
  hua.catch(() => undefined);
  return hua;
}

export function tatCamera(luong: MediaStream | null): void {
  luong?.getTracks().forEach((t) => t.stop());
}

/** Khung hình đang chiếu, cắt vuông giữa, thu về 320×320. Trả base64 JPEG không kèm tiền tố `data:`,
 *  không lật gương. Chưa có hình thì trả chuỗi rỗng. */
export function chupKhungHinh(video: HTMLVideoElement): string {
  const rong = video.videoWidth;
  const cao = video.videoHeight;
  const canh = Math.min(rong, cao);
  if (!canh) return "";
  const khung = document.createElement("canvas");
  khung.width = CANH;
  khung.height = CANH;
  const ve = khung.getContext("2d");
  if (!ve) return "";
  ve.drawImage(video, (rong - canh) / 2, (cao - canh) / 2, canh, canh, 0, 0, CANH, CANH);
  const url = khung.toDataURL("image/jpeg", CHAT_LUONG);
  return url.startsWith(TIEN_TO) ? url.slice(TIEN_TO.length) : "";
}
