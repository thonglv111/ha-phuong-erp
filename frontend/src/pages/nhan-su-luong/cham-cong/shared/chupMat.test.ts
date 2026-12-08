import { afterEach, describe, expect, it, vi } from "vitest";
import { chupKhungHinh, moCamera, tatCamera } from "./chupMat";

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
});

function giaCanvas(url = "data:image/jpeg;base64,/9j/abc") {
  const drawImage = vi.fn();
  const scale = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    { drawImage, scale, translate: vi.fn() } as unknown as CanvasRenderingContext2D,
  );
  const kich: Array<[number, number]> = [];
  const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    kich.push([this.width, this.height]);
    return url;
  });
  return { drawImage, scale, toDataURL, kich };
}

const video = (w: number, h: number) => ({ videoWidth: w, videoHeight: h }) as HTMLVideoElement;

describe("chupKhungHinh", () => {
  it("cắt vuông giữa hình ngang, ra 320×320 JPEG 0,8, bỏ tiền tố data:", () => {
    const g = giaCanvas();
    const v = video(640, 480);
    expect(chupKhungHinh(v)).toBe("/9j/abc");
    expect(g.drawImage).toHaveBeenCalledWith(v, 80, 0, 480, 480, 0, 0, 320, 320);
    expect(g.toDataURL).toHaveBeenCalledWith("image/jpeg", 0.8);
    expect(g.kich).toEqual([[320, 320]]);
    expect(g.scale).not.toHaveBeenCalled(); // ảnh gửi đi không lật
  });

  it("hình dọc (điện thoại) cắt giữa theo chiều cao", () => {
    const g = giaCanvas();
    const v = video(480, 640);
    chupKhungHinh(v);
    expect(g.drawImage).toHaveBeenCalledWith(v, 0, 80, 480, 480, 0, 0, 320, 320);
  });

  it("chưa có khung hình thì trả chuỗi rỗng", () => {
    giaCanvas();
    expect(chupKhungHinh(video(0, 0))).toBe("");
  });

  it("trình duyệt không xuất được JPEG thì trả chuỗi rỗng", () => {
    giaCanvas("data:,");
    expect(chupKhungHinh(video(640, 480))).toBe("");
  });
});

describe("moCamera", () => {
  it("xin camera trước, không xin micro", async () => {
    const luong = {} as MediaStream;
    const getUserMedia = vi.fn(async () => luong);
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
    await expect(moCamera()).resolves.toBe(luong);
    expect(getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({ audio: false, video: expect.objectContaining({ facingMode: "user" }) }),
    );
  });

  it("không có navigator.mediaDevices thì từ chối ngay, không ném đồng bộ", async () => {
    Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
    const hua = moCamera();
    await expect(hua).rejects.toThrow();
  });

  it("getUserMedia ném đồng bộ thì cũng thành lời hứa bị từ chối", async () => {
    const getUserMedia = vi.fn(() => {
      throw new TypeError("cũ");
    });
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
    await expect(moCamera()).rejects.toThrow("cũ");
  });
});

describe("tatCamera", () => {
  it("dừng mọi track; không có luồng thì bỏ qua", () => {
    const stop = vi.fn();
    tatCamera({ getTracks: () => [{ stop }, { stop }] } as unknown as MediaStream);
    expect(stop).toHaveBeenCalledTimes(2);
    expect(() => tatCamera(null)).not.toThrow();
  });
});
