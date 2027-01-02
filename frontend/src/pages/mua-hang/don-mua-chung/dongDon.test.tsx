// Đơn mua đã đóng (nhà cung cấp không giao nốt): đầu ngăn nói đã đóng, dòng hàng không ghi "Còn thiếu".
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { NganDonMua } from "./NganDonMua";

vi.mock("../../../auth/useAuth", () => ({ useAuth: () => ({ token: null, user: null }) }));
vi.mock("../../../auth/permissions", () => ({ useCan: () => () => false, useTat: () => () => false }));

const don = (activity: unknown[]) => ({
  id: 1, code: "DMH-1", status: "received", content: null, purpose: null, supplier_name: "Giấy An", supplier_id: 1,
  sources: [], loai_mua_cac: [], mua_cho: [], needed_date: "2026-12-30", created_at: "2026-12-01T00:00:00",
  reject_reason: null, bi_tu_choi: false, nhom_tien: null, outstanding_amount: 0, deposit_expected: 0, coc_da_chi: 0,
  gia_tri_da_giao: 30_000, total_estimate: 54_000, net_paid: 0, receipt_received_amount: 0, paid_amount: 0,
  activity_history: activity, installments: [], attachments: [], invoices: [],
  deliveries: [{ id: 5, seq_no: 1, delivery_date: "2026-12-10", lines: [{ id: 1, purchase_request_line_id: 9, quantity: 30, quantity_du: 0, unit: "kg" }], da_nhap_kho: true, kho: "da_nhap" }],
  lines: [{ id: 9, item_name: "Giấy Couche", quantity: 54, unit: "kg", unit_label: "kg", expected_unit_price: 1000, vat_percent: 0, discount_percent: 0, line_total: 54_000, mua_cho: [], loai_mua: null, hang_loai: "vat_tu" }],
}) as never;

const moc = { event_type: "status", to_status: "received", reason: "Nhà cung cấp hết hàng", actor_name: "Phương",
  created_at: "2026-12-12T03:00:00", id: "s1", title: "", detail: null, source: "nguoi", from_status: "partially_received" };

const ve = (activity: unknown[]) => render(
  <NganDonMua row={don(activity)} duongDan="Mua hàng" tabDau="mh" suaDuoc={false} onDoi={() => {}} onLoi={() => {}} onDong={() => {}} />,
);

describe("đơn mua đã đóng", () => {
  it("đầu ngăn nói đã đóng kèm người và lý do, cột hàng ghi Không giao", () => {
    ve([moc]);
    expect(screen.getByText("Phương đã đóng đơn")).toBeInTheDocument();
    expect(screen.getByText("Nhà cung cấp hết hàng")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Không giao" })).toBeInTheDocument();
    expect(screen.queryByText(/Còn thiếu/)).toBeNull();
  });

  it("đơn nhận đủ bình thường thì không nói đóng", () => {
    ve([{ ...moc, reason: null, source: "may" }]);
    expect(screen.queryByText(/đóng đơn/)).toBeNull();
    expect(screen.getByRole("columnheader", { name: "Còn thiếu" })).toBeInTheDocument();
  });
});
