/**
 * The registry's entry for no game system (registry.ts): a Flexible sheet,
 * and a campaign that plays by no system's rules.
 */

import { GameSystem } from '@/types/gameSystem';
import type { NoSystemEntry } from './entry';

export const noSystem: NoSystemEntry = {
  kind: 'none',
  id: null,
  label: 'Flexível',
  shortLabel: 'Flexível',
  description: null,
  tint: null,
  notice: null,
  // Create New Character lists starting sheets only once a system is chosen,
  // and asks for the blank one otherwise.
  starterPresets: [
    {
      value: 'blank',
      label: 'Personagem em Branco',
      description: 'Começar com uma ficha de personagem flexível vazia',
    },
    {
      value: 'basic',
      label: 'Modelo Básico',
      description: 'Seções de Atributos, Perícias, Inventário e Antecedente',
    },
  ],
  rollModes: null,
  abilitiesTitle: 'Habilidades',
  conditions: [],
  effects: [],
  coneRule: 'width-equals-distance',
  diagonalRule: null,
  creatureModel: 'derived',
  creatureScoreNames: {},
  creatureRollsModelled: false,
  creatureSystem: GameSystem.FIFTH_EDITION,
  sheetForNewCharacter: (sheet) => sheet,
};
