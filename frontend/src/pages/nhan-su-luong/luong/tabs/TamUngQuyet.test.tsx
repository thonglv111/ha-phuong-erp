import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SalaryAdvance } from "../../../../api/client";
import { TamUngChonNhieu } from "./TamUngChonNhieu";
import { TamUngHanhDong } from "./TamUngHanhDong";

afterEach(cleanup);

const phieu = (id: number) => ({ id, status: "pending", amount: 1_000_000 }) as SalaryAdvance;
const khong = () => {};

const thanh = (choToi: Set<number>) => render(
  <TamUngChonNhieu tab="cho_duyet" coPhieuTrongTab idsLoc={new Set([1, 2])} daChon={[phieu(1), phieu(2)]}
    dangChonTatCa={false} onChonTatCa={khong} onBoChon={khong} chiXemChon={false} setChiXemChon={khong} busy={false}
    choToi={choToi} canLapPhieuChi={false} canXuat={false} onDuyet={vi.fn()} onTuChoi={vi.fn()}
    onLapPhieuChi={khong} onXuatExcel={khong} />,
);

describe("nút quyết tạm ứng đi theo luồng duyệt", () => {
  it("dòng có nút khi phiếu chờ mình, dù vai không tích ô duyệt", () => {
    render(<table><tbody><tr><TamUngHanhDong a={phieu(1)} pc={null} choToi canApproveAdvance={false} onTuChoi={khong} canLapPhieuChi={false}
      act={khong} token="t" onLapPhieuChi={khong} /></tr></tbody></table>);
    expect(screen.getByRole("button", { name: "Duyệt" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Từ chối" })).toBeTruthy();
  });

  it("thanh chọn nhiều đếm riêng phiếu chờ mình", () => {
    thanh(new Set([2]));
    expect(screen.getByRole("button", { name: /Duyệt 1 phiếu/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Từ chối 1 phiếu/ })).toBeTruthy();
  });

  it("không phiếu nào chờ mình thì không có thanh", () => {
    thanh(new Set());
    expect(screen.queryByRole("button", { name: /Duyệt/ })).toBeNull();
  });
});
