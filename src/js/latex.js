// LaTeX math → Typst math, enough for the equations common in engineering.
const SYMBOLS = { cdot: 'dot.op', cdots: 'dots.c', ldots: 'dots', dots: 'dots', vdots: 'dots.v', ddots: 'dots.down', times: 'times', div: 'div', pm: 'plus.minus', mp: 'minus.plus', ast: '*', star: 'star',
  leq: '<=', margins: '<=', geq: '>=', ge: '>=', neq: '!=', ne: '!=', approx: 'approx', sim: 'tilde.op', simeq: 'tilde.eq', equiv: 'equiv', propto: 'prop', ll: '<<', gg: '>>', parallel: 'parallel', perp: 'perp', mid: 'divides',
  infty: 'infinity', partial: 'partial', nabla: 'nabla', int: 'integral', iint: 'integral.double', iiint: 'integral.triple', oint: 'integral.cont', sum: 'sum', prod: 'product', to: '->', rightarrow: '->', leftarrow: '<-', Rightarrow: '=>', Leftarrow: 'arrow.l.double', leftrightarrow: '<->', Leftrightarrow: '<=>', implies: '==>', Longrightarrow: '==>', Longleftarrow: '<==', Longleftrightarrow: '<==>', triangle: 'triangle.stroked.t', iff: '<==>', mapsto: '|->', uparrow: 'arrow.t', downarrow: 'arrow.b',
  in: 'in', notin: 'in.not', subset: 'subset', subseteq: 'subset.eq', cup: 'union', cap: 'inter', forall: 'forall', exists: 'exists', emptyset: 'emptyset', angle: 'angle', degree: 'degree', circ: 'compose', prime: "'", dagger: 'dagger', ell: 'ell', hbar: 'planck', Re: 'Re', Im: 'Im', oplus: 'plus.o', otimes: 'times.o', therefore: 'therefore', because: 'because',
  langle: 'angle.l', rangle: 'angle.r', lfloor: 'floor.l', rfloor: 'floor.r', lceil: 'ceil.l', rceil: 'ceil.r', lbrace: '{', rbrace: '}', '{': '{', '}': '}', vert: '|', lvert: '|', rvert: '|', Vert: '||', lVert: '||', rVert: '||', '|': '||', lbrack: '[', rbrack: ']',
  '%': '%', '&': '&', '#': '\\#', $: '\\$', _: '\\_', ',': 'thin', ':': 'med', ';': 'thick', '!': '', ' ': 'space', quad: 'quad', qquad: 'wide', enspace: 'space.en', varepsilon: 'epsilon', epsilon: 'epsilon.alt', phi: 'phi.alt', varphi: 'phi', vartheta: 'theta.alt', varrho: 'rho.alt', varsigma: 'sigma.alt', varpi: 'pi.alt',
  gtrsim: 'gt.tilde', lesssim: 'lt.tilde', gtrapprox: 'gt.approx', lessapprox: 'lt.approx', leqslant: 'lt.eq.slant', geqslant: 'gt.eq.slant', triangleq: 'eq.delta', cong: 'tilde.equiv', approxeq: 'approx.eq', asymp: 'asymp', nparallel: 'parallel.not', varnothing: 'emptyset', bullet: 'bullet', checkmark: 'checkmark', longrightarrow: '-->', longleftarrow: '<--', neg: 'not', lnot: 'not', land: 'and', lor: 'or', setminus: 'without', supset: 'supset', bot: 'bot', top: 'top', odot: 'dot.o', ominus: 'minus.o',
  differentialD: 'dif', dd: 'dif', exponentialE: 'e', imaginaryI: 'i', imaginaryJ: 'j', omicron: 'omicron', Omega: 'Omega', mho: 'Omega.inv', square: 'square', colon: ':' };
