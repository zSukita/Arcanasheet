/** The registry's entry for 5E (registry.ts). */

import { GameSystem } from '@/types/gameSystem';
import { FIFTH_EDITION_NOTICE } from '@/constants/gameContentNotices';
import { FIFTH_EDITION_CONDITIONS, FIFTH_EDITION_EFFECTS } from './conditionLists';
import { STANDARD_ROLL_MODE_LABELS, THEME_TINTS, type BuiltInSystemEntry } from './entry';

export const fifthEdition: BuiltInSystemEntry = {
  kind: 'builtIn',
  id: GameSystem.FIFTH_EDITION,
  label: '5E (SRD 5.1)',
  shortLabel: '5E',
  description: 'Fantasia heroica com classes, níveis e um d20. Compatível com a quinta edição.',
  tint: THEME_TINTS.danger,
  notice: FIFTH_EDITION_NOTICE,
  starterPresets: [
    {
      value: 'blank',
      label: 'Ficha de Personagem em Branco',
      description: 'Comece com um personagem vazio de Nível 1',
    },
    {
      value: 'fighter',
      label: 'Guerreiro Nível 1 (Exemplo)',
      description: 'Um Guerreiro pré-pronto com atributos da matriz padrão',
    },
  ],
  rollModes: STANDARD_ROLL_MODE_LABELS,
  abilitiesTitle: 'Atributos',
  conditions: FIFTH_EDITION_CONDITIONS,
  effects: FIFTH_EDITION_EFFECTS,
  coneRule: 'width-equals-distance',
  diagonalRule: 'flat',
  creatureModel: 'derived',
  creatureScoreNames: {},
  creatureRollsModelled: true,
  sheetForNewCharacter: (sheet) => sheet,
};
