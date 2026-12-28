// LaTeX math → Typst math, đủ cho công thức kỹ thuật thường gặp.
const KH = { cdot: 'dot.op', cdots: 'dots.c', ldots: 'dots', dots: 'dots', vdots: 'dots.v', ddots: 'dots.down', times: 'times', div: 'div', pm: 'plus.minus', mp: 'minus.plus', ast: '*', star: 'star',
  leq: '<=', le: '<=', geq: '>=', ge: '>=', neq: '!=', ne: '!=', approx: 'approx', sim: 'tilde.op', simeq: 'tilde.eq', equiv: 'equiv', propto: 'prop', ll: '<<', gg: '>>', parallel: 'parallel', perp: 'perp', mid: 'divides',
  infty: 'infinity', partial: 'partial', nabla: 'nabla', int: 'integral', iint: 'integral.double', iiint: 'integral.triple', oint: 'integral.cont', sum: 'sum', prod: 'product', to: '->', rightarrow: '->', leftarrow: '<-', Rightarrow: '=>', Leftarrow: 'arrow.l.double', leftrightarrow: '<->', Leftrightarrow: '<=>', implies: '==>', Longrightarrow: '==>', Longleftarrow: '<==', Longleftrightarrow: '<==>', triangle: 'triangle.stroked.t', iff: '<==>', mapsto: '|->', uparrow: 'arrow.t', downarrow: 'arrow.b',
  in: 'in', notin: 'in.not', subset: 'subset', subseteq: 'subset.eq', cup: 'union', cap: 'inter', forall: 'forall', exists: 'exists', emptyset: 'emptyset', angle: 'angle', degree: 'degree', circ: 'compose', prime: "'", dagger: 'dagger', ell: 'ell', hbar: 'planck', Re: 'Re', Im: 'Im', oplus: 'plus.o', otimes: 'times.o', therefore: 'therefore', because: 'because',
  langle: 'angle.l', rangle: 'angle.r', lfloor: 'floor.l', rfloor: 'floor.r', lceil: 'ceil.l', rceil: 'ceil.r', lbrace: '{', rbrace: '}', '{': '{', '}': '}', vert: '|', lvert: '|', rvert: '|', Vert: '||', lVert: '||', rVert: '||', '|': '||', lbrack: '[', rbrack: ']',
  '%': '%', '&': '&', '#': '\\#', $: '\\$', _: '\\_', ',': 'thin', ':': 'med', ';': 'thick', '!': '', ' ': 'space', quad: 'quad', qquad: 'wide', enspace: 'space.en', varepsilon: 'epsilon', epsilon: 'epsilon.alt', phi: 'phi.alt', varphi: 'phi', vartheta: 'theta.alt', varrho: 'rho.alt', varsigma: 'sigma.alt', varpi: 'pi.alt',
  gtrsim: 'gt.tilde', lesssim: 'lt.tilde', gtrapprox: 'gt.approx', lessapprox: 'lt.approx', leqslant: 'lt.eq.slant', geqslant: 'gt.eq.slant', triangleq: 'eq.delta', cong: 'tilde.equiv', approxeq: 'approx.eq', asymp: 'asymp', nparallel: 'parallel.not', varnothing: 'emptyset', bullet: 'bullet', checkmark: 'checkmark', longrightarrow: '-->', longleftarrow: '<--', neg: 'not', lnot: 'not', land: 'and', lor: 'or', setminus: 'without', supset: 'supset', bot: 'bot', top: 'top', odot: 'dot.o', ominus: 'minus.o',
  differentialD: 'dif', dd: 'dif', exponentialE: 'e', imaginaryI: 'i', imaginaryJ: 'j', omicron: 'omicron', Omega: 'Omega', mho: 'Omega.inv', square: 'square', colon: ':' };
