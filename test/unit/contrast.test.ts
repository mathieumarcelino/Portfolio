import { describe, expect, it } from 'vitest';
import { contrastRatio, readableTextColor } from '../../src/lib/contrast';

describe('contrastRatio', () => {
  it('donne les valeurs de référence WCAG', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#5352ed', '#5352ed')).toBe(1);
  });

  it('accepte la notation courte et ignore la casse', () => {
    expect(contrastRatio('#FFF', '#000')).toBeCloseTo(21, 5);
  });

  it('renvoie null pour une couleur illisible', () => {
    expect(contrastRatio('bleu', '#000000')).toBeNull();
  });
});

describe('readableTextColor', () => {
  it('garde la couleur saisie si elle atteint 4,5:1', () => {
    expect(readableTextColor('#f4de00', '#000000')).toEqual({ color: '#000000', adjusted: false });
  });

  it('remplace une couleur illisible par la plus lisible (blanc ou quasi-noir)', () => {
    // Pastille Golang : blanc sur #00ADD8 = 2,64:1
    expect(readableTextColor('#00ADD8', '#ffffff')).toEqual({ color: '#1f1f1f', adjusted: true });
    expect(readableTextColor('#1a1a40', '#333333')).toEqual({ color: '#ffffff', adjusted: true });
  });

  it('laisse passer une couleur non hexadécimale (rien à vérifier)', () => {
    expect(readableTextColor('rebeccapurple', '#ffffff')).toEqual({ color: '#ffffff', adjusted: false });
  });
});
