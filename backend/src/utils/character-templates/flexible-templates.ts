/**
 * Flexible Character Templates
 * Templates for flexible, system-agnostic characters
 */

import { randomUUID } from 'crypto';
import type { FlexibleCharacterTemplate } from './types';

/**
 * Blank flexible character template with no sections
 */
export const flexibleBlankTemplate: FlexibleCharacterTemplate = {
  name: 'Blank Flexible Character',
  description: 'An empty flexible character sheet',
  gameSystem: null,
  data: {
    sections: [],
  },
};

/**
 * Basic flexible character template with common sections. A function, so each
 * sheet made from it gets section and field ids of its own.
 *
 * Its four sections are the editor's Attributes, Skills, Inventory and
 * Background section templates (frontend .../flexible/utils/section-templates.ts);
 * keepInStep.test.ts fails when they disagree.
 */
export const flexibleBasicTemplate = (): FlexibleCharacterTemplate => ({
  name: 'Basic Flexible Character',
  description: 'Basic template with Attributes, Skills, Inventory, and Background sections',
  gameSystem: null,
  data: {
    sections: [
      {
        id: randomUUID(),
        title: 'Atributos',
        type: 'stats',
        fields: [
          { id: randomUUID(), name: 'Força', value: 10, modifier: 0 },
          { id: randomUUID(), name: 'Destreza', value: 10, modifier: 0 },
          { id: randomUUID(), name: 'Constituição', value: 10, modifier: 0 },
          { id: randomUUID(), name: 'Inteligência', value: 10, modifier: 0 },
          { id: randomUUID(), name: 'Sabedoria', value: 10, modifier: 0 },
          { id: randomUUID(), name: 'Carisma', value: 10, modifier: 0 },
        ],
      },
      {
        id: randomUUID(),
        title: 'Perícias',
        type: 'stats',
        fields: [],
      },
      {
        id: randomUUID(),
        title: 'Inventário',
        type: 'list',
        items: [],
      },
      {
        id: randomUUID(),
        title: 'Antecedente',
        type: 'text',
        value: '',
      },
    ],
  },
});

/**
 * All flexible templates, each built afresh when asked for.
 */
export const FLEXIBLE_TEMPLATES: Record<string, () => FlexibleCharacterTemplate> = {
  blank: () => structuredClone(flexibleBlankTemplate),
  basic: flexibleBasicTemplate,
};
