import { describe, it, expect } from 'vitest';
import { matchCreatureSearchPtBr, resolveCreatureDisplayName } from '../srd51CreatureNamesPtBr';

describe('srd51CreatureNamesPtBr', () => {
  it('translates verified SRD 5.1 creatures and keeps originalName', () => {
    expect(resolveCreatureDisplayName('Skeleton', 'FIFTH_EDITION')).toEqual({
      displayName: 'Esqueleto',
      originalName: 'Skeleton',
    });
    expect(resolveCreatureDisplayName('Adult Red Dragon', 'FIFTH_EDITION')).toEqual({
      displayName: 'Dragão Vermelho Adulto',
      originalName: 'Adult Red Dragon',
    });
  });

  it('keeps untranslated/unique SRD creatures in original English', () => {
    expect(resolveCreatureDisplayName('Aboleth', 'FIFTH_EDITION')).toEqual({
      displayName: 'Aboleth',
      originalName: null,
    });
  });

  it('does not alter non-5E creature names', () => {
    expect(resolveCreatureDisplayName('Zumbi de Sangue', 'ordem-paranormal')).toEqual({
      displayName: 'Zumbi de Sangue',
      originalName: null,
    });
  });

  it('resolves Portuguese search queries back to English SRD terms', () => {
    expect(matchCreatureSearchPtBr('esqueleto')).toBe('Skeleton');
    expect(matchCreatureSearchPtBr('dragão vermelho')).toBe('Red Dragon');
    expect(matchCreatureSearchPtBr('xy')).toBeNull();
  });
});
