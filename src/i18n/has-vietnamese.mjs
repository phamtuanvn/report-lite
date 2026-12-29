// Does a string contain Vietnamese letters with diacritics? Used by the build for the other languages and by the tests. Vietnamese without diacritics ("Trang", "Thay") cannot be recognised
export const hasVietnamese = s => /[ăđĩũơưâêôàáãèéìíòóõùúý\u1ea0-\u1ef9]/i.test(s.normalize('NFC'));
