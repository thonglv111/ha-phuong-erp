import { describe, expect, it } from "vitest";

import type { TheViec } from "../../api/phanViec";
import { chuNut } from "./viecChu";

const the = (direction?: "nhap" | "xuat") => ({
  step: "lap_phieu_kho", summary: { drafts: [] }, source: { type: "yeu_cau_kho", id: 1, number: "YC-1", direction },
}) as unknown as TheViec;

describe("chuNut · phiếu kho", () => {
  it("yêu cầu nhập ghi Nhập kho, yêu cầu xuất ghi Xuất kho", () => {
    expect(chuNut(the("nhap"))).toBe("Nhập kho");
    expect(chuNut(the("xuat"))).toBe("Xuất kho");
  });

  it("chưa biết chiều thì không đoán", () => {
    expect(chuNut(the())).toBe("Lập phiếu kho");
  });
});
