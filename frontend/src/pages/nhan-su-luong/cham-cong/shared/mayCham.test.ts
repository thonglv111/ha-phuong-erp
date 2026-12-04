import { describe, expect, it } from "vitest";
import type { DeviceOut, MayChamStatus } from "../../../../api/client";
import { chanVayMay, dongMayCham, gioPhut } from "./mayCham";

const may = (p: Partial<DeviceOut> = {}): DeviceOut => ({
  id: 1,
  ten_may: "Chrome trên Android",
  trang_thai: "dang_dung",
  requested_at: "2026-12-04T01:12:00Z",
  ...p,
});
const st = (p: Partial<MayChamStatus>): MayChamStatus => ({
  trang_thai_may_nay: "chua_dang_ky",
  may_nay: null,
  may_dang_dung: null,
  bat_buoc: false,
  ...p,
});

describe("dongMayCham", () => {
  it("đang dùng: chỉ chữ mờ, không nút", () => {
    const d = dongMayCham(st({ trang_thai_may_nay: "dang_dung", may_nay: may(), may_dang_dung: may() }));
    expect(d).toEqual({ cau: "Máy chấm công: Chrome trên Android", nut: null, mo: true });
  });
  it("chưa đăng ký, chưa có máy nào", () => {
    const d = dongMayCham(st({}));
    expect(d.cau).toBe("Máy này chưa là máy chấm công của bạn.");
    expect(d.nut).toEqual({ nhan: "Đăng ký máy này", hanhDong: "dang_ky" });
  });
  it("chưa đăng ký, đã có máy khác: xin đổi máy", () => {
    const d = dongMayCham(st({ may_dang_dung: may({ ten_may: "Safari trên iPhone" }) }));
    expect(d.cau).toBe("Máy chấm công của bạn là Safari trên iPhone. Muốn chấm trên máy này thì xin đổi máy.");
    expect(d.nut?.nhan).toBe("Xin đổi sang máy này");
  });
  it("chờ duyệt: giờ gửi theo giờ Việt Nam + nút huỷ", () => {
    const d = dongMayCham(st({ trang_thai_may_nay: "cho_duyet", may_nay: may({ trang_thai: "cho_duyet" }) }));
    expect(d.cau).toBe("Đang chờ duyệt máy này (gửi 08:12).");
    expect(d.nut).toEqual({ nhan: "Huỷ yêu cầu", hanhDong: "huy" });
  });
  it("từ chối: kèm lý do, không dính hai dấu chấm", () => {
    const d = dongMayCham(
      st({ trang_thai_may_nay: "tu_choi", may_nay: may({ trang_thai: "tu_choi", decision_note: "Chưa rõ máy của ai." }) }),
    );
    expect(d.cau).toBe("Máy này bị từ chối: Chưa rõ máy của ai.");
    expect(d.nut?.nhan).toBe("Đăng ký lại");
  });
  it("từ chối không lý do", () => {
    expect(dongMayCham(st({ trang_thai_may_nay: "tu_choi", may_nay: may({ trang_thai: "tu_choi" }) })).cau).toBe(
      "Máy này bị từ chối.",
    );
  });
  it("thu hồi: đăng ký lại", () => {
    const d = dongMayCham(st({ trang_thai_may_nay: "thu_hoi" }));
    expect(d.cau).toBe("Máy này đã bị thu hồi.");
    expect(d.nut?.hanhDong).toBe("dang_ky");
  });
  it("máy của người khác: không nút", () => {
    const d = dongMayCham(st({ trang_thai_may_nay: "cua_nguoi_khac" }));
    expect(d.cau).toBe("Máy này đang là máy chấm công của người khác.");
    expect(d.nut).toBeNull();
  });
});

describe("dongMayCham khi công tắc bật (băng vàng đã nói lý do)", () => {
  const bat = (p: Partial<MayChamStatus>) => st({ bat_buoc: true, ...p });
  it("câu ngắn, không dấu chấm cuối", () => {
    expect(dongMayCham(bat({})).cau).toBe("Máy này chưa đăng ký chấm công.");
    expect(dongMayCham(bat({ may_dang_dung: may({ ten_may: "Safari trên iPhone" }) })).cau).toBe(
      "Máy chấm công của bạn: Safari trên iPhone",
    );
    expect(dongMayCham(bat({ trang_thai_may_nay: "cho_duyet", may_nay: may({ trang_thai: "cho_duyet" }) })).cau).toBe(
      "Đang chờ duyệt máy này (gửi 08:12)",
    );
    expect(
      dongMayCham(bat({ trang_thai_may_nay: "tu_choi", may_nay: may({ trang_thai: "tu_choi", decision_note: "Chưa rõ." }) })).cau,
    ).toBe("Máy này bị từ chối");
    expect(dongMayCham(bat({ trang_thai_may_nay: "thu_hoi" })).cau).toBe("Máy này đã bị thu hồi");
    const k = dongMayCham(bat({ trang_thai_may_nay: "cua_nguoi_khac" }));
    expect(k.cau).toBe("Máy này là máy chấm công của người khác");
    expect(k.nut).toBeNull();
  });
  it("chanVayMay: chỉ khi bật và máy chưa đang dùng", () => {
    expect(chanVayMay(bat({}))).toBe(true);
    expect(chanVayMay(bat({ trang_thai_may_nay: "dang_dung" }))).toBe(false);
    expect(chanVayMay(st({}))).toBe(false);
  });
});

describe("gioPhut", () => {
  it("chuỗi không múi giờ coi là UTC", () => {
    expect(gioPhut("2026-12-04T01:12:00")).toBe("08:12");
  });
  it("rỗng thì rỗng", () => {
    expect(gioPhut(null)).toBe("");
  });
});
