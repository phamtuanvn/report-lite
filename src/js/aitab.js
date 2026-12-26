// Tab AI: chép lời nhắc ra, nhận câu trả lời dán về. Phần chữ thuần nằm ở ai.js
import { $, el, bao } from './dom.js';
import { D, CT } from './doc.js';
import { nhan } from './scan.js';
import { docTraLoi, loiNhac, nhacLoi, biDanh } from './ai.js';

// S: ô soạn; dsLoi(): các lỗi đang hiện
export function taoTabAI({ S, dsLoi }) {
  let daChep = null, bi = null; // đoạn đã chép đi, để biết câu trả lời thay vào đâu; bi: tên thay cho khoá nội bộ trong lần chép đó
  const taoBi = () => biDanh(D, [...nhan(D.text).map(x => x.khoa), ...D.refs.map(r => r.key)]);
  const chepRa = async s => { try { await navigator.clipboard.writeText(s); } catch { const t = el('textarea', { value: s }); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); } };
  const phamAI = () => { const { from, to } = S.v.state.selection.main, t = S.lay(), tron = from === to || !t.slice(from, to).trim(); return { doan: tron ? t : t.slice(from, to), tron }; };
  const soDong = s => s.split('\n').length;
  async function nhacAI() { const { doan, tron } = phamAI(); return loiNhac({ huongDan: $('#ai-hd').checked ? $('#d-ai').textContent : '', viec: $('#ai-viec').value, them: $('#ai-them').value.trim(), doan, tron, D, nhan: nhan(D.text), bi: taoBi() }); }
  async function veAI() { const { doan, tron } = phamAI(); $('#ai-pham').textContent = tron ? `Phạm vi: cả bài (${soDong(doan)} dòng). Bôi đen một đoạn để chỉ gửi đoạn đó.` : `Phạm vi: đoạn đang bôi đen (${soDong(doan)} dòng).`; $('#ai-dai').textContent = `Lời nhắc dài khoảng ${(await nhacAI()).length.toLocaleString('en')} ký tự. AI chat nào giới hạn độ dài thì gửi từng đoạn.`; }
  $('#ai-chep').onclick = async () => { if ($('#ai-viec').value === 'khac' && !$('#ai-them').value.trim()) { bao('Ghi yêu cầu cho AI trước đã'); return $('#ai-them').focus(); } daChep = phamAI().doan; bi = taoBi(); await chepRa(await nhacAI()); bao('Đã chép. Dán vào AI chat rồi mang câu trả lời về đây'); };
  $('#ai-viec').onchange = $('#ai-hd').onchange = $('#ai-them').oninput = veAI;
  function nhanAI(thay) {
    const la = [], s = (bi || taoBi()).hien(docTraLoi($('#ai-dan').value, CT[D.meta.lang], la)); if (!s) return bao('Chưa có câu trả lời nào để dán');
    if (!thay) { S.chenKhoi(s); daChep = s; } else {
      const t = S.lay(), i = daChep ? t.indexOf(daChep) : -1; if (i < 0) return bao(daChep ? 'Đoạn đã chép không còn y nguyên trong bài. Hãy bôi đen chỗ cần thay, hoặc dùng Chèn tại con trỏ' : 'Chưa chép đoạn nào. Dùng Chèn tại con trỏ');
      const cuoi = /\s*$/.exec(daChep)[0]; S.thay(i, i + daChep.length, s + cuoi); daChep = s;
    }
    $('#ai-dan').value = ''; bao(la.length ? `Đã đưa vào bài. Lệnh LaTeX chưa đổi được: ${la.join(', ')}` : 'Đã đưa vào bài. Ctrl+Z để quay lại');
  }
  $('#ai-thay').onclick = () => { const { doan, tron } = phamAI(); if (!tron) daChep = doan; nhanAI(true); }; $('#ai-chen').onclick = () => nhanAI(false);
  $('#ai-loi').onclick = async () => { const t = S.lay(), i = daChep ? t.indexOf(daChep) : -1, doan = i < 0 ? t : daChep, d0 = i < 0 ? 0 : soDong(t.slice(0, i)) - 1; daChep = doan; bi = taoBi(); await chepRa(nhacLoi(dsLoi().filter(x => x.tu != null).map(x => ({ dong: soDong(t.slice(0, x.tu)) - d0, goc: x.goc })), doan, bi)); bao('Đã chép lỗi. Dán vào cùng cuộc chat đó'); };
  return { veAI, quen() { daChep = bi = null; } }; // quen: mở bài khác thì đoạn đã chép không còn nghĩa
}
