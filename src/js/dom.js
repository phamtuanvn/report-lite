// Small helpers that build the interface, shared by the files in src/js that touch the page
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c.filter(x => x != null)); return e; };
const NS = 'http://www.w3.org/2000/svg';
export const svgIcon = (className, inner, viewBox) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', className); if (viewBox) e.setAttribute('viewBox', viewBox); e.innerHTML = inner; return e; };
export const iconButton = (n, title, onclick, extra = '') => el('button', { type: 'button', className: 'icon-button ' + extra, title, onclick }, svgIcon('i', `<use href="#i-${n}"/>`)); // the icons are declared in index.html

let toastTimer;
export const toast = (s, duration = 3200) => { const t = $('#toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), duration); };
// Offer to do something without blocking the person who is typing: a small bar with one button that hides itself after 20 seconds
let offerTimer;
export const offer = (text, button, action) => { const h = $('#offer'), hide = () => { h.hidden = true; }; $('#offer-text').textContent = text; const b = $('#offer-do'); b.textContent = button; b.onclick = () => { hide(); action(); }; $('#offer-dismiss').onclick = hide; h.hidden = false; clearTimeout(offerTimer); offerTimer = setTimeout(hide, 20000); };
// Ask a question: returns true, false, or 'other' for the third button. safe: nothing can be lost, so the action button has the focus; otherwise Cancel has it, and an accidental Enter does no harm
export const ask = (text, yes = 'Đồng ý', { safe = false, other = '' } = {}) => new Promise(r => {
  const h = $('#dlg-ask'), yesButton = $('#ask-yes'), otherButton = $('#ask-other'); $('#ask-text').textContent = text; yesButton.textContent = yes; yesButton.className = safe ? 'primary' : 'danger'; otherButton.textContent = other; otherButton.hidden = !other; let answer = false;
  yesButton.onclick = () => { answer = true; h.close(); }; otherButton.onclick = () => { answer = 'other'; h.close(); }; $('#ask-no').onclick = () => h.close(); h.onclose = () => r(answer); h.showModal(); (safe ? yesButton : $('#ask-no')).focus();
});
