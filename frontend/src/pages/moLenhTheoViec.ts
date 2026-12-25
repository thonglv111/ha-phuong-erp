/** Việc "Lập lệnh sản xuất" mở ra đâu: đúng một lệnh chờ phát thì mở lệnh đó, nhiều lệnh thì lọc danh sách
 *  theo đơn; không còn lệnh nào chờ phát thì việc còn lại là dòng chưa có lệnh. */
export type NoiMo = { kieu: "lenh"; id: number } | { kieu: "danh-sach" } | { kieu: "chua-co-lenh" };

export function moLenhTheoViec(lenh: { id: number; trang_thai: string }[]): NoiMo {
  const cho = lenh.filter((x) => x.trang_thai !== "da_phat_hanh" && x.trang_thai !== "da_dong");
  if (cho.length === 1) return { kieu: "lenh", id: cho[0].id };
  return cho.length ? { kieu: "danh-sach" } : { kieu: "chua-co-lenh" };
}
