/**
 * Curated PT-BR display names for widely established SRD 5.1 creatures.
 *
 * Strictly preserves original English names for untranslated/unique creatures
 * (e.g. Aboleth, Ankheg, Bulette, Chuul, Cloaker, Drider, Ettercap, Ettin,
 * Grick, Otyugh, Roper, Tarrasque, Xorn) instead of inventing names.
 */

const EXACT_SRD51_PTBR: Readonly<Record<string, string>> = {
  // Humanoids & classic foes
  'Acolyte': 'Acólito',
  'Archmage': 'Arquimago',
  'Assassin': 'Assassino',
  'Bandit': 'Bandido',
  'Bandit Captain': 'Capitão Bandido',
  'Berserker': 'Furioso',
  'Commoner': 'Plebeu',
  'Cult Fanatic': 'Fanático do Culto',
  'Cultist': 'Cultista',
  'Druid': 'Druida',
  'Gladiator': 'Gladiador',
  'Goblin': 'Goblin',
  'Guard': 'Guarda',
  'Hobgoblin': 'Hobgoblin',
  'Knight': 'Cavaleiro',
  'Kobold': 'Kobold',
  'Lizardfolk': 'Povo Lagarto',
  'Mage': 'Mago',
  'Merfolk': 'Tritão',
  'Noble': 'Nobre',
  'Orc': 'Orc',
  'Priest': 'Sacerdote',
  'Scout': 'Batedor',
  'Spy': 'Espião',
  'Thug': 'Capanga',
  'Tribal Warrior': 'Guerreiro Tribal',
  'Veteran': 'Veterano',

  // Undead
  'Ghost': 'Fantasma',
  'Ghoul': 'Carniçal',
  'Ghast': 'Lívido',
  'Lich': 'Lich',
  'Mummy': 'Múmia',
  'Mummy Lord': 'Senhor das Múmias',
  'Shadow': 'Sombra',
  'Skeleton': 'Esqueleto',
  'Specter': 'Espectro',
  'Vampire': 'Vampiro',
  'Wight': 'Criatura Tumular',
  'Wraith': 'Aparição',
  'Zombie': 'Zumbi',

  // Beasts
  'Bat': 'Morcego',
  'Bear': 'Urso',
  'Black Bear': 'Urso Negro',
  'Boar': 'Javali',
  'Brown Bear': 'Urso Pardo',
  'Cat': 'Gato',
  'Constrictor Snake': 'Serpente Constritora',
  'Crocodile': 'Crocodilo',
  'Deer': 'Cervo',
  'Dire Wolf': 'Lobo Atroz',
  'Eagle': 'Águia',
  'Elephant': 'Elefante',
  'Frog': 'Sapo',
  'Giant Bat': 'Morcego Gigante',
  'Giant Boar': 'Javali Gigante',
  'Giant Crab': 'Caranguejo Gigante',
  'Giant Crocodile': 'Crocodilo Gigante',
  'Giant Eagle': 'Águia Gigante',
  'Giant Elk': 'Alce Gigante',
  'Giant Frog': 'Sapo Gigante',
  'Giant Lizard': 'Lagarto Gigante',
  'Giant Octopus': 'Polvo Gigante',
  'Giant Owl': 'Coruja Gigante',
  'Giant Rat': 'Rato Gigante',
  'Giant Scorpion': 'Escorpião Gigante',
  'Giant Shark': 'Tubarão Gigante',
  'Giant Spider': 'Aranha Gigante',
  'Giant Toad': 'Sapo Gigante',
  'Giant Wasp': 'Vespa Gigante',
  'Giant Wolf Spider': 'Aranha-Lobo Gigante',
  'Hawk': 'Falcão',
  'Horse': 'Cavalo',
  'Lion': 'Leão',
  'Mammoth': 'Mamute',
  'Owl': 'Coruja',
  'Panther': 'Pantera',
  'Polar Bear': 'Urso Polar',
  'Rat': 'Rato',
  'Raven': 'Corvo',
  'Rhinoceros': 'Rinoceronte',
  'Riding Horse': 'Cavalo de Montaria',
  'Saber-Toothed Tiger': 'Tigre Dente-de-Sabre',
  'Spider': 'Aranha',
  'Tiger': 'Tigre',
  'Warhorse': 'Cavalo de Guerra',
  'Wolf': 'Lobo',

  // Giants & classic monsters
  'Basilisk': 'Basilisco',
  'Centaur': 'Centauro',
  'Chimera': 'Quimera',
  'Cloud Giant': 'Gigante das Nuvens',
  'Cockatrice': 'Cocatriz',
  'Fire Giant': 'Gigante do Fogo',
  'Frost Giant': 'Gigante do Gelo',
  'Gargoyle': 'Gárgula',
  'Griffin': 'Grifo',
  'Griffon': 'Grifo',
  'Harpy': 'Harpia',
  'Hill Giant': 'Gigante da Colina',
  'Hippogriff': 'Hipogrifo',
  'Hydra': 'Hidra',
  'Manticore': 'Manticora',
  'Medusa': 'Medusa',
  'Mimic': 'Mímico',
  'Minotaur': 'Minotauro',
  'Ogre': 'Ogro',
  'Pegasus': 'Pégaso',
  'Stone Giant': 'Gigante da Pedra',
  'Storm Giant': 'Gigante da Tempestade',
  'Troll': 'Troll',
  'Unicorn': 'Unicórnio',
  'Werebear': 'Urso-Homem',
  'Wereboar': 'Javali-Homem',
  'Wererat': 'Rato-Homem',
  'Weretiger': 'Tigre-Homem',
  'Werewolf': 'Lobisomem',
  'Wyvern': 'Serpe',

  // Elementals, constructs & celestials/fiends
  'Air Elemental': 'Elemental do Ar',
  'Animated Armor': 'Armadura Animada',
  'Balor': 'Balor',
  'Clay Golem': 'Golem de Argila',
  'Earth Elemental': 'Elemental da Terra',
  'Fire Elemental': 'Elemental do Fogo',
  'Flesh Golem': 'Golem de Carne',
  'Gorgon': 'Górgona',
  'Hell Hound': 'Cão Infernal',
  'Imp': 'Diabrete',
  'Invisible Stalker': 'Perseguidor Invisível',
  'Iron Golem': 'Golem de Ferro',
  'Nightmare': 'Pesadelo',
  'Stone Golem': 'Golem de Pedra',
  'Water Elemental': 'Elemental da Água',
  'Animated Flying Sword': 'Espada Voadora',
  'Flying Sword': 'Espada Voadora',
  'Gelatinous Cube': 'Cubo Gelatinoso',
  'Black Pudding': 'Pudim Negro',
  'Ochre Jelly': 'Geleia Ocre',
  'Gray Ooze': 'Lodo Cinzento',
  'Awakened Shrub': 'Arbusto Desperto',
  'Awakened Tree': 'Árvore Desperta',
  'Treant': 'Ente',
  'Shambling Mound': 'Monte Errante',
  'Winter Wolf': 'Lobo do Inverno',
  'Worg': 'Worg',
  'Owl Bear': 'Urso-Coruja',
  'Owlbear': 'Urso-Coruja',
};

