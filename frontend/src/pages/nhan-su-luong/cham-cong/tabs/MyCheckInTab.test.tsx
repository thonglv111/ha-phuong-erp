import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const gia = vi.hoisted(() => ({
  preview: vi.fn(),
  check: vi.fn(),
  viTriApp: vi.fn(),
}));

vi.mock("../../../../api/client", async (goc) => ({
  ...(await goc<typeof import("../../../../api/client")>()),
  api: {
    attendance: {
      myStatus: vi.fn(async () => ({
        has_employee: true,
        employee_name: "Nguyễn Thử",
        next_action: "in",
        can_check: true,
        check_block_reason: null,
        last_check: null,
        locations_configured: true,
        shift: null,
        today: null,
      })),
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
vi.mock("../../../../auth/permissions", () => ({ useTat: () => () => true }));

import { ApiError } from "../../../../api/client";
import { MyCheckIn } from "./MyCheckInTab";

afterEach(() => vi.clearAllMocks());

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
