import { describe, expect, it } from "vitest";
import { giaiThichCachDuyet } from "./chu";

describe("giaiThichCachDuyet", () => {
  it("nói đúng luật kết thúc của từng cách duyệt", () => {
    expect(giaiThichCachDuyet("one")).toBe("Ai quyết trước thì theo người đó");
    expect(giaiThichCachDuyet("all")).toBe("Một người từ chối là đơn dừng");
    expect(giaiThichCachDuyet("sequential")).toBe("Một người từ chối là đơn dừng");
    expect(giaiThichCachDuyet("quorum", 3)).toBe("Cần 3 người đồng ý. Không còn đủ 3 người để đồng ý thì đơn dừng");
    expect(giaiThichCachDuyet("quorum")).toBe("Nhập số người cần đồng ý");
  });
});
