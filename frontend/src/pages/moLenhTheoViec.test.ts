import { describe, expect, it } from "vitest";

import { moLenhTheoViec } from "./moLenhTheoViec";

const lenh = (id: number, trang_thai: string) => ({ id, trang_thai });

describe("moLenhTheoViec", () => {
  it("đơn còn đúng một lệnh chưa phát thì mở thẳng lệnh đó", () => {
    expect(moLenhTheoViec([lenh(1, "da_phat_hanh"), lenh(2, "nhap")])).toEqual({ kieu: "lenh", id: 2 });
  });

  it("nhiều lệnh chưa phát thì lọc danh sách theo đơn", () => {
    expect(moLenhTheoViec([lenh(1, "nhap"), lenh(2, "san_sang")])).toEqual({ kieu: "danh-sach" });
  });

  it("không còn lệnh nào chờ phát thì phần còn lại là dòng chưa có lệnh", () => {
    expect(moLenhTheoViec([lenh(1, "da_dong")])).toEqual({ kieu: "chua-co-lenh" });
    expect(moLenhTheoViec([])).toEqual({ kieu: "chua-co-lenh" });
  });
});
