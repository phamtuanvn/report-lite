// Hàm nhỏ dựng giao diện, dùng chung cho các file trong src/js có đụng tới trang
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c.filter(x => x != null)); return e; };
const NS = 'http://www.w3.org/2000/svg';
export const ve1 = (lop, trong, hop) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', lop); if (hop) e.setAttribute('viewBox', hop); e.innerHTML = trong; return e; };
export const nutBt = (n, title, onclick, them = '') => el('button', { type: 'button', className: 'tron ' + them, title, onclick }, ve1('i', `<use href="#i-${n}"/>`)); // biểu tượng khai trong index.html

let henToast;
export const bao = s => { const t = $('#toast'); t.textContent = s; t.classList.add('hien'); clearTimeout(henToast); henToast = setTimeout(() => t.classList.remove('hien'), 3200); };
export const hoi = (chu, co = 'Đồng ý') => new Promise(r => {
  const h = $('#h-hoi'); $('#hoi-chu').textContent = chu; $('#hoi-co').textContent = co; let kq = false;
  $('#hoi-co').onclick = () => { kq = true; h.close(); }; $('#hoi-ko').onclick = () => h.close(); h.onclose = () => r(kq); h.showModal();
});
