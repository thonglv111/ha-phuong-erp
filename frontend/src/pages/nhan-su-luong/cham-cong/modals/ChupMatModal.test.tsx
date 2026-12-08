import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const gia = vi.hoisted(() => ({ chup: vi.fn() }));
vi.mock("../shared/chupMat", async (goc) => ({
  ...(await goc<typeof import("../shared/chupMat")>()),
  chupKhungHinh: gia.chup,
}));

import { ChupMatModal } from "./ChupMatModal";

const LOI_CAMERA = "Không mở được camera. Bạn vẫn chấm công được, lượt này sẽ ghi là không có ảnh.";

function taoLuong() {
  const stop = vi.fn();
  return { stop, luong: { getTracks: () => [{ stop }] } as unknown as MediaStream };
}

/** Chờ các lời hứa đang treo chạy xong. */
const xaHet = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const troi = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

function raHinh() {
  const v = document.querySelector("video")!;
  Object.defineProperty(v, "videoWidth", { value: 640, configurable: true });
  Object.defineProperty(v, "videoHeight", { value: 480, configurable: true });
  fireEvent.loadedData(v);
}

function anPhai(an: boolean) {
  Object.defineProperty(document, "visibilityState", { value: an ? "hidden" : "visible", configurable: true });
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}

const nut = (ten: string) => screen.getByRole("button", { name: ten });
const coNut = (ten: string) => screen.queryByRole("button", { name: ten });

async function moMan(opts: { camera?: Promise<MediaStream>; onChamCong?: (anh: string | null) => Promise<void> } = {}) {
  const { stop, luong } = taoLuong();
  const onChamCong = vi.fn(opts.onChamCong ?? (async () => undefined));
  const onDong = vi.fn();
  const man = render(
    <ChupMatModal
      tieuDe="Chấm vào"
      camera={opts.camera ?? Promise.resolve(luong)}
      onChamCong={onChamCong}
      onDong={onDong}
    />,
  );
  await xaHet();
  return { stop, luong, onChamCong, onDong, man };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => undefined);
  let lan = 0;
  gia.chup.mockImplementation(() => `ANH${++lan}`);
});

afterEach(() => {
  anPhai(false);
  vi.useRealTimers();
  vi.restoreAllMocks();
  gia.chup.mockReset();
  Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
});

