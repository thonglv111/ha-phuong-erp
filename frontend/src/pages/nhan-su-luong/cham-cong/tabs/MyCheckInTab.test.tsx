import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const gia = vi.hoisted(() => ({
  preview: vi.fn(),
  check: vi.fn(),
  viTriApp: vi.fn(),
  myStatus: vi.fn(),
  moCamera: vi.fn(),
  chup: vi.fn(),
  tatCamera: vi.fn(),
  batAnh: false,
}));

vi.mock("../../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../../api/client")>()),
  api: {
    attendance: {
      myStatus: gia.myStatus,
      myLogs: vi.fn(async () => ({ items: [] })),
      preview: gia.preview,
      check: gia.check,
    },
  },
}));
vi.mock("../../../../lib/appVo", () => ({
  trongApp: () => true,
  appDangBat: () => true,
  viTriApp: gia.viTriApp,
}));
vi.mock("../../../../lib/vanTayMay", () => ({ vanTayMay: vi.fn(async () => null) }));
// `tat(x)` = phân hệ x đang TẮT. Chỉ cờ `khuon_mat` đổi theo từng bài.
vi.mock("../../../../auth/permissions", () => ({
  useTat: () => (ten: string) => (ten === "khuon_mat" ? !gia.batAnh : true),
}));
vi.mock("../shared/chupMat", () => ({
  CHO_CAMERA_MS: 10_000,
  moCamera: gia.moCamera,
  chupKhungHinh: gia.chup,
  tatCamera: gia.tatCamera,
}));

import { ApiError } from "../../../../api/client";
import { MyCheckIn } from "./MyCheckInTab";

const trangThai = (next_action: "in" | "out") => ({
  has_employee: true,
  employee_name: "Nguyễn Thử",
  next_action,
  can_check: true,
  check_block_reason: null,
  last_check: null,
  locations_configured: true,
  shift: null,
  today: null,
});

// Bộ dò vị trí sống ngoài component nên mẫu nhớ còn qua bài sau: mỗi bài đẩy đồng hồ đi thật xa.
let gio = Date.now();
let lechGio = 0;

beforeEach(() => {
  gio += 3_600_000;
  lechGio = 0;
  vi.spyOn(Date, "now").mockImplementation(() => gio + lechGio);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => undefined);
  gia.batAnh = false;
  gia.myStatus.mockImplementation(async () => trangThai("in"));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("chấm công trong app: một lượt dò", () => {
  it("bấm lúc đang dò thì chờ rồi tự chấm; vị trí giả vẫn gửi cờ và bị từ chối", async () => {
    let traViTri: (v: unknown) => void = () => undefined;
    gia.viTriApp.mockImplementation(() => new Promise((xong) => (traViTri = xong)));
    gia.check.mockRejectedValue(new ApiError("Điện thoại đang dùng vị trí giả.", 400));

    render(<MyCheckIn token="t" canDatDiem={false} coQuyenGhi />);
    await waitFor(() => expect(gia.viTriApp).toHaveBeenCalledTimes(1));
    const nut = screen.getByRole("button", { name: /CHẤM VÀO/ });
    expect(nut).toBeEnabled();
    fireEvent.click(nut);
    expect(await screen.findByText("Đang chấm…")).toBeInTheDocument();
    expect(gia.check).not.toHaveBeenCalled();

    traViTri({ latitude: 10.7769, longitude: 106.7009, accuracy: 30, gpsGia: true });

    await waitFor(() => expect(gia.check).toHaveBeenCalledTimes(1));
    expect(gia.check.mock.calls[0][6]).toEqual({ gpsGia: true });
    expect(await screen.findByText(/vị trí giả/)).toBeInTheDocument();
    expect(gia.viTriApp).toHaveBeenCalledTimes(1);
    expect(gia.preview).not.toHaveBeenCalled();
  });
});

const viTri = (latitude = 10.7769) => ({ latitude, longitude: 106.7009, accuracy: 30, gpsGia: false });
const THANH_CONG = { success: true, within_range: true, message: "Đã chấm vào lúc 07:58", log: null };

/** Dựng màn, đợi lượt dò đầu xong. */
async function moMan() {
  gia.viTriApp.mockImplementation(async () => viTri());
  gia.preview.mockResolvedValue({ within_range: true, radius_m: 150, distance_m: 10, meters_out: 0 });
  render(<MyCheckIn token="t" canDatDiem={false} coQuyenGhi />);
  await screen.findByText("Trong vùng");
}

const bam = (ten: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: ten }));
const manChup = () => screen.queryByRole("dialog");

