// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../api/client";
import { useThayDoiMoi } from "./useThayDoiMoi";

afterEach(cleanup);

const CU = "2027-01-01T08:00:00Z";
const MOI = "2027-01-01T08:05:00Z";

const dung = (docMoc: () => Promise<string>, onMat?: () => void) =>
  renderHook(({ t, moc }) => useThayDoiMoi(t, moc, docMoc, { onMat }), { initialProps: { t: 0, moc: CU } });

describe("báo có thay đổi mới ở trang lệnh và trang bài", () => {
  it("tín hiệu về mà bản trên máy chủ không đổi (việc của mình, đơn mua người khác) thì không báo", async () => {
    const doc = vi.fn(() => Promise.resolve(CU));
    const h = dung(doc);
    h.rerender({ t: 1, moc: CU });
    await waitFor(() => expect(doc).toHaveBeenCalledTimes(1));
    expect(h.result.current).toBe(false);
  });

  it("người khác sửa thì báo, màn nhận bản mới thì tắt", async () => {
    const h = dung(() => Promise.resolve(MOI));
    expect(h.result.current).toBe(false);
    h.rerender({ t: 1, moc: CU });
    await waitFor(() => expect(h.result.current).toBe(true));
    h.rerender({ t: 1, moc: MOI });
    expect(h.result.current).toBe(false);
  });

  it("bản ghi không còn thì gọi onMat", async () => {
    const mat = vi.fn();
    const h = dung(() => Promise.reject(new ApiError("không còn", 404)), mat);
    h.rerender({ t: 1, moc: CU });
    await waitFor(() => expect(mat).toHaveBeenCalledTimes(1));
  });
});
