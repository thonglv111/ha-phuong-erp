import { describe, expect, it } from "vitest";
import { lyDoThieu } from "./phieu-tinh-gia-thieu";

const DU = { ten: "Hộp A", giay_id: 1, dai_thanh_pham: 200, rong_thanh_pham: 100, kho_nguyen_dai: 790, kho_nguyen_rong: 1090 };

describe("lyDoThieu: chip thiếu khổ/giấy trên dòng sản phẩm", () => {
  it("đủ giấy, đủ khổ thì không có chip", () => {
    expect(lyDoThieu(DU, true, [])).toBeNull();
    expect(lyDoThieu(DU, undefined, [])).toBeNull();
  });

  it("khổ nguyên trống thì vẫn còn chip và nói rõ", () => {
    expect(lyDoThieu({ ...DU, kho_nguyen_rong: 0 }, false, [])).toBe("Chưa nhập Dài nguyên, Rộng nguyên.");
  });

  it("giấy tính theo tờ: khổ nguyên trống mà tiền giấy đã ra thì không có chip", () => {
    expect(lyDoThieu({ ...DU, kho_nguyen_dai: 0, kho_nguyen_rong: 0 }, true, [])).toBeNull();
  });

  it("chưa có kết quả tính thì khổ nguyên trống vẫn báo", () => {
    expect(lyDoThieu({ ...DU, kho_nguyen_dai: 0 }, undefined, [])).toBe("Chưa nhập Dài nguyên, Rộng nguyên.");
  });

  it("chưa chọn giấy, chưa đủ khổ thành phẩm", () => {
    expect(lyDoThieu({ ...DU, giay_id: null, dai_thanh_pham: 0 }, false, []))
      .toBe("Chưa chọn giấy. Chưa đủ khổ thành phẩm.");
  });

  it("đủ ô mà tiền giấy vẫn 0đ thì nói đúng câu máy tính giá đã ghi cho sản phẩm đó", () => {
    const canhBao = [
      "Thành phần 'Hộp B': giấy chưa khai đơn giá, tiền giấy ra 0đ.",
      "Thành phần 'Hộp A': giấy chưa khai định lượng — phần tiền tính theo định lượng ra 0đ.",
      "Thành phần 'Hộp A': khổ thành phẩm lớn hơn khổ tờ in.",
    ];
    expect(lyDoThieu(DU, false, canhBao)).toBe("giấy chưa khai định lượng — phần tiền tính theo định lượng ra 0đ.");
    expect(lyDoThieu(DU, false, [])).toBe("Tiền giấy đang ra 0đ.");
  });
});