const GREEK = 'alpha beta gamma delta zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi'.split(' ');
const FUNCTIONS = 'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp min max lim sup inf det dim gcd arg deg ker mod Pr limsup liminf'.split(' ');
const ACCENTS = { hat: 'hat', widehat: 'hat', bar: 'macron', overline: 'overline', underline: 'underline', vec: 'arrow', overrightarrow: 'arrow', dot: 'dot', ddot: 'dot.double', tilde: 'tilde', widetilde: 'tilde', check: 'caron', breve: 'breve', acute: 'acute', grave: 'grave', mathbf: 'bold', boldsymbol: 'bold', bm: 'bold', mathbb: 'bb', mathcal: 'cal', mathscr: 'scr', mathfrak: 'frak', mathsf: 'sans', mathtt: 'mono', mathit: 'italic', boxed: 'boxed', fbox: 'boxed', cancel: 'cancel' };
const TEXT_COMMANDS = new Set(['mathrm', 'text', 'textrm', 'textbf', 'textit', 'mbox', 'operatorname', 'rm', 'mathop', 'textsf', 'texttt', 'textnormal', 'mathnormal']);
const IGNORED = new Set(['displaystyle', 'textstyle', 'scriptstyle', 'limits', 'nolimits', 'nonumber', 'notag', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'Bigl', 'biggl', 'Biggl', 'bigr', 'Bigr', 'biggr', 'Biggr', 'bigm', 'Bigm', 'left.', 'placeholder', 'strut', 'hfill', 'centering']);