function raHinh() {
  const v = document.querySelector("video")!;
  Object.defineProperty(v, "videoWidth", { value: 640, configurable: true });
  fireEvent.loadedData(v);
}

async function chupAnh() {
  await waitFor(() => expect(gia.moCamera).toHaveBeenCalled());
  raHinh();
  bam("Chụp");
}

describe("cờ khuon_mat tắt: y như cũ", () => {
  it("CHẤM VÀO gọi API ngay, không mở camera", async () => {
    gia.check.mockResolvedValue(THANH_CONG);
    await moMan();
    bam(/CHẤM VÀO/);
    await waitFor(() => expect(gia.check).toHaveBeenCalledTimes(1));
    expect(gia.check.mock.calls[0][6]).toStrictEqual({ gpsGia: false });
    expect(gia.moCamera).not.toHaveBeenCalled();
  });

  it("CHẤM RA vẫn hỏi Xác nhận kết thúc ca", async () => {
    gia.myStatus.mockImplementation(async () => trangThai("out"));
    await moMan();
    bam(/CHẤM RA/);
    expect(screen.getByText("Xác nhận kết thúc ca")).toBeInTheDocument();
    expect(gia.check).not.toHaveBeenCalled();
    expect(gia.moCamera).not.toHaveBeenCalled();
  });
});

