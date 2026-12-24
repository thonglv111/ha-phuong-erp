// Dữ liệu GIẢ để dựng màn khi máy chủ chưa có API (`VITE_DUYET_THU=1`, chỉ bản dev). Không dùng ở bản dựng.
import type { Delegation, PhongChon, TruongLoai, TrangThaiLoai } from "../../../api/duyet";
import type { ApproverSource, FlowGraph, FlowNode, StepNode } from "../../../lib/so-do-duyet/index.ts";

export const NGUOI: Record<string, { name: string; unit: string }> = {
  "11": { name: "Trần Quốc Hưng", unit: "Ban giám đốc" },
  "12": { name: "Lê Thị Thanh", unit: "Phòng Kế toán" },
  "13": { name: "Nguyễn Thị Lan", unit: "Phòng Kinh doanh" },
  "14": { name: "Phạm Đức Minh", unit: "Phòng Kinh doanh" },
  "15": { name: "Ngô Hồng Phúc", unit: "Phòng Mua hàng" },
  "16": { name: "Đỗ Tiến Đạt", unit: "Phòng Hành chính nhân sự" },
  "17": { name: "Phan Kim Loan", unit: "Tổ In" },
  "18": { name: "Vũ Văn Khải", unit: "Tổ Bế" },
  "19": { name: "Dương Quỳnh Trang", unit: "Phòng Mua hàng" },
};

export const PHONG: PhongChon[] = [
  { id: "1", name: "Ban giám đốc", depth: 0, headName: "Trần Quốc Hưng" },
  { id: "2", name: "Phòng Kế toán", depth: 1, headName: "Lê Thị Thanh" },
  { id: "3", name: "Phòng Kinh doanh", depth: 1, headName: "Nguyễn Thị Lan" },
  { id: "4", name: "Phòng Mua hàng", depth: 1, headName: "Ngô Hồng Phúc" },
  { id: "5", name: "Phòng Hành chính nhân sự", depth: 1, headName: "Đỗ Tiến Đạt" },
  { id: "6", name: "Khối sản xuất", depth: 1, headName: null },
  { id: "7", name: "Tổ In", depth: 2, headName: "Phan Kim Loan" },
  { id: "8", name: "Tổ Bế", depth: 2, headName: "Vũ Văn Khải" },
];

export const VAI: Record<string, { name: string; unit: string; people: string[]; emptyUnits?: string[] }> = {
  "1": { name: "Giám đốc", unit: "Ban giám đốc", people: ["11"] },
  "2": { name: "Kế toán trưởng", unit: "Phòng Kế toán", people: ["12"] },
  "3": { name: "Trưởng phòng Kinh doanh", unit: "Phòng Kinh doanh", people: ["13", "14"] },
  "4": { name: "Trưởng phòng Mua hàng", unit: "Phòng Mua hàng", people: ["15"] },
  "5": { name: "Chuyên viên Hành chính nhân sự", unit: "Phòng Hành chính nhân sự", people: ["16"] },
  "6": { name: "Tổ trưởng sản xuất", unit: "Khối sản xuất", people: ["17", "18"] },
  "7": { name: "Thủ quỹ", unit: "Phòng Kế toán", people: [] },
  "8": { name: "Tổ trưởng SX", unit: "Tổ In", people: ["17"] },
  "9": { name: "Tổ trưởng SX", unit: "Tổ Bế", people: ["18"] },
};

const PHONG_LAP: TruongLoai = { name: "phong", title: "Phòng người lập", kind: "string", ref: "unit" };

export const TRUONG: Record<string, TruongLoai[]> = {
  bao_gia: [
    { name: "khach_hang", title: "Khách hàng", kind: "danh_muc" },
    { name: "gia_tri", title: "Giá trị trước VAT", kind: "decimal", money: true },
    { name: "lai_von", title: "Lãi trên giá vốn (%)", kind: "decimal" },
    { name: "chiet_khau", title: "Chiết khấu (%)", kind: "decimal" },
    { name: "duoi_von", title: "Bán dưới giá vốn", kind: "boolean" },
    { name: "ngoai_muc", title: "Ngoài mức cho phép của khách", kind: "boolean" },
    PHONG_LAP,
  ],
  don_mua_hang: [
    { name: "ncc", title: "Nhà cung cấp", kind: "danh_muc" },
    { name: "tong_tien", title: "Tổng tiền", kind: "decimal", money: true },
    { name: "coc", title: "Đặt cọc", kind: "decimal", money: true },
    { name: "ngay_giao", title: "Ngày cần hàng", kind: "date" },
    {
      name: "loai_mua", title: "Loại mua", kind: "string",
      options: [{ value: "ton", title: "Mua tồn kho" }, { value: "lsx", title: "Mua cho lệnh sản xuất" }],
    },
    { name: "vuot_han_muc", title: "Vượt hạn mức nợ nhà cung cấp", kind: "boolean" },
    PHONG_LAP,
  ],
  nghi_phep: [
    { name: "so_ngay", title: "Số ngày nghỉ", kind: "decimal" },
    { name: "loai_nghi", title: "Loại nghỉ", kind: "string", options: [{ value: "nam", title: "Phép năm" }, { value: "om", title: "Nghỉ ốm" }, { value: "khong_luong", title: "Nghỉ không lương" }] },
    { name: "co_luong", title: "Có lương", kind: "boolean" },
    PHONG_LAP,
  ],
  tang_ca: [
    { name: "so_gio", title: "Số giờ", kind: "decimal" },
    { name: "loai_ngay", title: "Loại ngày", kind: "string", options: [{ value: "thuong", title: "Ngày thường" }, { value: "cn", title: "Chủ nhật" }, { value: "le", title: "Ngày lễ" }] },
    PHONG_LAP,
  ],
  tam_ung: [
    { name: "so_tien", title: "Số tiền", kind: "decimal", money: true },
    { name: "loai", title: "Loại", kind: "string", options: [{ value: "tam_ung", title: "Tạm ứng" }, { value: "dot1", title: "Lương đợt 1" }] },
    PHONG_LAP,
  ],
};

