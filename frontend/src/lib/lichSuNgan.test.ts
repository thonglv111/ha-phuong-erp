import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { useBackDong } from "./lichSuNgan";

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});
const nhip = () => new Promise((r) => setTimeout(r, 5));

it("đóng ngăn tại chỗ thì gỡ mục lịch sử tạm", async () => {
  window.history.replaceState(null, "", "/?man=cong-viec");
  const lui = vi.spyOn(window.history, "back").mockImplementation(() => {});
  renderHook(() => useBackDong(true, () => {})).unmount();
  await nhip();
  expect(lui).toHaveBeenCalledTimes(1);
});

it("rời màn từ trong ngăn thì không lùi, kẻo địa chỉ quay về màn cũ", async () => {
  window.history.replaceState(null, "", "/?man=cong-viec");
  const lui = vi.spyOn(window.history, "back").mockImplementation(() => {});
  const { unmount } = renderHook(() => useBackDong(true, () => {}));
  window.history.replaceState(window.history.state, "", "/?man=don-hang-ban");
  unmount();
  await nhip();
  expect(lui).not.toHaveBeenCalled();
  expect((window.history.state as { ngan?: boolean }).ngan).toBeFalsy();
  expect(window.location.search).toBe("?man=don-hang-ban");
});
