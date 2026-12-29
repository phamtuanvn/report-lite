// Math symbols: [Typst, shown as, LaTeX name or other search words]
export const MATH_SYMBOLS = [
  ['alpha', 'α'], ['beta', 'β'], ['gamma', 'γ'], ['delta', 'δ'], ['epsilon', 'ε', 'varepsilon'], ['zeta', 'ζ'], ['eta', 'η'], ['theta', 'θ'], ['kappa', 'κ'], ['lambda', 'λ'], ['mu', 'μ'], ['nu', 'ν'], ['xi', 'ξ'], ['pi', 'π'], ['rho', 'ρ'], ['sigma', 'σ'], ['tau', 'τ'], ['phi', 'φ', 'varphi'], ['phi.alt', 'ϕ', 'phi'], ['chi', 'χ'], ['psi', 'ψ'], ['omega', 'ω'],
  ['Gamma', 'Γ'], ['Delta', 'Δ'], ['Theta', 'Θ'], ['Lambda', 'Λ'], ['Sigma', 'Σ'], ['Phi', 'Φ'], ['Psi', 'Ψ'], ['Omega', 'Ω', 'ohm'],
  ['times', '×'], ['dot.op', '·', 'cdot'], ['plus.minus', '±', 'pm'], ['approx', '≈'], ['<=', '≤', 'leq le'], ['>=', '≥', 'geq ge'], ['!=', '≠', 'neq ne'], ['<<', '≪', 'll'], ['>>', '≫', 'gg'], ['prop', '∝', 'propto'], ['equiv', '≡'], ['tilde.op', '∼', 'sim'], ['infinity', '∞', 'infty'], ['partial', '∂'], ['nabla', '∇'], ['parallel', '∥', 'song song'], ['->', '→', 'to rightarrow'], ['=>', '⇒', 'Rightarrow'], ['degree', '°'], ['angle', '∠'], ['dots.c', '⋯', 'cdots'], ['quad', '␣', 'khoảng trắng'], ['thin', '␣', 'khoảng trắng nhỏ'],
];
// Templates with blanks: [label, shown as, inserted text (CodeMirror snippet), other search words]
export const MATH_TEMPLATES = [
  ['frac', 'a/b', '(${tử})/(${mẫu})', 'phân số'], ['sqrt', '√', 'sqrt(${x})', 'căn'], ['root', 'ⁿ√', 'root(${n}, ${x})'], ['sum', '∑', 'sum_(${k = 0})^(${N - 1}) ', 'tổng'], ['integral', '∫', 'integral_(${0})^(${T}) ${f (t)} dif ${t}', 'int tích phân'], ['product', '∏', 'product_(${k})^(${N}) ', 'prod'], ['lim', 'lim', 'lim_(${x -> 0}) ', 'giới hạn'],
  ['overline', 'x̄', 'overline(${x})', 'trung bình bar'], ['hat', 'x̂', 'hat(${x})'], ['tilde', 'x̃', 'tilde(${x})'], ['arrow', 'x⃗', 'arrow(${x})', 'vec vector'], ['dot', 'ẋ', 'dot(${x})', 'đạo hàm theo thời gian'],
  ['abs', '|x|', 'abs(${x})', 'left| trị tuyệt đối'], ['norm', '‖x‖', 'norm(${x})'], ['cases', '{', 'cases(${a} quad & ${x > 0}, ${b} quad & ${x <= 0})', 'hệ'], ['mat', '[ ]', 'mat(${a}, ${b}; ${c}, ${d})', 'pmatrix ma trận'], ['tai-diem', '∂|', 'lr((partial ${I_D})/(partial ${V_"GS"}) bar.v)_(${V_"DS"})', 'đạo hàm tại điểm làm việc eval'], ['log', 'log', 'log_10 (${x})'], ['text', '“ ”', '"${chữ}"', 'mathrm chữ thường'],
];
// Sample equations for the equation dialog (in LaTeX, because the visual editor reads LaTeX)
export const SAMPLE_EQUATIONS = [
  ['Phân số', '\\frac{a}{b}'], ['Căn', '\\sqrt{x}'], ['Tổng', '\\sum_{k=0}^{N-1}x_k'], ['Tích phân', '\\int_0^T v(t)\\,dt'], ['Trung bình', '\\overline{v_n^2}'], ['|H(jω)|', '\\left|H(j\\omega)\\right|'], ['Tại điểm làm việc', '\\left.\\frac{\\partial I_D}{\\partial V_{GS}}\\right|_{V_{DS}}'], ['Hệ', '\\begin{cases}a & x>0\\\\ b & x\\le 0\\end{cases}'], ['Ma trận', '\\begin{pmatrix}a & b\\\\ c & d\\end{pmatrix}'],
  ['Dòng MOS', 'I_D=\\frac{1}{2}\\mu_n C_{ox}\\frac{W}{L}(V_{GS}-V_{TH})^2(1+\\lambda V_{DS})'], ['gm/ID', '\\frac{g_m}{I_D}=\\frac{2}{V_{GS}-V_{TH}}'], ['Nhiễu nhiệt', '\\overline{v_n^2}=\\frac{4kT\\gamma}{g_m}\\Delta f'], ['kT/C', '\\overline{v_n^2}=\\frac{kT}{C}'], ['GBW', '\\omega_u=\\frac{g_m}{C_C}'], ['SNDR', '\\mathrm{SNDR}=10\\log_{10}\\frac{P_s}{P_n+P_d}'], ['ENOB', '\\mathrm{ENOB}=\\frac{\\mathrm{SNDR}-1.76}{6.02}'], ['Phase noise', 'L(\\Delta f)=10\\log_{10}\\frac{S_\\phi(\\Delta f)}{2}'], ['Vòng kín', '\\frac{V_{out}}{V_{in}}=\\frac{A(s)}{1+\\beta A(s)}'],
];