export const truongCua = (type: string): TruongLoai[] => TRUONG[type] ?? [PHONG_LAP];

const buoc = (id: string, next: string, title: string, who: ApproverSource[], them: Partial<StepNode> = {}): StepNode => ({
  id, kind: "step", next, title, who, decide: "one", whenEmpty: "error", remindAfterHours: null,
  dueAfterHours: null, onOverdue: "none", returnTo: "submitter", resubmit: "restart",
  allowAdd: false, allowTransfer: false, ...them,
});

const so_do = (...nodes: FlowNode[]): FlowGraph => ({
  schema: 2,
  nodes: [{ id: "start", kind: "start", next: nodes[0]?.id ?? "end" }, ...nodes, { id: "end", kind: "end" }],
});

const motBuoc = (title: string, who: ApproverSource[]) => so_do(buoc("s1", "end", title, who));
const HEAD: ApproverSource = { kind: "head", level: 1 };
const HCNS: ApproverSource = { kind: "role", role: "5" };

export interface LoaiGia {
  type: string;
  title: string;
  subsystem: string;
  graph: FlowGraph;
  active: boolean;
  flowId: string | null;
}

export const LOAI: LoaiGia[] = [
  {
    type: "bao_gia", title: "Báo giá", subsystem: "Kinh doanh", active: true, flowId: "1",
    graph: so_do(
      {
        id: "c1", kind: "condition", join: "j1", rule: { kind: "rules" },
        branches: [
          { key: "b1", label: "Từ 1 tỷ", active: true, next: "s1", when: [{ field: "gia_tri", op: "gte", value: 1_000_000_000 }] },
          { key: "b2", label: "Giảm giá sâu", active: true, next: "s2", when: [{ field: "chiet_khau", op: "gt", value: 10 }] },
          { key: "b3", active: true, next: "j1" },
        ],
      },
      buoc("s1", "j1", "Giám đốc duyệt giá trị lớn", [{ kind: "role", role: "1" }]),
      buoc("s2", "j1", "Trưởng phòng kinh doanh duyệt giảm giá", [{ kind: "role", role: "3" }, HEAD]),
      { id: "j1", kind: "join", of: "c1", next: "end" },
    ),
  },
  {
    type: "don_mua_hang", title: "Đơn mua hàng", subsystem: "Mua hàng", active: true, flowId: "2",
    graph: so_do(
      {
        id: "c1", kind: "condition", join: "j1",
        rule: { kind: "ranges", field: "tong_tien", bounds: [200_000_000], empty: "b1" },
        branches: [{ key: "b1", active: true, next: "s1" }, { key: "b2", active: true, next: "s2" }],
      },
      buoc("s1", "j1", "Trưởng phòng mua hàng duyệt", [{ kind: "unitHead", unitId: "4" }, { kind: "user", userIds: ["19"] }]),
      buoc("s2", "s3", "Trưởng phòng mua hàng duyệt", [{ kind: "unitHead", unitId: "4" }, { kind: "user", userIds: ["19"] }]),
      buoc("s3", "j1", "Giám đốc duyệt", [{ kind: "user", userIds: ["11"], allowSelf: true }]),
      { id: "j1", kind: "join", of: "c1", next: "end" },
    ),
  },
  { type: "phieu_giao_hang", title: "Phiếu giao hàng", subsystem: "Kinh doanh", active: false, flowId: null, graph: so_do() },
  { type: "nghi_phep", title: "Nghỉ phép", subsystem: "Nhân sự và lương", active: true, flowId: "3", graph: motBuoc("Quản lý duyệt", [HEAD, HCNS]) },
  { type: "huy_nghi_phep", title: "Xin hủy nghỉ phép", subsystem: "Nhân sự và lương", active: true, flowId: "4", graph: motBuoc("Quản lý duyệt", [HEAD, HCNS]) },
  {
    type: "tang_ca", title: "Tăng ca", subsystem: "Nhân sự và lương", active: true, flowId: "5",
    graph: so_do(
      buoc("s1", "s2", "Tổ trưởng duyệt", [{ kind: "role", role: "6", scope: "unit" }]),
      buoc("s2", "end", "Phòng nhân sự duyệt", []),
    ),
  },
  { type: "huy_tang_ca", title: "Xin hủy tăng ca", subsystem: "Nhân sự và lương", active: true, flowId: "6", graph: motBuoc("Quản lý duyệt", [HEAD]) },
  { type: "di_muon", title: "Đi muộn, về sớm", subsystem: "Nhân sự và lương", active: true, flowId: "7", graph: motBuoc("Quản lý duyệt", [HEAD]) },
  { type: "chinh_cong", title: "Yêu cầu chỉnh công", subsystem: "Nhân sự và lương", active: true, flowId: "8", graph: motBuoc("Phòng nhân sự duyệt", [HCNS]) },
  { type: "may_cham_cong", title: "Máy chấm công", subsystem: "Nhân sự và lương", active: true, flowId: "9", graph: motBuoc("Phòng nhân sự duyệt", [HCNS]) },
  {
    type: "tam_ung", title: "Tạm ứng, lương đợt 1", subsystem: "Nhân sự và lương", active: true, flowId: "10",
    graph: so_do(
      buoc("s1", "s2", "Kế toán trưởng duyệt", [{ kind: "role", role: "2" }], { dueAfterHours: 24, remindAfterHours: 4, onOverdue: "escalate" }),
      buoc("s2", "end", "Giám đốc duyệt", [{ kind: "role", role: "1" }], { returnTo: "previous", resubmit: "resume" }),
    ),
  },
  { type: "cap_nhat_ho_so", title: "Cập nhật hồ sơ", subsystem: "Nhân sự và lương", active: true, flowId: "11", graph: motBuoc("Phòng nhân sự duyệt", [HCNS]) },
];