// \\SI{10}{\\kilo\\ohm} → kΩ. A unit already written as text is kept
const PREFIXES = { pico: 'p', nano: 'n', micro: 'µ', milli: 'm', centi: 'c', deci: 'd', kilo: 'k', mega: 'M', giga: 'G', tera: 'T', femto: 'f', per: '/' }, UNITS = { ohm: 'Ω', volt: 'V', ampere: 'A', watt: 'W', hertz: 'Hz', second: 's', meter: 'm', metre: 'm', farad: 'F', henry: 'H', kelvin: 'K', celsius: '°C', degreeCelsius: '°C', degree: '°', decibel: 'dB', gram: 'g', newton: 'N', joule: 'J', coulomb: 'C', siemens: 'S', tesla: 'T', pascal: 'Pa', percent: '%', electronvolt: 'eV', bit: 'bit', minute: 'min', hour: 'h', squared: '²', cubed: '³' };
const unitText = s => s.replace(/\\([A-Za-z]+)\s*/g, (m, x) => PREFIXES[x] != null ? '\x01' + PREFIXES[x] : UNITS[x] != null ? (/²|³/.test(UNITS[x]) ? '' : '\x01') + UNITS[x] + '\x02' : x + '\x02').replace(/\x02\x01(?!\/)/g, '·').replace(/[\x01\x02]/g, '').trim();
// \\ce{H2SO4}, \\ce{SO4^2-}, \\ce{2H2 + O2 -> 2H2O}
const chemistry = s => s.replace(/\s*(<=>|<->|->|<-)\s*|([A-Za-z]+)|(?<=[A-Za-z)\]])(\d+)|\^\{?([\d+-]+)\}?|(\d+)/g, (m, arrow, letters, sub, charge, number) => arrow ? ` ${arrow === '<=>' ? 'harpoons.rtlb' : arrow} ` : letters ? `"${letters}"` : sub ? `_${sub} ` : charge ? `^(${charge}) ` : number + ' ').replace(/ {2,}/g, ' ').replace(/ (?=[_^])/g, '').replace(/(?<=_\d+) (?=")/g, '').trim();

function tokenize(s) {
  const r = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') { const m = /^\\([a-zA-Z]+\*?|.)/s.exec(s.slice(i)); if (!m) { i++; continue; } r.push({ k: 'command', v: m[1], end: i + m[0].length }); i += m[0].length; }
    else if (/\s/.test(c)) { i++; }
    else if (c === '%') { while (i < s.length && s[i] !== '\n') i++; }
    else { const cp = String.fromCodePoint(s.codePointAt(i)); r.push({ k: '{}^_&'.includes(c) ? c : 'char', v: cp, from: i, end: i + cp.length }); i += cp.length; }
  }
  return r;
}

export function latexToTypst(source) {
  let s = source.trim().replace(/^\$\$?|\$\$?$/g, '').replace(/^\\\[|\\\]$/g, '').replace(/^\\\(|\\\)$/g, '').trim();
  s = s.replace(/\\label\{[^}]*\}/g, '');
  const tokens = tokenize(s); let i = 0; const unknown = [];
  const peek = () => tokens[i]; const quoted = x => `"${x.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  // Read {…} as it is (for \text)
  const rawGroup = () => {
    if (!peek()) return ''; if (peek().k !== '{') { const t = tokens[i++]; return t.v; }
    let depth = 1, a = tokens[i].end, b = a; i++; while (i < tokens.length && depth) { if (tokens[i].k === '{') depth++; if (tokens[i].k === '}') depth--; b = tokens[i].from ?? b; i++; }
    return s.slice(a, b).replace(/\\([ ,;:%&#_$])/g, (_, c) => ' ,;:'.includes(c) ? ' ' : c).replace(/~/g, ' ');
  };
  const hasScript = () => { if (peek()?.k !== '{' || !/^(?:mathrm|rm)$/.test(tokens[i - 1]?.v)) return false; for (let j = i + 1, d = 1; j < tokens.length && d; j++) { if (tokens[j].k === '{') d++; else if (tokens[j].k === '}') d--; else if (tokens[j].k === '^' || tokens[j].k === '_') return true; } return false; }; // \mathrm{s^{-1}}: the inside is an equation, not text
  const group = () => { // one argument
    const t = peek(); if (!t) return '';
    if (t.k === '{') { i++; const r = parseUntil(x => x.k === '}'); i++; return r; }
    if (t.k === 'char' && /\d/.test(t.v)) { i++; return t.v; } // \frac12, x^12: without braces only one digit is taken
    return atom();
  };
  const plainGroup = () => { // {GS}, {DS1}, {\mathrm{out}} → "GS"
    const j = i; if (peek()?.k !== '{') return null; i++;
    if (peek()?.k === 'command' && TEXT_COMMANDS.has(peek().v)) { i++; if (hasScript()) { i = j; return null; } const v = rawGroup(); if (peek()?.k === '}') { i++; return v; } i = j; return null; }
    let v = ''; while (peek()?.k === 'char' && /[A-Za-z0-9]/.test(peek().v)) v += tokens[i++].v;
    if (peek()?.k === '}' && v.length > 1 && /^([A-Za-z]|\d+[A-Za-z]{2})/.test(v)) { i++; return v; } i = j; return null;
  };
  const wrap = x => { x = x.trim(); return /^([A-Za-z0-9]|"[^"]*"|[\p{L}.]+)$/u.test(x) ? x : `(${x})`; };
  const script = () => { const v = plainGroup(); if (v !== null) return v.length === 1 ? v : quoted(v); return wrap(group()); };
  const escapeCommas = x => { let d = 0, q = false, r = ''; for (let j = 0; j < x.length; j++) { const c = x[j]; if (c === '"') q = !q; if (!q) { if (c === '\\') { r += c + (x[++j] ?? ''); continue; } if ('(['.includes(c)) d++; if (')]'.includes(c)) d--; if (d <= 0 && (c === ',' || c === ';')) { r += '\\' + c; continue; } } r += c; } return r; };
  const DELIMITERS = { '(': '(', ')': ')', '[': '[', ']': ']', '|': '|', '.': '', '/': '\\/', '<': 'angle.l', '>': 'angle.r' };
  const delimiter = () => { const t = tokens[i++]; if (!t) return ''; if (t.k === 'command') return SYMBOLS[t.v] ?? ''; return DELIMITERS[t.v] ?? t.v; };
  const skipSpacing = t => { const m = /^\s*\[\s*-?[\d.]+\s*(?:pt|em|ex|mm|cm|in|px|mu|pc)\s*\]/.exec(s.slice(t.end)); if (m) while (i < tokens.length && tokens[i].end <= t.end + m[0].length) i++; }; // \\[4pt] is only line spacing
  const environment = name => {
    const g = name.replace('*', ''), columns = /^(array|tabular|alignedat)$/.test(g) && peek()?.k === '{' ? rawGroup() : '', bars = [...columns.replace(/[^lcr|]/g, '').split('|').slice(0, -1).reduce((r, x) => [...r, (r.at(-1) || 0) + x.length], [])].filter((x, j, r) => x > 0 && x < columns.replace(/[^lcr]/g, '').length && r.indexOf(x) === j);
    const rows = [[]]; let cell = '';
    while (i < tokens.length) {
      const t = peek();
      if (t.k === 'command' && t.v === 'end') { i++; rawGroup(); break; }
      if (t.k === '&') { i++; rows[rows.length - 1].push(cell); cell = ''; continue; }
      if (t.k === 'command' && t.v === '\\') { i++; skipSpacing(t); rows[rows.length - 1].push(cell); cell = ''; rows.push([]); continue; }
      if (t.k === 'command' && t.v === 'hline') { i++; continue; }
      cell += ' ' + withScripts(atom());
    }
    rows[rows.length - 1].push(cell);
    const filled = rows.map(h => h.map(x => x.trim())).filter(h => h.some(x => x));
    if (/^(d|r)?cases$/.test(g)) return `cases(${filled.map(h => escapeCommas(h[0]) + (h.length > 1 ? ' quad & ' + escapeCommas(h.slice(1).join(' ')) : '')).join(', ')})`;
    const m = { pmatrix: '"("', bmatrix: '"["', vmatrix: '"|"', Vmatrix: '"||"', Bmatrix: '"{"', matrix: '#none', smallmatrix: '#none', array: '#none' }[g];
    if (m) return `mat(delim: ${m}, ${bars.length ? `augment: #${bars.length > 1 ? `(vline: (${bars.join(', ')}))` : bars[0]}, ` : ''}${filled.map(h => h.map(escapeCommas).join(', ')).join('; ')})`;
    return filled.map(h => h.join(' & ')).join(' \\\n');
  };
  function atom() {
    const t = tokens[i++]; if (!t) return '';
    if (t.k === '{') { i--; const v = group(); return /^\S*$/.test(v) ? v : v; }
    if (t.k === 'char') {
      if (t.v === '/') return '\\/'; if (t.v === '#' || t.v === '"' || t.v === '@') return '\\' + t.v; if (t.v === '~') return 'space';
      if (/[0-9.]/.test(t.v)) { let v = t.v; while (peek()?.k === 'char' && /[0-9.]/.test(peek().v)) v += tokens[i++].v; return v; }
      if (/[\u3000-\u9fff\uff00-\uffef]/.test(t.v)) { let v = t.v; while (peek()?.k === 'char' && /[\u3000-\u9fff\uff00-\uffef]/.test(peek().v)) v += tokens[i++].v; return quoted(v); }
      return t.v;
    }
    if (t.k !== 'command') return t.k === '&' ? '&' : '';
    const v = t.v;
    if (v === '\\') { skipSpacing(t); return '\\\n'; }
    if (/^(d|t|c)?frac$/.test(v)) { const a = group(), b = group(); return `(${a.trim()})/(${b.trim()})`; }
    if (v === 'binom') { const a = group(), b = group(); return `binom(${escapeCommas(a)}, ${escapeCommas(b)})`; }
    if (v === 'sqrt') { let n = null; if (peek()?.v === '[') { i++; n = parseUntil(x => x.v === ']'); i++; } const a = escapeCommas(group().trim()); return n ? `root(${escapeCommas(n.trim())}, ${a})` : `sqrt(${a})`; }
    if (v === 'left') {
      const a = delimiter(); let r = ''; while (i < tokens.length && !(peek().k === 'command' && peek().v === 'right')) r += ' ' + withScripts(atom()); i++; const b = delimiter(); r = r.trim();
      if (a === '|' && b === '|') return `abs(${escapeCommas(r)})`; if (a === '||' && b === '||') return `norm(${escapeCommas(r)})`;
      const w = (x, m) => x === '|' ? 'bar.v' : x === '||' ? 'bar.v.double' : x;
      if ((a === '(' && b === ')') || (a === '[' && b === ']') || (a === '{' && b === '}')) return `lr(${a} ${r} ${b})`;
      const escape = x => '([{'.includes(x) && x ? `\\${x}` : ')]}'.includes(x) && x ? `\\${x}` : w(x);
      return `lr(${escape(a)} ${escapeCommas(r)} ${escape(b)})`;
    }
    if (v === 'middle') { const d = delimiter(); return `mid(${d === '|' ? 'bar.v' : d})`; }
    if (v === 'begin') return environment(rawGroup());
    if (v === 'operatorname' || v === 'operatorname*') return `op(${quoted(rawGroup().trim())})`;
    if (TEXT_COMMANDS.has(v)) { if (hasScript()) return `upright(${escapeCommas(group())})`; const x = rawGroup(); return x ? quoted(x) : ''; }
    if (v === 'underbrace' || v === 'overbrace') { const a = group(); const k = v === 'underbrace' ? '_' : '^'; if (peek()?.k === k) { i++; const c = plainGroup(); return `${v}(${escapeCommas(a)}, ${c === null ? escapeCommas(group().trim()) : quoted(c)})`; } return `${v}(${escapeCommas(a)})`; }
    if (v === 'overset' || v === 'stackrel') { const a = group(), b = group(); return `attach(limits(${b}), t: ${escapeCommas(a)})`; }
    if (v === 'substack') return group();
    if (v === 'placeholder') { if (peek()?.v === '[') { parseUntil(x => x.v === ']'); i++; } if (peek()?.k === '{') rawGroup(); unknown.push('ô trống'); return 'square.stroked.dotted'; }
    if (v === 'tag' || v === 'tag*' || v === 'color') { unknown.push('\\' + v.replace('*', '')); rawGroup(); return ''; }
    if (v === 'hspace' || v === 'vspace') { rawGroup(); return ''; }
    if (/^(?:SI|qty|si|unit|num|ang)$/.test(v)) { const number = /^(?:si|unit)$/.test(v) ? '' : rawGroup().trim(), unit = v === 'num' ? '' : v === 'ang' ? '°' : unitText(rawGroup()); return [number.replace(/e([+-]?\d+)$/i, ' times 10^($1)'), unit && quoted((number && !/^°$/.test(unit) ? ' ' : '') + unit)].filter(Boolean).join(' '); }
    if (v === 'ce') return chemistry(rawGroup());
    if (v === 'not') { const a = atom().trim(); return { '=': '!=', in: 'in.not', equiv: 'equiv.not', parallel: 'parallel.not', exists: 'exists.not', subset: 'subset.not' }[a] ?? `cancel(${a})`; }
    if (v === 'xrightarrow' || v === 'xleftarrow') { const a = group().trim(); return `arrow.${v[1]}.long${a ? `^(${a})` : ''}`; }
    if (v === 'textcolor') { rawGroup(); return group(); }
    if (ACCENTS[v]) { const a = group().trim(); return `${ACCENTS[v]}(${escapeCommas(a)})`; }
    if (IGNORED.has(v)) return '';
    if (GREEK.includes(v) || FUNCTIONS.includes(v)) return v;
    if (v in SYMBOLS) return SYMBOLS[v];
    unknown.push('\\' + v); return quoted(v);
  }
  function withScripts(a) { // attach _ and ^
    let r = a; for (;;) { const t = peek(); if (t?.k === '_') { i++; r += '_' + script(); } else if (t?.k === '^') { i++; r += '^' + script(); } else if (t?.v === "'" && t.k === 'char') { i++; r += "'"; } else break; }
    return r;
  }
  function parseUntil(stop) { let r = ''; while (i < tokens.length && !stop(peek())) { const x = withScripts(atom()); if (x) r += (r ? ' ' : '') + x; } return r; }
  let r = parseUntil(() => false);
  r = r.replace(/ +/g, ' ').replace(/ ([,;)\]])/g, '$1').replace(/([(\[]) /g, '$1').replace(/^ +/gm, '').trim();
  r = r.replace(/(^|[^|])\| ((?:[^|"]|"[^"|]*")+?) \|(?!\|)/g, '$1|$2|');
  // Typst prints a space next to quoted text: mu "V" becomes "µ V". Subscripts such as _"GS" are fine, and \ "x" is a line break, so those stay
  const P = r.split(/("(?:\\.|[^"\\])*")/); for (let j = 1; j < P.length; j += 2) if (!/[_^]$/.test(P[j - 1])) { if (!/\\\s*$/.test(P[j - 1])) P[j - 1] = P[j - 1].replace(/ +$/, ''); P[j + 1] = P[j + 1].replace(/^ +/, ''); }
  r = P.join('');
  return { typst: r, unknown: [...new Set(unknown)] };
}
