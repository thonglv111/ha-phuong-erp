import { describe, expect, it } from "vitest";

import { docSoTien } from "./docSoTien";

describe("docSoTien", () => {
  it.each([
    [0, "Không đồng"],
    [5, "Năm đồng"],
    [15, "Mười lăm đồng"],
    [21, "Hai mươi mốt đồng"],
    [24, "Hai mươi tư đồng"],
    [105, "Một trăm linh năm đồng"],
    [110, "Một trăm mười đồng"],
    [75_000, "Bảy mươi lăm nghìn đồng"],
    [270_000, "Hai trăm bảy mươi nghìn đồng"],
    [1_005_000, "Một triệu không trăm linh năm nghìn đồng"],
    [1_000_500, "Một triệu năm trăm đồng"],
    [15_444_000, "Mười lăm triệu bốn trăm bốn mươi tư nghìn đồng"],
    [1_234_567_890, "Một tỷ hai trăm ba mươi tư triệu năm trăm sáu mươi bảy nghìn tám trăm chín mươi đồng"],
    [2_000_000_000, "Hai tỷ đồng"],
    [2_000_000_015, "Hai tỷ không trăm mười lăm đồng"],
    [1_000_000_000_000, "Một nghìn tỷ đồng"],
  ])("%d", (so, chu) => {
    expect(docSoTien(so)).toBe(chu);
  });

  it("làm tròn tới đồng", () => {
    expect(docSoTien(1500.6)).toBe("Một nghìn năm trăm linh một đồng");
  });
});