export const TRANG_THAI: TrangThaiLoai = {
  states: [
    { key: "nhap", label: "Nháp", tone: "slate" },
    { key: "cho_duyet", label: "Chờ duyệt", tone: "vang" },
    { key: "tra_lai", label: "Bị trả lại", tone: "cam" },
    { key: "da_duyet", label: "Đã duyệt", tone: "la" },
    { key: "da_huy", label: "Đã hủy", tone: "xam" },
    { key: "da_dat", label: "Đã đặt hàng", tone: "xanh" },
    { key: "da_nhan", label: "Đã nhận đủ", tone: "ngoc" },
  ],
  moves: [
    { from: "nhap", to: "cho_duyet", label: "Gửi duyệt" },
    { from: "nhap", to: "da_duyet", label: "Gửi duyệt" },
    { from: "cho_duyet", to: "da_duyet", label: "Duyệt" },
    { from: "cho_duyet", to: "tra_lai", label: "Trả lại" },
    { from: "cho_duyet", to: "nhap", label: "Rút lại" },
    { from: "tra_lai", to: "cho_duyet", label: "Gửi duyệt lại" },
    { from: "cho_duyet", to: "da_huy", label: "Từ chối" },
    { from: "da_duyet", to: "da_dat", label: "Đặt hàng" },
    { from: "da_dat", to: "da_nhan", label: "Nhận đủ" },
    { from: "da_duyet", to: "da_huy", label: "Hủy đơn" },
  ],
};

export const UY_QUYEN: Delegation[] = [
  {
    id: "1", fromUserId: "15", fromName: "Ngô Hồng Phúc", toUserId: "19", toName: "Dương Quỳnh Trang",
    startsAt: "2026-12-22T00:00:00+07:00", endsAt: "2027-01-01T23:00:00+07:00", types: ["don_mua_hang"],
    moveExisting: true, state: "active",
  },
  {
    id: "2", fromUserId: "11", fromName: "Trần Quốc Hưng", toUserId: "12", toName: "Lê Thị Thanh",
    startsAt: "2027-01-05T08:00:00+07:00", endsAt: "2027-01-07T17:00:00+07:00", types: null,
    moveExisting: false, state: "scheduled",
  },
  {
    id: "3", fromUserId: "12", fromName: "Lê Thị Thanh", toUserId: "11", toName: "Trần Quốc Hưng",
    startsAt: "2026-11-01T00:00:00+07:00", endsAt: "2026-11-03T23:00:00+07:00", types: null,
    moveExisting: false, state: "ended",
  },
];

export const DANH_MUC: Record<string, { id: string; name: string }[]> = {
  khach_hang: ["Công ty Bánh kẹo Hải Châu", "Công ty Dược Nam Hà", "Công ty May Thăng Long", "Nhà sách Tiền Phong"].map((name, i) => ({ id: String(101 + i), name })),
  ncc: ["Giấy Bãi Bằng", "Mực in Sài Gòn", "Keo dán Đông Á", "Màng Tân Tiến"].map((name, i) => ({ id: String(201 + i), name })),
};
