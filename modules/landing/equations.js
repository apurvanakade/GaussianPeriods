// The landing page's KaTeX equations. Uses the katex global, which index.html
// loads with a deferred script that runs before landing.js.
/* global katex */

export function initEquations() {
  // Definition equation
  const eqDef = `\\eta_{aH} = \\sum_{x \\in aH} \\zeta_n^x`;
  katex.render(eqDef, document.getElementById('eq-definition'));

  // Roots of unity
  const eqRoots = `\\zeta_n = e^{2\\pi i / n}, \\quad \\zeta_n^n = 1`;
  katex.render(eqRoots, document.getElementById('eq-roots'));

  // Character-based grouping
  const eqChar = `\\eta_{aH}=\\sum_{x\\in G}\\mathbf{1}_{aH}(x)\\zeta_n^x`;
  katex.render(eqChar, document.getElementById('eq-character'));

  // Minimal polynomial
  const eqMinimal = `m_{\\eta}(x)=\\prod_{\\sigma\\in G/H}\\left(x-\\sigma(\\eta)\\right)\\in\\mathbb{Z}[x]`;
  katex.render(eqMinimal, document.getElementById('eq-minimal'));

  // Coloring/Period equation
  const eqColoring = `\\eta_k = \\sum_{j \\in C_k} \\zeta_n^j = \\sum_{j \\in C_k} e^{2\\pi ij/n} \\in \\mathbb{Z}[\\zeta_n]`;
  const coloringEq = document.getElementById('eq-coloring');
  if (coloringEq) katex.render(eqColoring, coloringEq);

  // Color modulus equation
  const eqColorMod = `\\text{color}(k) = k \\bmod c`;
  const colorModEq = document.getElementById('eq-color-mod');
  if (colorModEq) katex.render(eqColorMod, colorModEq);
}
