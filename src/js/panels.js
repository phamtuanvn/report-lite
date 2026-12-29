// The panels on the left: Information, Figures, References, Outline. The AI tab is in aitab.js
import { $, $$, el, iconButton, ask } from './dom.js';
import { D, processed, usesFigure, FIRST_ENTRY } from './doc.js';
import { figureURL } from './figures.js';
import { openRefDialog, openBibDialog } from './references.js';
import { b64 } from './engine.js';
import { scanSource } from './scan.js';
import { keepFigure } from './review.js';
import * as TL from './model.js';

// S: the editor; renderAI(): draw the AI tab; remember(x): remember view settings; onChanged(): the report changed; updateTitle(): its title changed; exportFile: the save dialog; insertFigure(n), replaceFigure(n); deleteFonts(ids): delete added fonts
export function createPanels({ S, renderAI, renderReview, remember, onChanged, updateTitle, exportFile, insertFigure, replaceFigure, deleteFonts }) {
  let tab = null;
  function openTab(t) { tab = tab === t ? null : t; remember({ tab }); $('#panel').hidden = !tab; $('#panel').scrollTop = 0; $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.t === tab)); $$('#panel section').forEach(s => { s.hidden = s.dataset.t !== tab; }); render(); }
  // Fonts added by the user: one entry in both font lists for every family, and a list to delete them. When the report uses a font this computer does not have, its name stays in the list
  function renderCustomFonts() {
    const m = D.meta, custom = [...TL.CUSTOM_FONTS.values()].sort((a, b) => a.name.localeCompare(b.name));
    for (const o of ['bodyFont', 'headingFont']) { const s = $(`[name=${o}]`); for (const x of [...s.options]) if (TL.fontFamily(x.value)) x.remove();
      s.append(...custom.map(f => el('option', { value: 'custom:' + f.name, textContent: f.name + (m.lang === 'ja' && !f.ja ? o === 'bodyFont' && f.serif ? ' + 明朝' : ' + ゴシック' : '') }))); const h = TL.fontFamily(m[o]); if (h && !TL.CUSTOM_FONTS.has(h)) s.append(el('option', { value: m[o], textContent: `${h} (máy này chưa có)` })); s.value = m[o]; }
    const files = new Map(); for (const f of custom) { const k = f.ids.join(); files.set(k, [...(files.get(k) || []), f]); } // a .ttc file holds several families; deleting it removes them all
    $('#font-list').replaceChildren(...[...files.values()].map(n => { const name = n.map(f => f.name).join(', '), f = n[0], lacking = [f.bold ? '' : 'chữ đậm', f.italic ? '' : 'chữ nghiêng', m.lang === 'vi' && !f.vi ? 'dấu tiếng Việt' : ''].filter(Boolean);
      return el('div', { className: 'font-row' }, el('span', {}, name, lacking.length ? el('small', { textContent: 'Không có: ' + lacking.join(', ') }) : null), iconButton('delete', 'Xoá font', async () => { if (n.some(f => [m.bodyFont, m.headingFont].includes('custom:' + f.name)) && !await ask(`Font ${name} đang dùng trong bài. Vẫn xoá?`, 'Xoá')) return; deleteFonts([...new Set(n.flatMap(f => f.ids))]); }, 'delete')); }));
  }
  function renderFontOptions() { // font names follow the language of the report: Japanese also needs a font for the Japanese text
    const m = D.meta, ja = m.lang === 'ja', isscc = m.layout === 'isscc'; $('#o-font-size').hidden = m.layout !== 'one-column'; for (const o of ['o-font', 'o-custom-font', 'o-toc', 'o-approval']) $('#' + o).hidden = isscc; $('#x-isscc').hidden = !isscc;
    if (isscc) { $('#approval-names').hidden = true; $('#font-note').textContent = 'Theo khuôn ISSCC 2027: Arial Narrow 12 pt, hình dồn về trang riêng. Phản biện ẩn danh nên không in người viết, bộ phận, số tài liệu, ngày, mức bảo mật.'; return; }
    for (const o of ['bodyFont', 'headingFont']) for (const x of $(`[name=${o}]`).options) if (TL.FONT[x.value]) x.textContent = TL.FONT[x.value] + (ja ? ' + ' + (o === 'bodyFont' && ['times', 'ibm-plex-serif'].includes(x.value) ? '明朝' : 'ゴシック') : '');
    const ieee = m.layout === 'two-column' && !ja; $('#o-heading-font').hidden = ieee;
    const y = m.bodyFont === 'arial-narrow' ? 'ISSCC yêu cầu bản thảo dùng Arial Narrow.' : m.bodyFont === 'times' && ieee ? 'Như IEEE journal.' : m.bodyFont === 'times' && m.headingFont === 'arial' ? 'Như tiêu chuẩn IEEE và báo cáo kỹ thuật Nhật thường gặp.' : m.bodyFont === 'times' && m.headingFont === 'times' && ja ? 'Như bản thảo của 電子情報通信学会.' : '';
    $('#font-note').textContent = [y, ja ? 'Chữ và số Latin dùng font đứng trước, chữ Nhật dùng font đứng sau.' : ''].filter(Boolean).join(' ');
  }
  // Header and footer: null follows the layout, and is stored in the report only once edited. Each row has 3 places: left, center, right
  const defaultHeaderFooter = () => D.meta.layout === 'thesis' ? [['', '', ''], ['', '{page}', '']] : D.meta.layout === 'two-column' && D.meta.lang !== 'ja' ? [['{no}  {title}', '', '{conf}  {page}'], ['', '', '']] : [['{title}', '', '{conf}  {no}'], ['{date}', '', '{page} / {pages}']];
  let lastField = null; // the field typed in last, where the ready-made items are inserted
  function renderHeaderFooter() {
    const [d, c] = defaultHeaderFooter(), values = [D.meta.header ?? d, D.meta.footer ?? c]; $('#g-header-footer').hidden = D.meta.layout === 'isscc';
    $$('#g-header-footer input').forEach((e, i) => { if (document.activeElement !== e) e.value = values[i / 3 | 0][i % 3]; }); $('#hf-reset').hidden = !D.meta.header && !D.meta.footer;
  }
  $$('#g-header-footer input').forEach((e, i) => { e.onfocus = () => { lastField = e; }; e.oninput = ev => { ev.stopPropagation(); const h = i / 3 | 0; D.meta[h ? 'footer' : 'header'] = $$('#g-header-footer input').slice(h * 3, h * 3 + 3).map(x => x.value); $('#hf-reset').hidden = false; renderSummaries(); onChanged(); }; });
  $('#hf-items').onmousedown = e => e.preventDefault(); $('#hf-items').onclick = e => { const b = e.target.closest('button'), o = lastField || $('#g-header-footer input'); if (!b) return; o.focus(); o.setRangeText(b.dataset.k, o.selectionStart, o.selectionEnd, 'end'); o.dispatchEvent(new Event('input', { bubbles: true })); };
  $('#hf-reset').onclick = () => { D.meta.header = D.meta.footer = null; document.activeElement?.blur(); renderHeaderFooter(); renderSummaries(); onChanged(); };
  function renderSummaries() { // the values in use, shown next to the name of a folded group
    const m = D.meta, texts = { 'g-thesis': '', 'g-font': m.layout === 'isscc' ? 'Arial Narrow 12 pt' : TL.fontName(m.bodyFont), 'g-header-footer': m.header || m.footer ? 'đã sửa' : '', 'g-marks': [m.watermark, m.repeatedText, m.backgroundImage, m.copyright].filter(Boolean).join(', '), 'g-history': m.history.at(-1)?.[0] || '', 'g-external': m.internalDomains }; for (const k in texts) $(`#${k} summary small`).textContent = texts[k];
  }
  function renderInfo() {
    const f = $('#f-info'); renderCustomFonts(); renderHeaderFooter(); $('#o-watermark-style').hidden = !D.meta.watermark; $('#o-copyright').hidden = $('#b-copyright').hidden = D.meta.layout === 'isscc';
    for (const n of ['backgroundImage', 'logo']) f.elements[n].replaceChildren(el('option', { value: '', textContent: Object.keys(D.images).length ? 'Không dùng' : 'Chưa có hình nào trong tab Hình' }), ...Object.keys(D.images).map(n => el('option', { value: n, textContent: n })));
    for (const e of f.elements) if (e.name && document.activeElement !== e) { if (e.type === 'checkbox') e.checked = !!D.meta[e.name]; else e.value = D.meta[e.name] ?? ''; }
    renderSummaries(); $('#approval-names').hidden = !D.meta.approvalBox; $('#o-cover').hidden = !['one-column', 'thesis'].includes(D.meta.layout); renderFontOptions(); renderThesis();
    $('#history').replaceChildren(...D.meta.history.map((h, i) => {
      const o = (k, p, c = '') => el('input', { placeholder: p, value: h[k], className: c, oninput: e => { h[k] = e.target.value; renderSummaries(); onChanged(); } });
      return el('div', { className: 'history-row' }, o(0, 'Bản'), o(1, 'Ngày'), o(3, 'Người sửa'), iconButton('delete', 'Xoá', () => { D.meta.history.splice(i, 1); onChanged(); renderInfo(); }, 'delete'), o(2, 'Nội dung sửa', 'wide'));
    }));
  }
  // Thesis: margins are stored in mm and shown in cm. An empty field follows the default of the language
  function renderThesis() {
    const m = D.meta, thesis = m.layout === 'thesis', defaults = TL.THESIS_DEFAULTS[m.lang]; $('#g-thesis').hidden = !thesis; $('#o-approval').hidden ||= thesis; if (thesis) $('#approval-names').hidden = true;
    $$('#o-margins input').forEach((e, i) => { if (document.activeElement !== e) e.value = (m.margins || defaults.margins)[i] / 10; }); $('[name=fontPoints] option').textContent = `${defaults.fontPoints} pt, mặc định`; $('[name=lineSpacing] option').textContent = `${defaults.lineSpacing}, mặc định`;
  }
  $$('#o-margins input').forEach((e, i) => { e.oninput = ev => { ev.stopPropagation(); if (e.value === '' || !e.validity.valid) return; const margins = [...D.meta.margins || TL.THESIS_DEFAULTS[D.meta.lang].margins]; margins[i] = Math.round(e.value * 100) / 10; D.meta.margins = margins; onChanged(); }; });
  let chosen = []; // figures ticked to be placed side by side, in the order they were ticked
  const renderSideBySide = () => { const b = $('#b-side-by-side'); b.hidden = chosen.length < 2; b.textContent = `Chèn ${chosen.length} hình cạnh nhau`; };
  $('#b-side-by-side').onclick = () => { insertFigure(chosen); chosen = []; renderFigures(); };
  const usedFigures = () => Object.keys(D.images).filter(usesFigure).join('\n'); let usedBefore = '';
  function renderFigures() {
    usedBefore = usedFigures(); chosen = chosen.filter(n => D.images[n]); renderSideBySide();
    const cards = Object.keys(D.images).map(n => el('div', { className: 'card' }, el('div', { className: 'thumb' }, el('img', { src: figureURL(D.images[n]), alt: n })), el('b', { textContent: n }),
      usesFigure(n) ? null : el('small', { textContent: 'Chưa dùng trong bài' }), ...(processed.get(n)?.warnings || []).map(c => el('small', { className: 'warning', textContent: c })),
      Object.keys(D.images).length < 2 ? null : el('label', { className: 'tick', title: 'Đánh dấu từ 2 hình để chèn cạnh nhau' }, el('input', { type: 'checkbox', className: 'side-by-side', checked: chosen.includes(n), onchange: e => { chosen = chosen.filter(x => x !== n); if (e.target.checked) chosen.push(n); renderSideBySide(); } }), 'Đặt cạnh hình khác'),
      el('div', { className: 'row' }, el('button', { textContent: 'Chèn', onclick: () => insertFigure(n) }), el('button', { textContent: 'Thay', title: 'Chọn file đã sửa để thế vào hình này', onclick: () => replaceFigure(n) }), el('span', { className: 'spacer' }),
        iconButton('download', 'Tải hình gốc về máy, để sửa bằng tool vẽ', () => { const h = D.images[n], d = '.' + n.split('.').pop(); exportFile(n, { description: d.slice(1).toUpperCase(), accept: { ['image/' + (h.type === 'svg' ? 'svg+xml' : h.type)]: [d] } }, async () => new Blob([h.type === 'svg' ? h.data : b64(h.data)])); }),
        iconButton('delete', 'Xoá', async () => { if (usesFigure(n) && !await ask(`Hình ${n} đang dùng trong bài. Vẫn xoá?`, 'Xoá')) return; keepFigure(D, n); delete D.images[n]; processed.delete(n); renderFigures(); onChanged(); }, 'delete'))));
    $('#figure-list').replaceChildren(...cards);
  }
  $('#citation-style').onchange = e => { D.meta.citationStyle = e.target.value; onChanged(); };
  function renderRefs() {
    $('#o-citation').hidden = D.meta.layout === 'isscc'; $('#citation-style').value = D.meta.citationStyle;
    const g = TL.generate(D), kinds = { bib: 'Paper, sách', internal: 'Nội bộ', web: 'Web' };
    $('#ref-list').replaceChildren(...D.refs.map((r, i) => el('div', { className: 'card' }, el('b', { textContent: TL.refTitle(r) }),
      el('small', { textContent: [kinds[r.type], r.no, r.type === 'bib' ? r.fields.year : r.date, '@' + r.key].filter(Boolean).join(' · ') }), g.used.has(r.key) ? null : el('small', { textContent: 'Chưa nhắc trong bài nên chưa in' }),
      el('div', { className: 'row' }, el('button', { textContent: 'Nhắc tới', onclick: () => S.insert('@' + r.key + (D.meta.lang === 'ja' ? '[]' : ' ')) }), el('span', { className: 'spacer' }),
        iconButton('edit', 'Sửa', () => r.type === 'bib' ? openBibDialog(r) : openRefDialog(r.type, r)),
        iconButton('delete', 'Xoá', async () => { if (g.used.has(r.key) && !await ask('Tài liệu này đang được nhắc trong bài. Vẫn xoá?', 'Xoá')) return; D.refs.splice(i, 1); renderRefs(); onChanged(); }, 'delete')))));
    if (!D.refs.length) $('#ref-list').replaceChildren(el('p', { className: 'empty', textContent: 'Chưa có tài liệu nào. Paper thì dán BibTeX, còn lại chọn Nội bộ hoặc Web.' }));
  }
  function renderOutline() {
    const headings = [];
    for (const { kind, from, to } of scanSource(D.text)) if (kind === 'text') for (const m of D.text.slice(from, to).matchAll(/^([=＝]+)[ 　]*(.+)$/gm)) if (from + m.index === 0 || D.text[from + m.index - 1] === '\n') headings.push([m[1].length, m[2].replace(/<[^>]*>\s*$/, ''), from + m.index]);
    $('#outline').replaceChildren(...(headings.length ? headings.map(([c, t, v], i) => el('a', { textContent: t, className: v <= S.cursor() && !(headings[i + 1]?.[2] <= S.cursor()) ? 'current' : '', style: `padding-left:${c * 14 - 6}px`, onclick: () => S.goTo(v) })) : [el('p', { className: 'empty', textContent: 'Chưa có mục nào. Gõ = rồi dấu cách và tên mục.' })]));
  }
  const render = () => ({ info: renderInfo, figures: renderFigures, refs: renderRefs, outline: renderOutline, ai: renderAI, review: renderReview }[tab]?.());

  $('#f-info').addEventListener('input', e => {
    const x = e.target; if (!x.name) return; const oldToday = TL.today(D.meta.lang); D.meta[x.name] = x.type === 'checkbox' ? x.checked : ['fontPoints', 'lineSpacing'].includes(x.name) ? +x.value || null : x.value; if (x.name === 'layout' && x.value === 'thesis') D.meta.coverPage = D.meta.listsOfFigures = true; // every thesis has a cover
    if (x.name === 'lang' && D.meta.date === oldToday) { D.meta.date = TL.today(x.value); renderInfo(); } if (['bodyFont', 'headingFont', 'layout', 'lang'].includes(x.name)) renderInfo(); renderSummaries(); if (x.name === 'watermark') $('#o-watermark-style').hidden = !x.value; if (x.name === 'approvalBox') $('#approval-names').hidden = !x.checked; updateTitle(); onChanged();
  });
  $('#b-add-version').onclick = () => { const L = D.meta.history; L.push([`${L.length + 1}.0`, TL.today(D.meta.lang), L.length ? '' : FIRST_ENTRY[D.meta.lang], D.meta.author]); renderInfo(); onChanged(); };
  $('#b-copyright').onclick = () => { D.meta.copyright = `© {year} ${D.meta.dept ? '{dept}' : D.meta.author ? '{author}' : ''}`.trim() + '. All rights reserved.'; renderInfo(); onChanged(); };
  let timer; const afterTyping = () => { clearTimeout(timer); if (tab === 'outline' || tab === 'refs' || tab === 'ai' || tab === 'review' || tab === 'figures' && usedFigures() !== usedBefore) timer = setTimeout(render, 400); }; // the text of the report has just changed
  const cursorMoved = () => { if (tab === 'outline') renderOutline(); if (tab === 'ai') renderAI(); }; // the cursor has just moved
  return { openTab, render, renderInfo, afterTyping, cursorMoved, tab: () => tab };
}