const HY = 'alpha beta gamma delta zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi'.split(' ');
const HAM = 'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp min max lim sup inf det dim gcd arg deg ker mod Pr limsup liminf'.split(' ');
const DAU = { hat: 'hat', widehat: 'hat', bar: 'macron', overline: 'overline', underline: 'underline', vec: 'arrow', overrightarrow: 'arrow', dot: 'dot', ddot: 'dot.double', tilde: 'tilde', widetilde: 'tilde', check: 'caron', breve: 'breve', acute: 'acute', grave: 'grave', mathbf: 'bold', boldsymbol: 'bold', bm: 'bold', mathbb: 'bb', mathcal: 'cal', mathscr: 'scr', mathfrak: 'frak', mathsf: 'sans', mathtt: 'mono', mathit: 'italic', boxed: 'boxed', fbox: 'boxed', cancel: 'cancel' };
const CHU = new Set(['mathrm', 'text', 'textrm', 'textbf', 'textit', 'mbox', 'operatorname', 'rm', 'mathop', 'textsf', 'texttt', 'textnormal', 'mathnormal']);
const BO = new Set(['displaystyle', 'textstyle', 'scriptstyle', 'limits', 'nolimits', 'nonumber', 'notag', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'Bigl', 'biggl', 'Biggl', 'bigr', 'Bigr', 'biggr', 'Biggr', 'bigm', 'Bigm', 'left.', 'placeholder', 'strut', 'hfill', 'centering']);

