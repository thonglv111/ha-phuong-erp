/** Thông tin pháp nhân — in trên chứng từ (mẫu Bộ Tài chính, báo giá gửi khách).
 *
 * Nguồn (28/10/2026): đầu trang mẫu báo giá Excel công ty đang dùng (tên viết tắt, địa chỉ, ĐT);
 * tên đầy đủ theo mẫu chứng từ; email theo trang In Hà Phương.
 * Trường chưa có số liệu xác nhận (MST, website) để `null` — KHÔNG bịa; nơi dùng tự bỏ qua hoặc in "—".
 */
export const COMPANY = {
  name: "CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ HÀ PHƯƠNG",
  /** Tên in ở góc trái đầu trang, đúng chữ của mẫu giấy. */
  shortName: "CÔNG TY TNHH TM&DV HÀ PHƯƠNG",
  address: "1032 Trần Hưng Đạo - TP Ninh Bình" as string,
  taxCode: null as string | null,
  phone: "02293 872 725 - 0914 370 180" as string | null,
  email: "inhaphuongnb@gmail.com" as string | null,
  website: null as string | null,
} as const;
