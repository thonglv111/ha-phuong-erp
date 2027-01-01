import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiError, api } from "../../api/client";
import { useHanhDongXuong } from "./useHanhDongXuong";

vi.mock("../../auth/useAuth", () => ({ useAuth: () => ({ token: "t" }) }));

describe("useHanhDongXuong", () => {
  it("giữ câu từ chối của máy chủ cho dải đỏ của form trả vật tư, lần sau gửi được thì hết", async () => {
    const cau = "«Couché 300» chỉ còn trả được 30 tờ, theo số kho đã xuất cho lệnh này.";
    const goi = vi.spyOn(api.sanXuat, "nhapLaiVatTu").mockRejectedValueOnce(new ApiError(cau, 400));
    const { result } = renderHook(() => useHanhDongXuong(() => {}));
    const than = { can_luc: "2027-01-01T08:00:00", ghi_chu: null, lines: [] };

    let ok = true;
    await act(async () => { ok = await result.current.exec.nhapLaiVatTu(1, than); });
    expect(ok).toBe(false);
    expect(result.current.exec.loiVuaRoi?.()).toBe(cau);

    goi.mockResolvedValueOnce({} as never);
    await act(async () => { ok = await result.current.exec.nhapLaiVatTu(1, than); });
    expect(ok).toBe(true);
    expect(result.current.exec.loiVuaRoi?.()).toBeNull();
  });
});
