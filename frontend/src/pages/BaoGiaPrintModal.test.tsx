import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { QuotationDetail } from "../api/client";
import { QuotationPrintModal } from "./BaoGiaPage";

// Tối thiểu đủ cho khung in: khách, hai dòng hàng VAT 8%, điều khoản.
const dong = (id: number, ten: string, sl: number, gia: number, note: string | null = null) => {
  const tien = sl * gia;
  const vat = Math.round(tien * 0.08);
  return { id, product_name: ten, quantity: sl, unit: "cái", unit_price: gia, selling_price: tien, ke_gia: 0,
    vat_percent: 8, vat_amount: vat, final_amount: tien + vat, note, nhom: null, dvt_nhom: null, anh_minh_hoa: null };
};
const d = {
  id: 1, code: "BG26-0031", customer: { id: 4, name: "Công ty Xuân Thành", tax_code: null },
  contact_name_snapshot: null, delivery_address: null, terms_text: "",
  items: [dong(1, "Bút bi đỏ TL", 150, 3700), dong(2, "Kéo cắt giấy", 15, 18000, "Kéo S008")],
} as unknown as QuotationDetail;

describe("QuotationPrintModal", () => {
  it("báo giá in ấn: chỉ chào đơn giá, có cột ảnh, không dòng tổng", () => {
    const { container } = render(<QuotationPrintModal d={d} canDownload={false} onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "BẢN BÁO GIÁ" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Hình ảnh minh họa" })).toBeInTheDocument();
    expect(container.querySelector(".q-tm-tong")).toBeNull();
    expect(container.querySelector(".qpdf--ngang")).toBeNull();
  });

  it("báo giá thương mại: đủ cột tiền và thuế, dòng Tổng cộng và Bằng chữ, không cột ảnh, tờ ngang", () => {
    const { container } = render(<QuotationPrintModal d={d} canDownload={false} thuongMai onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "BẢNG BÁO GIÁ CHI TIẾT" })).toBeInTheDocument();
    const cot = [...container.querySelectorAll(".q-tbl thead th")].map((th) => th.textContent);
    expect(cot).toEqual(["STT", "Nội dung", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền", "Thuế suất",
      "Tiền thuế", "Thành tiền có thuế", "Ghi chú"]);
    expect(container.querySelector(".q-anh")).toBeNull();
    // 150 × 3.700 = 555.000; 15 × 18.000 = 270.000; thuế 8% = 44.400 + 21.600.
    const dau = [...container.querySelectorAll(".q-tbl tbody tr")[0].querySelectorAll("td")].map((td) => td.textContent);
    expect(dau).toEqual(["1", "Bút bi đỏ TL", "cái", "150", "3.700", "555.000", "8%", "44.400", "599.400", ""]);
    const tong = [...container.querySelectorAll(".q-tm-tong td")].map((td) => td.textContent);
    expect(tong).toEqual(["Tổng cộng", "825.000", "", "66.000", "891.000", ""]);
    expect(container.querySelector(".q-tm-bangchu")?.textContent)
      .toBe("Bằng chữ: Tám trăm chín mươi mốt nghìn đồng");
    expect(container.querySelector(".qpdf--ngang")).not.toBeNull();
  });
});
