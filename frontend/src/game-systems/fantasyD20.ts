// This file holds material under the ORC License, beside CozyVTT's own code under the AGPL-3.0.
// See GAME_CONTENT_NOTICES.md for the notice and credits.

/** The registry's entry for Fantasy d20 (registry.ts). */

import { GameSystem } from '@/types/gameSystem';
import { FANTASY_D20_NOTICE } from '@/constants/gameContentNotices';
import { THEME_TINTS, type BuiltInSystemEntry } from './entry';

export const fantasyD20: BuiltInSystemEntry = {
  kind: 'builtIn',
  id: GameSystem.FANTASY_D20,
  label: 'Fantasia d20 (ORC)',
  shortLabel: 'ORC d20',
  description: 'Fantasia tática com três ações por turno, graus de proficiência e quatro graus de sucesso.',
  tint: THEME_TINTS.info,
  notice: FANTASY_D20_NOTICE,
  starterPresets: [
    {
      value: 'blank',
      label: 'Ficha em Branco',
      description: 'Comece com um personagem vazio de Nível 1',
    },
    {
      value: 'fighter',
      label: 'Guerreiro Nível 1 (Exemplo)',
      description: 'Um Guerreiro Anão pré-construído',
    },
  ],
  rollModes: { normal: 'Normal', advantage: 'Fortuna', disadvantage: 'Infortúnio' },
  abilitiesTitle: 'Atributos',
  // The GM types a token's conditions: none are listed.
  conditions: [],
  effects: [],
  coneRule: 'quarter-circle',
  diagonalRule: 'alternating',
  creatureModel: 'fantasyD20',
  creatureScoreNames: {},
  creatureRollsModelled: true,
  sheetForNewCharacter: (sheet) => sheet,
};
