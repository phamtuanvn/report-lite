// Chuỗi có chữ Việt mang dấu không? Dùng khi dựng bản tiếng khác và trong test. Chữ Việt không dấu ("Trang", "Thay") thì không nhận ra được
export const coViet = s => /[ăđĩũơưâêôàáãèéìíòóõùúý\u1ea0-\u1ef9]/i.test(s.normalize('NFC'));