describe("ChupMatModal", () => {
  it("video đủ thuộc tính cho iPhone; hai nút Chụp và Đóng; Chụp khoá tới khi có hình", async () => {
    await moMan();
    const v = document.querySelector("video")!;
    expect(v.hasAttribute("playsinline")).toBe(true);
    expect(v.hasAttribute("autoplay")).toBe(true);
    expect(v.muted).toBe(true);
    expect(nut("Chụp")).toBeDisabled();
    expect(nut("Đóng")).toBeEnabled();
    raHinh();
    expect(nut("Chụp")).toBeEnabled();
  });

  it("không có gì tự chụp, tự gửi", async () => {
    const { onChamCong } = await moMan();
    raHinh();
    await troi(60_000);
    expect(gia.chup).not.toHaveBeenCalled();
    expect(onChamCong).not.toHaveBeenCalled();
    expect(nut("Chụp")).toBeInTheDocument();
  });

  it("Chụp, Chụp lại, Chụp, Chấm công: gửi đúng một lần ảnh cuối, bấm đúp không gửi thêm", async () => {
    let xong: () => void = () => undefined;
    const { onChamCong } = await moMan({ onChamCong: () => new Promise<void>((r) => (xong = r)) });
    raHinh();
    fireEvent.click(nut("Chụp"));
    expect(screen.getByRole("img")).toHaveAttribute("src", "data:image/jpeg;base64,ANH1");
    fireEvent.click(nut("Chụp lại"));
    expect(screen.queryByRole("img")).toBeNull();
    fireEvent.click(nut("Chụp"));
    const cham = nut("Chấm công");
    fireEvent.click(cham);
    fireEvent.click(cham);
    expect(onChamCong).toHaveBeenCalledTimes(1);
    expect(onChamCong).toHaveBeenCalledWith("ANH2");
    // Đang gửi: khoá mọi nút.
    for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
    await act(async () => xong());
  });

  it("gửi lỗi mạng: giữ ảnh, báo lỗi, bấm Chấm công lại được", async () => {
    let lan = 0;
    const { onChamCong } = await moMan({
      onChamCong: async () => {
        if (++lan === 1) throw new Error("Mất kết nối. Kiểm tra mạng rồi thử lại.");
      },
    });
    raHinh();
    fireEvent.click(nut("Chụp"));
    fireEvent.click(nut("Chấm công"));
    await xaHet();
    expect(screen.getByRole("alert")).toHaveTextContent("Mất kết nối");
    expect(screen.getByRole("img")).toHaveAttribute("src", "data:image/jpeg;base64,ANH1");
    fireEvent.click(nut("Chấm công"));
    await xaHet();
    expect(onChamCong).toHaveBeenCalledTimes(2);
    expect(onChamCong.mock.calls[1]).toEqual(["ANH1"]);
  });

  it("Đóng giữa chừng: không gửi; gỡ màn thì tắt camera", async () => {
    const { onChamCong, onDong, stop, man } = await moMan();
    raHinh();
    fireEvent.click(nut("Chụp"));
    fireEvent.click(nut("Đóng"));
    expect(onDong).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalled();
    man.unmount();
    expect(onChamCong).not.toHaveBeenCalled();
  });

  it("rời màn (gỡ component) thì tắt camera, kể cả khi camera tới muộn", async () => {
    const { stop, luong } = taoLuong();
    let tra: (s: MediaStream) => void = () => undefined;
    const { man } = await moMan({ camera: new Promise<MediaStream>((r) => (tra = r)) });
    man.unmount();
    await xaHet();
    await act(async () => tra(luong));
    expect(stop).toHaveBeenCalled();
  });

  it("StrictMode gắn hai lần không tắt nhầm camera đang dùng", async () => {
    const { stop, luong } = taoLuong();
    render(
      <StrictMode>
        <ChupMatModal tieuDe="Chấm ra" camera={Promise.resolve(luong)} onChamCong={async () => undefined} onDong={() => undefined} />
      </StrictMode>,
    );
    await xaHet();
    raHinh();
    expect(stop).not.toHaveBeenCalled();
    expect(nut("Chụp")).toBeEnabled();
  });

  it("camera bị từ chối: báo một câu, Chấm công không ảnh gửi ảnh rỗng", async () => {
    const camera = Promise.reject(new DOMException("no", "NotAllowedError"));
    camera.catch(() => undefined);
    const { onChamCong } = await moMan({ camera });
    expect(screen.getByText(LOI_CAMERA)).toBeInTheDocument();
    expect(coNut("Chụp")).toBeNull();
    expect(nut("Đóng")).toBeEnabled();
    fireEvent.click(nut("Chấm công không ảnh"));
    await xaHet();
    expect(onChamCong).toHaveBeenCalledTimes(1);
    expect(onChamCong).toHaveBeenCalledWith(null);
  });

  it("camera không trả lời trong 10 giây: coi như không mở được; tới muộn thì tắt", async () => {
    const { stop, luong } = taoLuong();
    let tra: (s: MediaStream) => void = () => undefined;
    await moMan({ camera: new Promise<MediaStream>((r) => (tra = r)) });
    await troi(9_000);
    expect(screen.queryByText(LOI_CAMERA)).toBeNull();
    await troi(1_000);
    expect(screen.getByText(LOI_CAMERA)).toBeInTheDocument();
    await act(async () => tra(luong));
    expect(stop).toHaveBeenCalled();
    expect(nut("Chấm công không ảnh")).toBeEnabled();
  });

  it("mở được luồng nhưng không ra hình trong 10 giây: cũng coi là không mở được", async () => {
    const { stop } = await moMan();
    await troi(10_000);
    expect(screen.getByText(LOI_CAMERA)).toBeInTheDocument();
    expect(stop).toHaveBeenCalled();
  });

  it("ẩn trang khi đang xem camera: tắt camera và đóng màn", async () => {
    const { stop, onDong } = await moMan();
    raHinh();
    anPhai(true);
    expect(stop).toHaveBeenCalled();
    expect(onDong).toHaveBeenCalledTimes(1);
  });

  it("ẩn trang lúc camera còn đang mở (hộp xin quyền): không đóng màn", async () => {
    const { onDong } = await moMan({ camera: new Promise<MediaStream>(() => undefined) });
    anPhai(true);
    expect(onDong).not.toHaveBeenCalled();
  });

  it("ẩn trang khi đã chụp: tắt camera, giữ ảnh; Chụp lại mở camera mới", async () => {
    const { stop, onDong } = await moMan();
    raHinh();
    fireEvent.click(nut("Chụp"));
    anPhai(true);
    expect(stop).toHaveBeenCalled();
    expect(onDong).not.toHaveBeenCalled();
    anPhai(false);
    expect(screen.getByRole("img")).toBeInTheDocument();

    const moi = taoLuong();
    const getUserMedia = vi.fn(async () => moi.luong);
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
    fireEvent.click(nut("Chụp lại"));
    expect(getUserMedia).toHaveBeenCalledTimes(1); // gọi ngay trong lần bấm
    await xaHet();
    raHinh();
    expect(nut("Chụp")).toBeEnabled();
    expect(moi.stop).not.toHaveBeenCalled();
  });
});
