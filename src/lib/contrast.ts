// Contraste des couleurs (WCAG 2.2) : texte lisible sur une couleur de fond
// choisie dans Strapi (pastilles de langages des projets).

const AA_NORMAL_TEXT = 4.5;
const LIGHT = '#ffffff';
const DARK = '#1f1f1f';

function parseHex(color: string): [number, number, number] | null {
  let hex = color.trim().replace(/^#/, '');
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** Rapport de contraste entre deux couleurs hexadécimales (1 à 21), ou null si illisible. */
export function contrastRatio(a: string, b: string): number | null {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return null;
  const [hi, lo] = [luminance(ca), luminance(cb)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Couleur de texte à utiliser sur `background` : `preferred` si son contraste
 * atteint le niveau AA (4,5:1), sinon blanc ou quasi-noir, le plus lisible.
 */
export function readableTextColor(background: string, preferred: string): { color: string; adjusted: boolean } {
  const ratio = contrastRatio(background, preferred);
  if (ratio === null || ratio >= AA_NORMAL_TEXT) return { color: preferred, adjusted: false };
  const light = contrastRatio(background, LIGHT) ?? 0;
  const dark = contrastRatio(background, DARK) ?? 0;
  return { color: light >= dark ? LIGHT : DARK, adjusted: true };
}