const DRAGON_AGES: Readonly<Record<string, string>> = {
  Wyrmling: 'Filhote',
  Young: 'Jovem',
  Adult: 'Adulto',
  Ancient: 'Ancião',
};

const DRAGON_COLORS: Readonly<Record<string, string>> = {
  Black: 'Negro',
  Blue: 'Azul',
  Brass: 'de Latão',
  Bronze: 'de Bronze',
  Copper: 'de Cobre',
  Gold: 'Dourado',
  Green: 'Verde',
  Red: 'Vermelho',
  Silver: 'de Prata',
  White: 'Branco',
};

function translateSrd51Name(name: string): string | null {
  const exact = EXACT_SRD51_PTBR[name];
  if (exact) return exact;

  // Match standard chromatic/metallic dragon naming: "<Age> <Color> Dragon"
  const dragonMatch = /^(Wyrmling|Young|Adult|Ancient)\s+(Black|Blue|Brass|Bronze|Copper|Gold|Green|Red|Silver|White)\s+Dragon$/.exec(name);
  if (dragonMatch) {
    const [, age, color] = dragonMatch;
    return `Dragão ${DRAGON_COLORS[color]} ${DRAGON_AGES[age]}`;
  }
  const wyrmlingMatch = /^(Black|Blue|Brass|Bronze|Copper|Gold|Green|Red|Silver|White)\s+Dragon\s+Wyrmling$/.exec(name);
  if (wyrmlingMatch) {
    const [, color] = wyrmlingMatch;
    return `Dragão ${DRAGON_COLORS[color]} Filhote`;
  }

  return null;
}

export function resolveCreatureDisplayName(
  name: string,
  gameSystem?: string | null
): { displayName: string; originalName: string | null } {
  if (gameSystem !== 'FIFTH_EDITION') {
    return { displayName: name, originalName: null };
  }
  const translated = translateSrd51Name(name);
  if (!translated || translated === name) {
    return { displayName: name, originalName: null };
  }
  return { displayName: translated, originalName: name };
}

function normalizeSearch(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * If the user searches in Portuguese for a known SRD 5.1 creature (e.g.
 * "Esqueleto", "Dragão Vermelho"), return the matching English SRD query
 * fragment so the backend search still matches it.
 */
export function matchCreatureSearchPtBr(query: string): string | null {
  const q = normalizeSearch(query);
  if (q.length < 3) return null;

  for (const [en, pt] of Object.entries(EXACT_SRD51_PTBR)) {
    if (normalizeSearch(pt) === q || normalizeSearch(pt).includes(q)) {
      return en;
    }
  }
  if (q.includes('dragao')) {
    for (const [enColor, ptColor] of Object.entries(DRAGON_COLORS)) {
      if (q.includes(normalizeSearch(ptColor))) {
        return `${enColor} Dragon`;
      }
    }
    return 'Dragon';
  }
  return null;
}
