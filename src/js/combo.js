// A field where you can type freely or pick from a list. The browser's own list (<datalist>) always filters by the text already in the field,
// so after one choice only that entry is left. This list always shows every entry
export function attachCombo(input, label) { // input: <input list=…>
  const values = [...input.list.options].map(x => x.value), list = document.createElement('div'), wrapper = document.createElement('span'), button = document.createElement('button');
  input.removeAttribute('list'); list.className = 'combo-list'; list.popover = 'auto'; wrapper.className = 'combo'; Object.assign(button, { type: 'button', title: label, tabIndex: -1 }); button.setAttribute('aria-haspopup', 'listbox');
  input.replaceWith(wrapper); wrapper.append(input, button); document.body.append(list); let wasOpen = false;
  list.append(...values.map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.onclick = () => { list.hidePopover(); input.value = x; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); }; return b; }));
  const place = () => { // right below the field, or above it when there is no room
    const r = input.getBoundingClientRect(), c = list.offsetHeight; list.style.minWidth = r.width + 'px'; list.style.left = r.left + 'px'; list.style.top = (r.bottom + c + 4 > innerHeight && r.top > c ? r.top - c - 2 : r.bottom + 2) + 'px';
  };
  const open = byKeyboard => {
    list.showPopover(); place(); for (const b of list.children) b.classList.toggle('selected', b.textContent === input.value);
    if (byKeyboard) (list.querySelector('.selected') || list.firstChild).focus();
  };
  button.onpointerdown = () => { wasOpen = list.matches(':popover-open'); }; // pressing outside the list closes it by itself, so whether it was open must be remembered first
  button.onclick = () => { if (!wasOpen) open(); wasOpen = false; };
  input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && !e.isComposing) { e.preventDefault(); open(true); } });
  list.onkeydown = e => {
    const i = [...list.children].indexOf(document.activeElement), n = values.length, j = { ArrowDown: (i + 1) % n, ArrowUp: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (j != null) { e.preventDefault(); list.children[j].focus(); }
  };
  const follow = () => { if (list.matches(':popover-open')) place(); }; addEventListener('scroll', follow, true); addEventListener('resize', follow);
}
