// Chi tiết công đoạn phải theo kịp trạng thái bước ở lệnh: màn ghi "Đang làm" thì phải có ô ghi.
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCtBuoc } from "./BuocDangChon";

const { chiTiet } = vi.hoisted(() => ({ chiTiet: vi.fn() }));
vi.mock("../../auth/useAuth", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("../../api/client", async (goc) => {
  const m = await goc<typeof import("../../api/client")>();
  return { ...m, api: { ...m.api, sanXuat: { ...m.api.sanXuat, chiTiet } } };
});

const ct = (trang_thai: string) => ({ trang_thai, cong_viec: { id: 9 } });

beforeEach(() => { chiTiet.mockReset(); });

describe("useCtBuoc", () => {
  it("trạng thái bước ở lệnh đổi thì đọc lại chi tiết", async () => {
    chiTiet.mockResolvedValueOnce(ct("released")).mockResolvedValueOnce(ct("running"));
    const h = renderHook(({ dau }) => useCtBuoc(9, 0, dau), { initialProps: { dau: "released:1:0" } });
    await waitFor(() => expect(h.result.current.ct?.trang_thai).toBe("released"));
    h.rerender({ dau: "running:2:0" });
    await waitFor(() => expect(h.result.current.ct?.trang_thai).toBe("running"));
  });

  it("câu trả lời cũ về sau không đè lên câu mới", async () => {
    const tra: ((v: unknown) => void)[] = [];
    chiTiet.mockImplementation(() => new Promise((r) => tra.push(r)));
    const h = renderHook(({ t }) => useCtBuoc(9, t), { initialProps: { t: 0 } });
    h.rerender({ t: 1 });
    await act(async () => tra[1](ct("running")));
    await act(async () => tra[0](ct("released")));
    expect(h.result.current.ct?.trang_thai).toBe("running");
  });
});