describe("cờ khuon_mat bật: chấm công kèm ảnh", () => {
  beforeEach(() => {
    gia.batAnh = true;
    gia.moCamera.mockImplementation(async () => ({ getTracks: () => [] }));
    let lan = 0;
    gia.chup.mockImplementation(() => `ANH${++lan}`);
  });

  it("bấm CHẤM VÀO chỉ mở camera, chưa gọi API", async () => {
    await moMan();
    bam(/CHẤM VÀO/);
    expect(gia.moCamera).toHaveBeenCalledTimes(1); // gọi ngay trong lần bấm
    expect(manChup()).toBeInTheDocument();
    expect(gia.check).not.toHaveBeenCalled();
  });

  it("Chụp, Chụp lại, Chụp, Chấm công: một lượt kèm ảnh cuối, đóng màn và báo kết quả", async () => {
    gia.check.mockResolvedValue(THANH_CONG);
    await moMan();
    bam(/CHẤM VÀO/);
    await chupAnh();
    bam("Chụp lại");
    bam("Chụp");
    bam("Chấm công");
    expect(await screen.findByText("Đã chấm vào lúc 07:58")).toBeInTheDocument();
    expect(gia.check).toHaveBeenCalledTimes(1);
    expect(gia.check.mock.calls[0][5]).toBe("in");
    expect(gia.check.mock.calls[0][6]).toStrictEqual({ gpsGia: false, anh: "ANH2" });
    expect(manChup()).toBeNull();
    expect(gia.viTriApp).toHaveBeenCalledTimes(1); // mẫu còn mới thì dùng lại
  });

  it("CHẤM RA bỏ hộp xác nhận, mở thẳng camera, gửi chiều ra", async () => {
    gia.myStatus.mockImplementation(async () => trangThai("out"));
    gia.check.mockResolvedValue(THANH_CONG);
    await moMan();
    bam(/CHẤM RA/);
    expect(screen.queryByText("Xác nhận kết thúc ca")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Chấm ra" })).toBeInTheDocument();
    await chupAnh();
    bam("Chấm công");
    await waitFor(() => expect(gia.check).toHaveBeenCalledTimes(1));
    expect(gia.check.mock.calls[0][5]).toBe("out");
  });

  it("Đóng giữa chừng: không gọi API, camera tắt", async () => {
    await moMan();
    bam(/CHẤM VÀO/);
    await chupAnh();
    bam("Đóng");
    expect(manChup()).toBeNull();
    expect(gia.check).not.toHaveBeenCalled();
    await waitFor(() => expect(gia.tatCamera).toHaveBeenCalled());
  });

  it("camera bị từ chối: Chấm công không ảnh gửi lượt không có trường anh", async () => {
    gia.moCamera.mockImplementation(() => {
      const hua = Promise.reject(new Error("NotAllowedError"));
      hua.catch(() => undefined);
      return hua;
    });
    gia.check.mockResolvedValue(THANH_CONG);
    await moMan();
    bam(/CHẤM VÀO/);
    fireEvent.click(await screen.findByRole("button", { name: "Chấm công không ảnh" }));
    await waitFor(() => expect(gia.check).toHaveBeenCalledTimes(1));
    expect(gia.check.mock.calls[0][6]).toStrictEqual({ gpsGia: false });
    await waitFor(() => expect(manChup()).toBeNull());
  });

  it("lỗi mạng giữ ảnh; bấm lại gửi đúng chiều lúc mở camera", async () => {
    gia.check
      .mockRejectedValueOnce(new ApiError("Mất kết nối máy chủ.", 0))
      .mockResolvedValue(THANH_CONG);
    await moMan();
    // Lượt đầu thật ra đã ghi: trạng thái nạp lại đã sang "ra".
    gia.myStatus.mockImplementation(async () => trangThai("out"));
    gia.myStatus.mockImplementationOnce(async () => trangThai("out"));
    bam(/CHẤM VÀO/);
    await chupAnh();
    bam("Chấm công");
    expect(await screen.findByRole("alert")).toHaveTextContent("Mất kết nối");
    expect(screen.getByRole("img", { name: "Ảnh vừa chụp" })).toBeInTheDocument();
    await screen.findByRole("button", { name: /CHẤM RA/ });
    bam("Chấm công");
    await waitFor(() => expect(gia.check).toHaveBeenCalledTimes(2));
    expect(gia.check.mock.calls[1][5]).toBe("in");
    expect(gia.check.mock.calls[1][6]).toStrictEqual({ gpsGia: false, anh: "ANH1" });
    await waitFor(() => expect(manChup()).toBeNull());
  });

  it("máy chủ từ chối (sai giờ…): đóng camera, báo như màn hiện nay", async () => {
    gia.check.mockRejectedValue(new ApiError("Chưa đến giờ chấm công.", 400));
    await moMan();
    bam(/CHẤM VÀO/);
    await chupAnh();
    bam("Chấm công");
    expect(await screen.findByText("Chưa đến giờ chấm công.")).toBeInTheDocument();
    expect(manChup()).toBeNull();
  });

  it("ngoài vùng và máy chờ duyệt: đóng camera", async () => {
    gia.check.mockResolvedValue({ success: false, within_range: false, message: "Ngoài phạm vi.", log: null });
    await moMan();
    bam(/CHẤM VÀO/);
    await chupAnh();
    bam("Chấm công");
    expect(await screen.findByText("Ngoài phạm vi.")).toBeInTheDocument();
    expect(manChup()).toBeNull();

    gia.check.mockResolvedValue({ success: false, may_cho_duyet: true, message: "Máy đang chờ duyệt.", log: null });
    await waitFor(() => expect(screen.getByRole("button", { name: /CHẤM VÀO/ })).toBeEnabled());
    bam(/CHẤM VÀO/);
    await chupAnh();
    bam("Chấm công");
    await waitFor(() => expect(gia.check).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(manChup()).toBeNull());
  });

  it("đứng ở màn camera quá 30 giây thì dò lại, không gửi vị trí cũ", async () => {
    gia.check.mockResolvedValue(THANH_CONG);
    await moMan();
    bam(/CHẤM VÀO/);
    await chupAnh();
    gia.viTriApp.mockImplementation(async () => viTri(10.5));
    lechGio = 31_000;
    bam("Chấm công");
    await waitFor(() => expect(gia.check).toHaveBeenCalledTimes(1));
    expect(gia.check.mock.calls[0][1]).toBe(10.5);
  });

  it("đã biết ngoài vùng thì khoá nút, không mở camera", async () => {
    gia.viTriApp.mockImplementation(async () => viTri());
    gia.preview.mockResolvedValue({ within_range: false, radius_m: 150, distance_m: 900, meters_out: 750 });
    render(<MyCheckIn token="t" canDatDiem={false} coQuyenGhi />);
    await screen.findByText("Ngoài vùng");
    bam(/CHẤM VÀO/);
    expect(gia.moCamera).not.toHaveBeenCalled();
    expect(manChup()).toBeNull();
  });
});
