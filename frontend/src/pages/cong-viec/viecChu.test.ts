import { describe, expect, it } from "vitest";

import type { TheViec } from "../../api/phanViec";
import { chuNut, chuHang, chuThieuQuyen } from "./viecChu";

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

describe("chuNut · lập lệnh", () => {
  it("lệnh đã tự sinh sẵn nên nút là mở lệnh để làm tiếp tới khi phát", () => {
    expect(chuNut({ step: "lap_lenh_sx", summary: { drafts: [] }, source: {} } as unknown as TheViec)).toBe("Mở lệnh");
  });
});

describe("chuHang · khâu đếm theo dòng", () => {
  const the = (uom: string, done: number) =>
    ({ summary: { goods: ["Hộp bánh"], goodsCount: 2, left: 2, done, uom } }) as unknown as TheViec;

  it("tên đã nói còn mấy món nên không nhắc số dòng nữa", () => {
    expect(chuHang(the("dòng", 0))).toEqual({ ten: "Hộp bánh và 1 món nữa", sl: "", da: "", con: "" });
    expect(chuHang(the("dòng", 1))).toMatchObject({ da: "", con: "" });
  });

  it("số lượng thật thì giữ", () => {
    expect(chuHang(the("cái", 0)).sl).toBe("2 cái");
  });
});

describe("chuThieuQuyen", () => {
  it("nói đúng ô còn thiếu", () => {
    expect(chuThieuQuyen(["Sửa"])).toBe("Bạn chưa làm được vì thiếu quyền Sửa");
    expect(chuThieuQuyen(["Thêm", "Giao lệnh"])).toBe("Bạn chưa làm được vì thiếu quyền Thêm và Giao lệnh");
    expect(chuThieuQuyen(undefined)).toBe("Bạn chưa có quyền lập chứng từ này");
  });
});
