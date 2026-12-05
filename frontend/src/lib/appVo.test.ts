import { afterEach, describe, expect, it, vi } from "vitest";
import { headerApp, laDienThoai, thongTinApp, trongApp, viTriApp } from "./appVo";

const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36";
const UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const UA_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
const UA_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";

afterEach(() => vi.unstubAllGlobals());

describe("laDienThoai (luật K)", () => {
  it("UA Android hoặc iPhone là điện thoại", () => {
    expect(laDienThoai({ userAgent: UA_ANDROID, maxTouchPoints: 5, canhNganManHinh: 412 })).toBe(true);
    expect(laDienThoai({ userAgent: UA_IPHONE, maxTouchPoints: 5, canhNganManHinh: 390 })).toBe(true);
  });
  it("điện thoại bật Trang cho máy tính (UA Windows, cảm ứng, màn nhỏ) vẫn là điện thoại", () => {
    expect(laDienThoai({ userAgent: UA_WIN, maxTouchPoints: 5, canhNganManHinh: 412 })).toBe(true);
  });
  it("iPad bật Trang cho máy tính (UA Macintosh, nhiều điểm chạm) là điện thoại", () => {
    expect(laDienThoai({ userAgent: UA_MAC, maxTouchPoints: 5, canhNganManHinh: 820 })).toBe(true);
  });
  it("Mac thật không cảm ứng thì không", () => {
    expect(laDienThoai({ userAgent: UA_MAC, maxTouchPoints: 0, canhNganManHinh: 900 })).toBe(false);
  });
  it("laptop màn cảm ứng cạnh ngắn từ 600 px thì không", () => {
    expect(laDienThoai({ userAgent: UA_WIN, maxTouchPoints: 10, canhNganManHinh: 768 })).toBe(false);
    expect(laDienThoai({ userAgent: UA_WIN, maxTouchPoints: 10, canhNganManHinh: 600 })).toBe(false);
  });
  it("cảm ứng mà cạnh ngắn dưới 600 px thì là điện thoại", () => {
    expect(laDienThoai({ userAgent: UA_WIN, maxTouchPoints: 1, canhNganManHinh: 599 })).toBe(true);
  });
  it("máy tính để bàn không cảm ứng, màn nhỏ cũng không", () => {
    expect(laDienThoai({ userAgent: UA_WIN, maxTouchPoints: 0, canhNganManHinh: 500 })).toBe(false);
  });
  it("đọc đúng navigator và screen hiện tại khi không truyền tham số", () => {
    vi.stubGlobal("navigator", { userAgent: UA_IPHONE, maxTouchPoints: 5 });
    vi.stubGlobal("screen", { width: 390, height: 844 });
    expect(laDienThoai()).toBe(true);
    vi.stubGlobal("navigator", { userAgent: UA_WIN, maxTouchPoints: 0 });
    vi.stubGlobal("screen", { width: 1920, height: 1080 });
    expect(laDienThoai()).toBe(false);
  });
});

describe("appVo ngoài app (không có Capacitor native)", () => {
  it("trongApp là false", () => {
    expect(trongApp()).toBe(false);
  });
  it("headerApp rỗng, không gọi plugin", async () => {
    expect(await headerApp()).toEqual({});
  });
  it("thongTinApp và viTriApp báo lỗi thay vì treo", async () => {
    await expect(thongTinApp()).rejects.toBeDefined();
    await expect(viTriApp()).rejects.toBeDefined();
  });
});
