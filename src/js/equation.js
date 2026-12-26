// Hộp soạn công thức: ô trực quan (MathLive) ↔ LaTeX → Typst, xem trước bằng chính engine dàn trang
import { latexSangTypst } from './latex.js'; import { CONGTHUC } from './symbols.js'; import { chuanBi } from './scan.js';
export function taoCongThuc(hop, { veThu, chen, khoaMoi, coKhoa }) {
  const $ = s => hop.querySelector(s); let o = null, dangSua = null, lan = 0, nguon = '';
  const lt = $('#ct-latex'), ty = $('#ct-typst'), ra = $('#ct-ra'), bao = $('#ct-bao');
  function dungO() {
    if (o || !window.MathfieldElement) return; MathfieldElement.fontsDirectory = null; MathfieldElement.soundsDirectory = null;
    o = new MathfieldElement(); o.mathVirtualKeyboardPolicy = 'manual'; o.addEventListener('input', () => { lt.value = o.getValue('latex'); tuLatex(false); }); $('#ct-o').append(o);
    // Bàn phím ảo phải nằm trong hộp: hộp là modal nên mọi thứ ở ngoài đều không bấm được
    const vk = window.mathVirtualKeyboard, cho = document.createElement('div'); cho.id = 'ct-phim'; hop.append(cho); vk.container = cho;
    vk.addEventListener('geometrychange', () => { const c = vk.visible ? vk.boundingRect.height : 0; hop.style.setProperty('--cao-phim', c + 'px'); hop.classList.toggle('co-phim', c > 0); });
    hop.addEventListener('close', () => vk.hide());
    o.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); xong(); } });
  }
  async function thu() {
    const s = ty.value.trim(), n = ++lan; if (!s) { ra.innerHTML = ''; bao.textContent = nguon; return; }
    const kq = await veThu('$ ' + chuanBi('$' + s + '$').text.slice(1, -1) + ' $'); if (n !== lan) return;
    if (kq.svg) { ra.innerHTML = kq.svg; bao.textContent = nguon; } else { bao.textContent = kq.loi; }
  }
  let hen; const henThu = () => { clearTimeout(hen); hen = setTimeout(thu, 120); };
  function tuLatex(sangO = true) { const k = latexSangTypst(lt.value); ty.value = k.typst; nguon = k.la.length ? 'Chưa hiểu: ' + k.la.join(', ') : ''; if (sangO && o) o.setValue(lt.value, { silenceNotifications: true }); henThu(); }
  lt.addEventListener('input', () => tuLatex()); ty.addEventListener('input', () => { nguon = ''; henThu(); });
  for (const [t, l] of CONGTHUC) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = l; b.onclick = () => { if (o) { o.insert(l); o.focus(); lt.value = o.getValue('latex'); tuLatex(false); } else { lt.value += l; tuLatex(); } }; $('#ct-mau').append(b); }
  function xong() {
    const s = ty.value.trim(); if (!s) return hop.close(); const rieng = $('#ct-rieng').checked; const nh = $('#ct-nhan').value.trim().replace(/[^\p{L}\d_\-.:]/gu, '-');
    if (rieng && nh && !dangSua && coKhoa(nh)) { bao.textContent = `Tên gọi “${nh}” đã dùng`; return $('#ct-nhan').focus(); }
    chen({ s, rieng, nh: rieng ? nh : '', sua: dangSua }); hop.close();
  }
  $('#ct-xong').onclick = xong; $('#ct-huy').onclick = () => hop.close(); $('#ct-rieng').onchange = $('#ct-dong').onchange = () => { $('#ct-nhan').disabled = !$('#ct-rieng').checked; };
  return { mo(sua) { // sua: {tu, den, s, rieng}
    dungO(); dangSua = sua; lt.value = ''; nguon = ''; if (o) o.setValue('', { silenceNotifications: true }); ty.value = sua?.s || ''; const r = sua ? sua.rieng : true; $('#ct-rieng').checked = r; $('#ct-dong').checked = !r; $('#ct-nhan').value = ''; $('#ct-nhan').placeholder = sua ? 'giữ nhãn cũ' : khoaMoi('eq'); $('#ct-nhan').disabled = !r || !!sua; $('#ct-xong').textContent = sua ? 'Thay công thức' : 'Chèn'; ra.innerHTML = ''; bao.textContent = '';
    hop.showModal(); thu(); if (sua || !o) ty.focus(); else setTimeout(() => o.focus(), 30);
  } };
}