// \\SI{10}{\\kilo\\ohm} → kΩ. Đơn vị viết sẵn bằng chữ thì giữ nguyên
const TIEN = { pico: 'p', nano: 'n', micro: 'µ', milli: 'm', centi: 'c', deci: 'd', kilo: 'k', mega: 'M', giga: 'G', tera: 'T', femto: 'f', per: '/' }, DON = { ohm: 'Ω', volt: 'V', ampere: 'A', watt: 'W', hertz: 'Hz', second: 's', meter: 'm', metre: 'm', farad: 'F', henry: 'H', kelvin: 'K', celsius: '°C', degreeCelsius: '°C', degree: '°', decibel: 'dB', gram: 'g', newton: 'N', joule: 'J', coulomb: 'C', siemens: 'S', tesla: 'T', pascal: 'Pa', percent: '%', electronvolt: 'eV', bit: 'bit', minute: 'min', hour: 'h', squared: '²', cubed: '³' };
const donVi = s => s.replace(/\\([A-Za-z]+)\s*/g, (m, x) => TIEN[x] != null ? '\x01' + TIEN[x] : DON[x] != null ? (/²|³/.test(DON[x]) ? '' : '\x01') + DON[x] + '\x02' : x + '\x02').replace(/\x02\x01(?!\/)/g, '·').replace(/[\x01\x02]/g, '').trim();
// \\ce{H2SO4}, \\ce{SO4^2-}, \\ce{2H2 + O2 -> 2H2O}
const hoaHoc = s => s.replace(/\s*(<=>|<->|->|<-)\s*|([A-Za-z]+)|(?<=[A-Za-z)\]])(\d+)|\^\{?([\d+-]+)\}?|(\d+)/g, (m, mui, chu, chiSo, mu, so) => mui ? ` ${mui === '<=>' ? 'harpoons.rtlb' : mui} ` : chu ? `"${chu}"` : chiSo ? `_${chiSo} ` : mu ? `^(${mu}) ` : so + ' ').replace(/ {2,}/g, ' ').replace(/ (?=[_^])/g, '').replace(/(?<=_\d+) (?=")/g, '').trim();

function token(s) {
  const r = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') { const m = /^\\([a-zA-Z]+\*?|.)/s.exec(s.slice(i)); if (!m) { i++; continue; } r.push({ k: 'lenh', v: m[1], sau: i + m[0].length }); i += m[0].length; }
    else if (/\s/.test(c)) { i++; }
    else if (c === '%') { while (i < s.length && s[i] !== '\n') i++; }
    else { const cp = String.fromCodePoint(s.codePointAt(i)); r.push({ k: '{}^_&'.includes(c) ? c : 'ky', v: cp, tu: i, sau: i + cp.length }); i += cp.length; }
  }
  return r;
}

export function latexSangTypst(nguon) {
  let s = nguon.trim().replace(/^\$\$?|\$\$?$/g, '').replace(/^\\\[|\\\]$/g, '').replace(/^\\\(|\\\)$/g, '').trim();
  s = s.replace(/\\label\{[^}]*\}/g, '');
  const T = token(s); let i = 0; const la = [];
  const xem = () => T[i]; const chuoi = x => `"${x.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  // Đọc {…} nguyên văn (cho \text)
  const vanban = () => {
    if (!xem()) return ''; if (xem().k !== '{') { const t = T[i++]; return t.v; }
    let sau = 1, a = T[i].sau, b = a; i++; while (i < T.length && sau) { if (T[i].k === '{') sau++; if (T[i].k === '}') sau--; b = T[i].tu ?? b; i++; }
    return s.slice(a, b).replace(/\\([ ,;:%&#_$])/g, (_, c) => ' ,;:'.includes(c) ? ' ' : c).replace(/~/g, ' ');
  };
  const coMu = () => { if (xem()?.k !== '{' || !/^(?:mathrm|rm)$/.test(T[i - 1]?.v)) return false; for (let j = i + 1, d = 1; j < T.length && d; j++) { if (T[j].k === '{') d++; else if (T[j].k === '}') d--; else if (T[j].k === '^' || T[j].k === '_') return true; } return false; }; // \mathrm{s^{-1}}: bên trong là công thức, không phải chữ
  const nhom = () => { // một đối số
    const t = xem(); if (!t) return '';
    if (t.k === '{') { i++; const r = day(x => x.k === '}'); i++; return r; }
    if (t.k === 'ky' && /\d/.test(t.v)) { i++; return t.v; } // \frac12, x^12: không có ngoặc thì chỉ lấy một chữ số
    return nguyen();
  };
  const chuThuan = () => { // {GS}, {DS1}, {\mathrm{out}} → "GS"
    const j = i; if (xem()?.k !== '{') return null; i++;
    if (xem()?.k === 'lenh' && CHU.has(xem().v)) { i++; if (coMu()) { i = j; return null; } const v = vanban(); if (xem()?.k === '}') { i++; return v; } i = j; return null; }
    let v = ''; while (xem()?.k === 'ky' && /[A-Za-z0-9]/.test(xem().v)) v += T[i++].v;
    if (xem()?.k === '}' && v.length > 1 && /^([A-Za-z]|\d+[A-Za-z]{2})/.test(v)) { i++; return v; } i = j; return null;
  };
  const kep = x => { x = x.trim(); return /^([A-Za-z0-9]|"[^"]*"|[\p{L}.]+)$/u.test(x) ? x : `(${x})`; };
  const chiSo = () => { const v = chuThuan(); if (v !== null) return v.length === 1 ? v : chuoi(v); return kep(nhom()); };
  const phay = x => { let d = 0, q = false, r = ''; for (let j = 0; j < x.length; j++) { const c = x[j]; if (c === '"') q = !q; if (!q) { if (c === '\\') { r += c + (x[++j] ?? ''); continue; } if ('(['.includes(c)) d++; if (')]'.includes(c)) d--; if (d <= 0 && (c === ',' || c === ';')) { r += '\\' + c; continue; } } r += c; } return r; };
  const NGOAC = { '(': '(', ')': ')', '[': '[', ']': ']', '|': '|', '.': '', '/': '\\/', '<': 'angle.l', '>': 'angle.r' };
  const dauNgoac = () => { const t = T[i++]; if (!t) return ''; if (t.k === 'lenh') return KH[t.v] ?? ''; return NGOAC[t.v] ?? t.v; };
  const boKhoang = t => { const m = /^\s*\[\s*-?[\d.]+\s*(?:pt|em|ex|mm|cm|in|px|mu|pc)\s*\]/.exec(s.slice(t.sau)); if (m) while (i < T.length && T[i].sau <= t.sau + m[0].length) i++; }; // \\[4pt] chỉ là khoảng cách dòng
  const moiTruong = ten => {
    const g = ten.replace('*', ''), cot = /^(array|tabular|alignedat)$/.test(g) && xem()?.k === '{' ? vanban() : '', vach = [...cot.replace(/[^lcr|]/g, '').split('|').slice(0, -1).reduce((r, x) => [...r, (r.at(-1) || 0) + x.length], [])].filter((x, j, r) => x > 0 && x < cot.replace(/[^lcr]/g, '').length && r.indexOf(x) === j);
    const hang = [[]]; let o = '';
    while (i < T.length) {
      const t = xem();
      if (t.k === 'lenh' && t.v === 'end') { i++; vanban(); break; }
      if (t.k === '&') { i++; hang[hang.length - 1].push(o); o = ''; continue; }
      if (t.k === 'lenh' && t.v === '\\') { i++; boKhoang(t); hang[hang.length - 1].push(o); o = ''; hang.push([]); continue; }
      if (t.k === 'lenh' && t.v === 'hline') { i++; continue; }
      o += ' ' + kemMu(nguyen());
    }
    hang[hang.length - 1].push(o);
    const H = hang.map(h => h.map(x => x.trim())).filter(h => h.some(x => x));
    if (/^(d|r)?cases$/.test(g)) return `cases(${H.map(h => phay(h[0]) + (h.length > 1 ? ' quad & ' + phay(h.slice(1).join(' ')) : '')).join(', ')})`;
    const m = { pmatrix: '"("', bmatrix: '"["', vmatrix: '"|"', Vmatrix: '"||"', Bmatrix: '"{"', matrix: '#none', smallmatrix: '#none', array: '#none' }[g];
    if (m) return `mat(delim: ${m}, ${vach.length ? `augment: #${vach.length > 1 ? `(vline: (${vach.join(', ')}))` : vach[0]}, ` : ''}${H.map(h => h.map(phay).join(', ')).join('; ')})`;
    return H.map(h => h.join(' & ')).join(' \\\n');
  };
  function nguyen() {
    const t = T[i++]; if (!t) return '';
    if (t.k === '{') { i--; const v = nhom(); return /^\S*$/.test(v) ? v : v; }
    if (t.k === 'ky') {
      if (t.v === '/') return '\\/'; if (t.v === '#' || t.v === '"' || t.v === '@') return '\\' + t.v; if (t.v === '~') return 'space';
      if (/[0-9.]/.test(t.v)) { let v = t.v; while (xem()?.k === 'ky' && /[0-9.]/.test(xem().v)) v += T[i++].v; return v; }
      if (/[\u3000-\u9fff\uff00-\uffef]/.test(t.v)) { let v = t.v; while (xem()?.k === 'ky' && /[\u3000-\u9fff\uff00-\uffef]/.test(xem().v)) v += T[i++].v; return chuoi(v); }
      return t.v;
    }
    if (t.k !== 'lenh') return t.k === '&' ? '&' : '';
    const v = t.v;
    if (v === '\\') { boKhoang(t); return '\\\n'; }
    if (/^(d|t|c)?frac$/.test(v)) { const a = nhom(), b = nhom(); return `(${a.trim()})/(${b.trim()})`; }
    if (v === 'binom') { const a = nhom(), b = nhom(); return `binom(${phay(a)}, ${phay(b)})`; }
    if (v === 'sqrt') { let n = null; if (xem()?.v === '[') { i++; n = day(x => x.v === ']'); i++; } const a = phay(nhom().trim()); return n ? `root(${phay(n.trim())}, ${a})` : `sqrt(${a})`; }
    if (v === 'left') {
      const a = dauNgoac(); let r = ''; while (i < T.length && !(xem().k === 'lenh' && xem().v === 'right')) r += ' ' + kemMu(nguyen()); i++; const b = dauNgoac(); r = r.trim();
      if (a === '|' && b === '|') return `abs(${phay(r)})`; if (a === '||' && b === '||') return `norm(${phay(r)})`;
      const w = (x, m) => x === '|' ? 'bar.v' : x === '||' ? 'bar.v.double' : x;
      if ((a === '(' && b === ')') || (a === '[' && b === ']') || (a === '{' && b === '}')) return `lr(${a} ${r} ${b})`;
      const thoat = x => '([{'.includes(x) && x ? `\\${x}` : ')]}'.includes(x) && x ? `\\${x}` : w(x);
      return `lr(${thoat(a)} ${phay(r)} ${thoat(b)})`;
    }
    if (v === 'middle') { const d = dauNgoac(); return `mid(${d === '|' ? 'bar.v' : d})`; }
    if (v === 'begin') return moiTruong(vanban());
    if (v === 'operatorname' || v === 'operatorname*') return `op(${chuoi(vanban().trim())})`;
    if (CHU.has(v)) { if (coMu()) return `upright(${phay(nhom())})`; const x = vanban(); return x ? chuoi(x) : ''; }
    if (v === 'underbrace' || v === 'overbrace') { const a = nhom(); const k = v === 'underbrace' ? '_' : '^'; if (xem()?.k === k) { i++; const c = chuThuan(); return `${v}(${phay(a)}, ${c === null ? phay(nhom().trim()) : chuoi(c)})`; } return `${v}(${phay(a)})`; }
    if (v === 'overset' || v === 'stackrel') { const a = nhom(), b = nhom(); return `attach(limits(${b}), t: ${phay(a)})`; }
    if (v === 'substack') return nhom();
    if (v === 'placeholder') { if (xem()?.v === '[') { day(x => x.v === ']'); i++; } if (xem()?.k === '{') vanban(); la.push('ô trống'); return 'square.stroked.dotted'; }
    if (v === 'tag' || v === 'tag*' || v === 'color') { la.push('\\' + v.replace('*', '')); vanban(); return ''; }
    if (v === 'hspace' || v === 'vspace') { vanban(); return ''; }
    if (/^(?:SI|qty|si|unit|num|ang)$/.test(v)) { const so = /^(?:si|unit)$/.test(v) ? '' : vanban().trim(), dv = v === 'num' ? '' : v === 'ang' ? '°' : donVi(vanban()); return [so.replace(/e([+-]?\d+)$/i, ' times 10^($1)'), dv && chuoi((so && !/^°$/.test(dv) ? ' ' : '') + dv)].filter(Boolean).join(' '); }
    if (v === 'ce') return hoaHoc(vanban());
    if (v === 'not') { const a = nguyen().trim(); return { '=': '!=', in: 'in.not', equiv: 'equiv.not', parallel: 'parallel.not', exists: 'exists.not', subset: 'subset.not' }[a] ?? `cancel(${a})`; }
    if (v === 'xrightarrow' || v === 'xleftarrow') { const a = nhom().trim(); return `arrow.${v[1]}.long${a ? `^(${a})` : ''}`; }
    if (v === 'textcolor') { vanban(); return nhom(); }
    if (DAU[v]) { const a = nhom().trim(); return `${DAU[v]}(${phay(a)})`; }
    if (BO.has(v)) return '';
    if (HY.includes(v) || HAM.includes(v)) return v;
    if (v in KH) return KH[v];
    la.push('\\' + v); return chuoi(v);
  }
  function kemMu(a) { // gắn _ và ^
    let r = a; for (;;) { const t = xem(); if (t?.k === '_') { i++; r += '_' + chiSo(); } else if (t?.k === '^') { i++; r += '^' + chiSo(); } else if (t?.v === "'" && t.k === 'ky') { i++; r += "'"; } else break; }
    return r;
  }
  function day(dung) { let r = ''; while (i < T.length && !dung(xem())) { const x = kemMu(nguyen()); if (x) r += (r ? ' ' : '') + x; } return r; }
  let r = day(() => false);
  r = r.replace(/ +/g, ' ').replace(/ ([,;)\]])/g, '$1').replace(/([(\[]) /g, '$1').replace(/^ +/gm, '').trim();
  r = r.replace(/(^|[^|])\| ((?:[^|"]|"[^"|]*")+?) \|(?!\|)/g, '$1|$2|');
  // Typst in ra khoảng trắng đứng cạnh chữ trong ngoặc kép: mu "V" thành "µ V". Chỉ số như _"GS" thì không, còn \ "x" là xuống dòng nên giữ
  const P = r.split(/("(?:\\.|[^"\\])*")/); for (let j = 1; j < P.length; j += 2) if (!/[_^]$/.test(P[j - 1])) { if (!/\\\s*$/.test(P[j - 1])) P[j - 1] = P[j - 1].replace(/ +$/, ''); P[j + 1] = P[j + 1].replace(/^ +/, ''); }
  r = P.join('');
  return { typst: r, la: [...new Set(la)] };
}
