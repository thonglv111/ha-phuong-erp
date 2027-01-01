// Ô "Xuất từ kho" của phiếu xuất: gợi ý chỉ được đặt khi người lập chưa chạm vào.
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useKhoGoiY } from "./useKhoGoiY";

const HAI_KHO = [{ id: 4 }, { id: 2 }];

function dung(khoList: { id: number }[], bat = true) {
  let ve!: (khoId: number | null) => void;
  let hong!: () => void;
  const hoi = vi.fn(() => new Promise<{ kho_id: number | null }>((ok, loi) => {
    ve = (kho_id) => ok({ kho_id });
    hong = () => loi(new Error("mất mạng"));
  }));
  const datKho = vi.fn();
  const h = renderHook((p: { khoList: { id: number }[] }) => useKhoGoiY({ bat, hoi, khoList: p.khoList, datKho }),
    { initialProps: { khoList } });
  return { ...h, hoi, datKho, ve: (id: number | null) => act(async () => ve(id)), hong: () => act(async () => hong()) };
}

describe("useKhoGoiY", () => {
  it("đặt kho máy chủ gợi ý, hỏi đúng một lần", async () => {
    const t = dung(HAI_KHO);
    await t.ve(2);
    await waitFor(() => expect(t.datKho).toHaveBeenCalledWith(2));
    t.rerender({ khoList: [...HAI_KHO] });
    expect(t.hoi).toHaveBeenCalledTimes(1);
    expect(t.datKho).toHaveBeenCalledTimes(1);
  });

  it("người dùng đã chọn kho thì gợi ý về muộn không đè lên", async () => {
    const t = dung(HAI_KHO);
    act(() => t.result.current());
    await t.ve(2);
    expect(t.datKho).not.toHaveBeenCalled();
  });

  it("danh sách kho về sau gợi ý vẫn đặt đúng kho", async () => {
    const t = dung([]);
    await t.ve(2);
    expect(t.datKho).not.toHaveBeenCalled();
    t.rerender({ khoList: HAI_KHO });
    expect(t.datKho).toHaveBeenCalledWith(2);
  });

  it("không có gợi ý, gợi ý ngoài danh sách, lỗi mạng hoặc đang tắt thì để yên", async () => {
    const a = dung(HAI_KHO);
    await a.ve(null);
    const b = dung(HAI_KHO);
    await b.ve(9);
    const c = dung(HAI_KHO);
    await c.hong();
    const d = dung(HAI_KHO, false);
    expect(d.hoi).not.toHaveBeenCalled();
    for (const t of [a, b, c, d]) expect(t.datKho).not.toHaveBeenCalled();
  });
});
