// Hàm nhỏ dựng giao diện, dùng chung cho các file trong src/js có đụng tới trang
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c.filter(x => x != null)); return e; };
const NS = 'http://www.w3.org/2000/svg';
export const ve1 = (lop, trong, hop) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', lop); if (hop) e.setAttribute('viewBox', hop); e.innerHTML = trong; return e; };
export const nutBt = (n, title, onclick, them = '') => el('button', { type: 'button', className: 'tron ' + them, title, onclick }, ve1('i', `<use href="#i-${n}"/>`)); // biểu tượng khai trong index.html

let henToast;
export const bao = (s, lau = 3200) => { const t = $('#toast'); t.textContent = s; t.classList.add('hien'); clearTimeout(henToast); henToast = setTimeout(() => t.classList.remove('hien'), lau); };
// Mời làm một việc, không chặn người đang gõ: thanh nhỏ có một nút, tự ẩn sau 20 giây
let henMoi;
export const moiLam = (chu, nut, lam) => { const h = $('#moi-lam'), an = () => { h.hidden = true; }; $('#ml-chu').textContent = chu; const b = $('#ml-lam'); b.textContent = nut; b.onclick = () => { an(); lam(); }; $('#ml-thoi').onclick = an; h.hidden = false; clearTimeout(henMoi); henMoi = setTimeout(an, 20000); };
// Hộp hỏi: trả true, false, hoặc 'khac' nếu bấm nút thứ ba. an: việc không làm mất gì, nút làm được chọn sẵn; không thì chọn sẵn nút Thôi để lỡ nhấn Enter cũng không sao
export const hoi = (chu, co = 'Đồng ý', { an = false, khac = '' } = {}) => new Promise(r => {
  const h = $('#h-hoi'), nCo = $('#hoi-co'), nKhac = $('#hoi-khac'); $('#hoi-chu').textContent = chu; nCo.textContent = co; nCo.className = an ? 'chinh' : 'nguy'; nKhac.textContent = khac; nKhac.hidden = !khac; let kq = false;
  nCo.onclick = () => { kq = true; h.close(); }; nKhac.onclick = () => { kq = 'khac'; h.close(); }; $('#hoi-ko').onclick = () => h.close(); h.onclose = () => r(kq); h.showModal(); (an ? nCo : $('#hoi-ko')).focus();
});
