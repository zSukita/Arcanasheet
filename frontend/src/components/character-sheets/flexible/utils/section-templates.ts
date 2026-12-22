/**
 * Flexible Character Sheet Section Templates
 */

import type {
  SectionTemplate,
  StatsSection,
  ListSection,
  TextSection,
  TableSection,
} from '../../../../types/flexible-character-sheet';
import { generateId } from './section-helpers';

/**
 * All available section templates
 */
export const SECTION_TEMPLATES: SectionTemplate[] = [
  // Common Templates
  {
    id: 'attributes',
    name: 'Atributos',
    description: 'Atributos padrão no estilo 5E',
    icon: 'Target',
    create: (): StatsSection => ({
      id: generateId(),
      title: 'Atributos',
      type: 'stats',
      fields: [
        { id: generateId(), name: 'Força', value: 10, modifier: 0 },
        { id: generateId(), name: 'Destreza', value: 10, modifier: 0 },
        { id: generateId(), name: 'Constituição', value: 10, modifier: 0 },
        { id: generateId(), name: 'Inteligência', value: 10, modifier: 0 },
        { id: generateId(), name: 'Sabedoria', value: 10, modifier: 0 },
        { id: generateId(), name: 'Carisma', value: 10, modifier: 0 },
      ],
    }),
  },
  {
    id: 'skills',
    name: 'Perícias',
    description: 'Lista de perícias personalizadas',
    icon: 'Target',
    create: (): StatsSection => ({
      id: generateId(),
      title: 'Perícias',
      type: 'stats',
      fields: [],
    }),
  },
  {
    id: 'inventory',
    name: 'Inventário',
    description: 'Lista de itens e equipamentos',
    icon: 'Package',
    create: (): ListSection => ({
      id: generateId(),
      title: 'Inventário',
      type: 'list',
      items: [],
    }),
  },
  {
    id: 'spells',
    name: 'Magias',
    description: 'Lista de magias ou habilidades',
    icon: 'Sparkles',
    create: (): ListSection => ({
      id: generateId(),
      title: 'Magias',
      type: 'list',
      items: [],
    }),
  },
  {
    id: 'equipment',
    name: 'Equipamento',
    description: 'Tabela de equipamentos com estatísticas',
    icon: 'Sword',
    create: (): TableSection => ({
      id: generateId(),
      title: 'Equipamento',
      type: 'table',
      columns: [
        { id: generateId(), name: 'Item', width: '30%' },
        { id: generateId(), name: 'Tipo', width: '20%' },
        { id: generateId(), name: 'Dano/CA', width: '20%' },
        { id: generateId(), name: 'Anotações', width: '30%' },
      ],
      rows: [],
    }),
  },
  {
    id: 'background',
    name: 'Antecedente',
    description: 'História e passado do personagem',
    icon: 'BookOpen',
    create: (): TextSection => ({
      id: generateId(),
      title: 'Antecedente',
      type: 'text',
      value: '',
    }),
  },
  {
    id: 'notes',
    name: 'Anotações',
    description: 'Anotações e informações gerais',
    icon: 'FileText',
    create: (): TextSection => ({
      id: generateId(),
      title: 'Anotações',
      type: 'text',
      value: '',
    }),
  },

  // Blank Templates
  {
    id: 'blank-stats',
    name: 'Atributos em Branco',
    description: 'Seção de atributos vazia',
    icon: 'Hash',
    create: (): StatsSection => ({
      id: generateId(),
      title: 'Novos Atributos',
      type: 'stats',
      fields: [],
    }),
  },
  {
    id: 'blank-list',
    name: 'Lista em Branco',
    description: 'Seção de lista vazia',
    icon: 'List',
    create: (): ListSection => ({
      id: generateId(),
      title: 'Nova Lista',
      type: 'list',
      items: [],
    }),
  },
  {
    id: 'blank-text',
    name: 'Texto em Branco',
    description: 'Seção de texto vazia',
    icon: 'FileText',
    create: (): TextSection => ({
      id: generateId(),
      title: 'Novo Texto',
      type: 'text',
      value: '',
    }),
  },
  {
    id: 'blank-table',
    name: 'Tabela em Branco',
    description: 'Seção de tabela vazia',
    icon: 'Table',
    create: (): TableSection => ({
      id: generateId(),
      title: 'Nova Tabela',
      type: 'table',
      columns: [
        { id: generateId(), name: 'Coluna 1', width: '50%' },
        { id: generateId(), name: 'Coluna 2', width: '50%' },
      ],
      rows: [],
    }),
  },
];

/**
 * Get templates by category
 */
export const getCommonTemplates = (): SectionTemplate[] => {
  return SECTION_TEMPLATES.filter((t) => !t.id.startsWith('blank'));
};

export const getBlankTemplates = (): SectionTemplate[] => {
  return SECTION_TEMPLATES.filter((t) => t.id.startsWith('blank'));
};
