import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { hopThuApi } from "../api/hopThu";
import { datDangDuyet } from "./duyetDaTru";
import { nhacHopThu, useDemHopThu } from "./demHopThu";

vi.mock("../api/hopThu", () => ({ hopThuApi: { dem: vi.fn() } }));

const dem = vi.mocked(hopThuApi.dem);
const so = (them: object = {}) => ({
  total: 4, unread: 4, pending: 2, overdue: 0, unreadTasks: ["7"], mine: 1, unclaimed: 3, ...them,
});

describe("số cạnh Công việc", () => {
  beforeEach(() => {
    dem.mockReset();
    dem.mockResolvedValue(so());
    datDangDuyet(new Set());
  });

  it("cộng việc của tôi, việc chưa ai nhận và đơn chờ tôi duyệt; một sự kiện chỉ hỏi một lượt", async () => {
    const { result } = renderHook(() => useDemHopThu("nguoi-1"));
    await waitFor(() => expect(result.current?.congViec).toBe(6));
    expect(result.current?.total).toBe(4);
    expect(dem).toHaveBeenCalledTimes(1);

    dem.mockResolvedValue(so({ mine: 2, unclaimed: 2 }));
    act(() => { nhacHopThu(); nhacHopThu(); });
    await waitFor(() => expect(result.current?.mayChu.mine).toBe(2));
    expect(result.current?.congViec).toBe(6);
    expect(dem).toHaveBeenCalledTimes(2);
  });

  it("đơn đang chờ hoàn tác bị trừ ngay, hoàn tác thì cộng lại", async () => {
    const { result } = renderHook(() => useDemHopThu("nguoi-2"));
    await waitFor(() => expect(result.current?.congViec).toBe(6));
    act(() => datDangDuyet(new Set(["7"])));
    expect([result.current?.congViec, result.current?.total]).toEqual([5, 3]);
    act(() => datDangDuyet(new Set()));
    expect(result.current?.congViec).toBe(6);
  });

  it("đổi người đăng nhập thì không giữ số của người trước", async () => {
    const { result, rerender } = renderHook(({ t }) => useDemHopThu(t), { initialProps: { t: "nguoi-3" } });
    await waitFor(() => expect(result.current?.congViec).toBe(6));
    dem.mockImplementation(() => new Promise(() => {}));
    rerender({ t: "nguoi-4" });
    expect(result.current).toBeNull();
  });
});
