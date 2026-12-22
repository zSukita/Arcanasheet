// This file holds material under the ORC License, beside CozyVTT's own code under the AGPL-3.0.
// See GAME_CONTENT_NOTICES.md for the notice and credits.

/** The registry's entry for Horror d100 (registry.ts). */

import { GameSystem } from '@/types/gameSystem';
import { HORROR_D100_NOTICE } from '@/constants/gameContentNotices';
import { HORROR_D100_CONDITION_LABELS } from './conditionLists';
import { THEME_TINTS, type BuiltInSystemEntry } from './entry';

/**
 * A template's sheet without the record of its own conversion. A template an
 * older version stored carries one: those are the template's old values, so
 * a character made from it does not take them.
 */
function withoutConversionRecord(sheet: unknown): unknown {
  if (typeof sheet !== 'object' || sheet === null || !('converted' in sheet)) return sheet;
  const { converted: _templates, ...rest } = sheet;
  return rest;
}

export const horrorD100: BuiltInSystemEntry = {
  kind: 'builtIn',
  id: GameSystem.HORROR_D100,
  label: 'Horror d100',
  shortLabel: 'd100',
  description: 'Horror investigativo com dados percentuais, Sanidade e Sorte.',
  tint: THEME_TINTS.success,
  notice: HORROR_D100_NOTICE,
  starterPresets: [
    {
      value: 'blank',
      label: 'Ficha em Branco',
      description: 'Comece com um personagem vazio',
    },
    {
      value: 'privateinvestigator',
      label: 'Detetive Particular (Exemplo)',
      description: 'Um detetive experiente pronto para desvendar mistérios',
    },
  ],
  // A roll is always one d100, so no roll mode is offered.
  rollModes: null,
  abilitiesTitle: 'Características',
  conditions: HORROR_D100_CONDITION_LABELS,
  effects: [],
  coneRule: 'width-equals-distance',
  diagonalRule: null,
  creatureModel: 'printed',
  // A creature keeps its characteristics in the six score slots: POW in
  // Wisdom's, and CHA in Charisma's, which the slot's own name gives.
  creatureScoreNames: { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'POD', cha: 'CAR' },
  // A stat block's characteristics and skills give its 1d100 rolls (creatureRolls.ts).
  creatureRollsModelled: true,
  sheetForNewCharacter: withoutConversionRecord,
};
