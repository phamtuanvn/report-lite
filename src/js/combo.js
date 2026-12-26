// Ô vừa gõ tự do vừa chọn từ danh sách có sẵn. Danh sách của trình duyệt (<datalist>) luôn lọc theo chữ đang có trong ô,
// nên chọn xong một lần thì chỉ còn thấy đúng mục đó. Ở đây danh sách luôn hiện đủ mục
export function gacChon(o, nhan) { // o: <input list=…>
  const ds = [...o.list.options].map(x => x.value), hop = document.createElement('div'), vo = document.createElement('span'), nut = document.createElement('button');
  o.removeAttribute('list'); hop.className = 'ds-chon'; hop.popover = 'auto'; vo.className = 'o-chon'; Object.assign(nut, { type: 'button', title: nhan, tabIndex: -1 }); nut.setAttribute('aria-haspopup', 'listbox');
  o.replaceWith(vo); vo.append(o, nut); document.body.append(hop); let moKhiNhan = false;
  hop.append(...ds.map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.onclick = () => { hop.hidePopover(); o.value = x; o.dispatchEvent(new Event('input', { bubbles: true })); o.focus(); }; return b; }));
  const dat = () => { // ngay dưới ô, hết chỗ thì lên trên
    const r = o.getBoundingClientRect(), c = hop.offsetHeight; hop.style.minWidth = r.width + 'px'; hop.style.left = r.left + 'px'; hop.style.top = (r.bottom + c + 4 > innerHeight && r.top > c ? r.top - c - 2 : r.bottom + 2) + 'px';
  };
  const mo = phim => {
    hop.showPopover(); dat(); for (const b of hop.children) b.classList.toggle('dang', b.textContent === o.value);
    if (phim) (hop.querySelector('.dang') || hop.firstChild).focus();
  };
  nut.onpointerdown = () => { moKhiNhan = hop.matches(':popover-open'); }; // nhấn chuột ra ngoài danh sách là nó tự đóng, nên phải nhớ trước đó đang mở hay không
  nut.onclick = () => { if (!moKhiNhan) mo(); moKhiNhan = false; };
  o.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && !e.isComposing) { e.preventDefault(); mo(true); } });
  hop.onkeydown = e => {
    const i = [...hop.children].indexOf(document.activeElement), n = ds.length, j = { ArrowDown: (i + 1) % n, ArrowUp: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (j != null) { e.preventDefault(); hop.children[j].focus(); }
  };
  const theo = () => { if (hop.matches(':popover-open')) dat(); }; addEventListener('scroll', theo, true); addEventListener('resize', theo);
}
