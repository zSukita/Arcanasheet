// This file holds material under the ORC License, beside CozyVTT's own code under the AGPL-3.0.
// See GAME_CONTENT_NOTICES.md for the notice and credits.

/**
 * The specialties offered when a player adds one to a Horror d100 skill that
 * has them, with the base chance each starts at. "Other" adds one to be
 * named, at the skill's own base chance. A specialty a sheet already holds is
 * kept and shown whether or not it is offered here.
 *
 * They are the open d100 rules' own lists. Melee Weapon offers the melee
 * weapon classes (open d100 rules, pp. 196-197, Weapon Classes), each at the
 * base most of that class's weapons have in the rules' weapon tables (those
 * tables give a base per weapon, and no class has one of its own). Staff has
 * two weapons, the quarter-staff at 25 and the short staff at 15 (p. 200),
 * and is offered at the lower. Firearm offers the firearm specialties, each
 * at the base its weapons share, and Handgun, which the rules' professions
 * name;
 * Knowledge offers the specialties the rules list; Science offers the
 * sciences, each at 1%.
 */

import { HORROR_D100_BLASPHEMOUS_LORE, HORROR_D100_SPECIALISED_SKILLS, type HorrorD100SpecialisedSkillKey } from '@/utils/rules/horrorD100';

export interface HorrorD100Specialisation {
  name: string;
  label: string;
  base: number;
}

/** The melee weapon classes ("Axe (15%)" and so on). */
const MELEE_WEAPON_SPECIALTIES: readonly HorrorD100Specialisation[] = [
  { name: 'Axe', label: 'Machado', base: 15 },
  { name: 'Club', label: 'Clava', base: 25 },
  { name: 'Dagger', label: 'Adaga', base: 25 },
  { name: 'Flail', label: 'Mangual', base: 10 },
  { name: 'Hammer', label: 'Martelo', base: 25 },
  { name: 'Hand', label: 'Arma de Punho', base: 25 },
  { name: 'Mace', label: 'Maça', base: 25 },
  { name: 'Polearm', label: 'Arma de Haste', base: 15 },
  { name: 'Spear', label: 'Lança', base: 15 },
  { name: 'Staff', label: 'Cajado', base: 15 },
  { name: 'Sword', label: 'Espada', base: 15 },
];

/** The sciences, each at 1% (open d100 rules, pp. 49-50, Science). */
const SCIENCE_SPECIALTIES: readonly HorrorD100Specialisation[] = ([
  ['Astronomy', 'Astronomia'],
  ['Behavioral Science', 'Ciência Comportamental'],
  ['Biology', 'Biologia'],
  ['Botany', 'Botânica'],
  ['Chemistry', 'Química'],
  ['Cryptography', 'Criptografia'],
  ['Genetics', 'Genética'],
  ['Geology', 'Geologia'],
  ['Mathematics', 'Matemática'],
  ['Meteorology', 'Meteorologia'],
  ['Natural History', 'História Natural'],
  ['Pharmacology', 'Farmacologia'],
  ['Physics', 'Física'],
  ['Planetology', 'Planetologia'],
  ['Psychology', 'Psicologia'],
  ['Quantum Mechanics', 'Mecânica Quântica'],
  ['Xenobiology', 'Xenobiologia'],
  ['Zoology', 'Zoologia'],
] as const).map(([name, label]) => ({ name, label, base: 1 }));

/**
 * The firearm specialties, each at the base its weapons share in the rules'
 * tables (open d100 rules, p. 39, Firearm; pp. 201-202, Modern Missile
 * Weapons). Handgun is the specialty the Detective profession names (p. 22,
 * Detective); a handgun is a pistol or a revolver, and every one of those in
 * that table starts at 20.
 */
const FIREARM_SPECIALTIES: readonly HorrorD100Specialisation[] = [
  { name: 'Handgun', label: 'Arma Curta', base: 20 },
  { name: 'Machine Gun', label: 'Metralhadora', base: 15 },
  { name: 'Pistol', label: 'Pistola', base: 20 },
  { name: 'Revolver', label: 'Revólver', base: 20 },
  { name: 'Rifle', label: 'Rifle', base: 25 },
  { name: 'Shotgun', label: 'Espingarda', base: 30 },
  { name: 'Submachine Gun', label: 'Submetralhadora', base: 15 },
];

/**
 * The Knowledge specialties the rules list (open d100 rules, pp. 43-44,
 * Knowledge Specialties), each at 5%, the base of a common field; the GM may
 * rule that one starts at 0%. Blasphemous Lore starts at 0%.
 */
const KNOWLEDGE_SPECIALTIES: readonly HorrorD100Specialisation[] = ([
  ['Academic Lore', 'Saber Acadêmico'],
  ['Accounting', 'Contabilidade'],
  ['Anthropology', 'Antropologia'],
  ['Archaeology', 'Arqueologia'],
  ['Art History', 'História da Arte'],
  [HORROR_D100_BLASPHEMOUS_LORE, 'Saber Blasfemo'],
  ['Business', 'Negócios'],
  ['Espionage', 'Espionagem'],
  ['Folklore', 'Folclore'],
  ['Group', 'Grupo'],
  ['History', 'História'],
  ['Law', 'Direito'],
  ['Linguistics', 'Linguística'],
  ['Literature', 'Literatura'],
  ['Occult', 'Ocultismo'],
  ['Philosophy', 'Filosofia'],
  ['Politics', 'Política'],
  ['Region', 'Região'],
  ['Religion', 'Religião'],
  ['Streetwise', 'Manha'],
] as const).map(([name, label]) => ({ name, label, base: name === HORROR_D100_BLASPHEMOUS_LORE ? 0 : 5 }));

/**
 * The specialties offered when a player adds one to a skill that has them,
 * with the base chance each starts at. A skill not listed here offers none:
 * its add button adds a specialty to be named, at the skill's base chance.
 */
export const HORROR_D100_SPECIALTIES_OFFERED: Partial<Record<HorrorD100SpecialisedSkillKey, readonly HorrorD100Specialisation[]>> = {
  firearm: FIREARM_SPECIALTIES,
  knowledge: KNOWLEDGE_SPECIALTIES,
  meleeWeapon: MELEE_WEAPON_SPECIALTIES,
  science: SCIENCE_SPECIALTIES,
};

/**
 * The base chance of one specialty: the one it is offered at, or else the
 * skill's own. Null where each weapon or shield has a base of its own and
 * this is none of those offered.
 */
export function horrorD100SpecialtyBase(key: HorrorD100SpecialisedSkillKey, specialty: string): number | null {
  const wanted = specialty.trim().toLowerCase();
  const offered = HORROR_D100_SPECIALTIES_OFFERED[key]?.find(
    (choice) => choice.name.toLowerCase() === wanted || choice.label.toLowerCase() === wanted
  );
  return offered ? offered.base : HORROR_D100_SPECIALISED_SKILLS[key].base;
}

/** Display label of a stored specialty, translating canonical entries to PT-BR. */
export function horrorD100SpecialtyLabel(key: HorrorD100SpecialisedSkillKey, specialty: string): string {
  const trimmed = specialty.trim();
  if (!trimmed) return '';
  const wanted = trimmed.toLowerCase();
  const offered = HORROR_D100_SPECIALTIES_OFFERED[key]?.find((choice) => choice.name.toLowerCase() === wanted);
  return offered ? offered.label : trimmed;
}
