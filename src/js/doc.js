// Bài đang mở. Ai cũng đọc được D, chỉ doiBai (gọi trong nap ở main.js) thay nó
import { nhan } from './scan.js';
import * as TL from './model.js';

export let D = TL.moi();
export const doiBai = d => { D = d; };
export const hinhXL = new Map(); // tên hình → { dat, canh } sau khi xử lý cho engine

// Tên gọi (nhãn hình, bảng, công thức, tài liệu) là duy nhất trong cả bài
export const coKhoa = k => nhan(D.text).some(x => x.khoa === k) || D.refs.some(r => r.key === k);
export function khoaMoi(dau, ten = '') {
  const t = ten.replace(/\.[^.]*$/, '').replace(/[^\p{L}\d_-]+/gu, '-').replace(/^-+|-+$/g, ''); let k = t ? `${dau}-${t}` : `${dau}-1`;
  for (let i = 2; coKhoa(k); i++) k = t ? `${dau}-${t}-${i}` : `${dau}-${i}`; return k;
}
export const sachKhoa = s => s.replace(/[^\p{L}\d_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const dungHinh = n => D.text.includes(`"${n}"`) || D.meta.chimHinh === n || D.meta.logo === n;
// Chữ tool tự điền, theo ngôn ngữ của bài
export const BAN_DAU = { ja: '初版', en: 'First issue', vi: 'Bản đầu' };
export const CT = { ja: '説明', en: 'Caption', vi: 'Chú thích' };
