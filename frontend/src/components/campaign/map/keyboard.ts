// ============================================
// The map's keys: when a token key press belongs to the map, what each key
// asks for, and MAP_SHORTCUTS, the list the ? window shows. Its keys are
// written out, as the guides' tables are read against them (documentedFacts
// in the backend); Mapmaker's tool keys are held to paintToolKeys.ts by the
// keyboard test.
//
// The map listens on the window, so it hears every key on the page. The keys
// it has always had (Tab, Escape, the wall and undo keys) keep their own
// guard in MapCanvas, `isTypingInto` alone, so they still work after a tool
// button is clicked. The token keys added beside them ask `keyBelongsToMap`
// first: they are the map's only while its focus stop, or its own menu, has
// the keyboard, so an arrow pressed after a click on the chat log scrolls the
// log. Keys are matched by what they type (`key`), never by
// where they sit (`code`), so `[` is `[` on every layout that can type it.
// ============================================

import { isTypingInto } from './typingTarget';
import { isAnyTrapOpen } from '@/hooks/useFocusTrap';
import { isArrowKey, type ArrowKey, type StepDirection } from './selection';

/**
 * Focused elements that take keys of their own: an arrow on a radio button,
 * a slider or a tab of the session rail moves that control, and Enter
 * presses a button or follows a link.
 */
const OWN_KEYS = [
  'button', 'a[href]', 'select', 'input', 'textarea', 'summary',
  '[role="button"]', '[role="link"]', '[role="tab"]', '[role="slider"]', '[role="menuitem"]',
  '[role="option"]', '[role="radio"]', '[role="checkbox"]', '[role="switch"]', '[role="spinbutton"]',
].join(', ');

const takesKeys = (el: EventTarget | null): boolean => el instanceof Element && el.matches(OWN_KEYS);

/**
 * Whether a token key press is the map's: only while `map`, its focus stop,
 * has the keyboard, or focus is inside `menu`, the map's own token menu; and
 * then not once something else on the page has used the key, not while
 * typing, not on a control that takes keys itself, and not while a dialog
 * is open.
 */
export function keyBelongsToMap(e: KeyboardEvent, map: Element | null, menu: Element | null = null): boolean {
  if (e.defaultPrevented) return false;
  const focused = document.activeElement;
  const onMap = map !== null && focused === map;
  const inMenu = menu !== null && focused !== null && menu.contains(focused);
  if (!onMap && !inMenu) return false;
  if (isTypingInto(e.target) || isTypingInto(focused)) return false;
  if (takesKeys(e.target) || takesKeys(focused)) return false;
  return !isAnyTrapOpen();
}

/** How many squares Shift and an arrow key move a token. */
export const SHIFT_SQUARES = 5;

/** A held arrow key moves a token at most once in this many milliseconds. */
export const ARROW_REPEAT_MS = 120;

/** What a token key asks the map to do with the selected token. */
export type MapKeyAction =
  | { kind: 'move'; key: ArrowKey; squares: number }
  | { kind: 'turn'; step: 1 | -1 }
  | { kind: 'step'; direction: StepDirection }
  | { kind: 'menu' }
  | { kind: 'shortcuts' };

/** The parts of a key press the map reads. */
export type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'getModifierState'>;

/**
 * Whether the modifiers held leave a punctuation key to the map. Cmd is the
 * browser's (Cmd+[ is Back on a Mac). Ctrl is too, except as half of AltGr,
 * which Windows reports as Ctrl and Alt and which German and French layouts
 * type `[` and `]` with. Alt alone is a Mac's Option, which types them there.
 */
function punctuationFree(e: KeyPress): boolean {
  if (e.metaKey) return false;
  return !e.ctrlKey || e.getModifierState('AltGraph');
}

const TURNS: ReadonlyMap<string, 1 | -1> = new Map([['[', -1], [']', 1]]);
const STEPS: ReadonlyMap<string, StepDirection> = new Map([[',', -1], ['<', -1], ['.', 1], ['>', 1]]);
/** Shift+/ on a US keyboard, Shift+, on a French one: the key is ? either way. */
const SHORTCUTS_KEY = '?';

/**
 * The action a key asks for, or null when the key is not one of the map's.
 * An arrow takes Shift for five squares and leaves Ctrl, Alt and Cmd to the
 * browser (Alt+Left is Back; Cmd+Left goes to the start of a line).
 */
export function mapKeyAction(e: KeyPress): MapKeyAction | null {
  if (isArrowKey(e.key)) {
    if (e.ctrlKey || e.metaKey || e.altKey) return null;
    return { kind: 'move', key: e.key, squares: e.shiftKey ? SHIFT_SQUARES : 1 };
  }
  if (e.key === 'Enter') {
    return e.ctrlKey || e.metaKey || e.altKey || e.shiftKey ? null : { kind: 'menu' };
  }
  const step = TURNS.get(e.key);
  if (step !== undefined) return punctuationFree(e) ? { kind: 'turn', step } : null;
  const direction = STEPS.get(e.key);
  if (direction !== undefined) return punctuationFree(e) ? { kind: 'step', direction } : null;
  if (e.key === SHORTCUTS_KEY) return punctuationFree(e) ? { kind: 'shortcuts' } : null;
  return null;
}

export interface RepeatPacer {
  /** Whether a press at `now` acts: a fresh press always, a repeat only once the interval has passed. */
  allow(repeat: boolean, now: number): boolean;
}

/**
 * Paces the key repeat of a held key. Every fresh press acts at once; the
 * browser's repeats, about 30 a second, act at most once per `intervalMs`.
 */
export function createRepeatPacer(intervalMs: number): RepeatPacer {
  let last = -Infinity;
  return {
    allow(repeat, now) {
      if (repeat && now - last < intervalMs) return false;
      last = now;
      return true;
    },
  };
}

/**
 * Who a shortcut does anything for: everyone; the GM alone; or whoever has a
 * token to act on, which is the GM on any token the map shows them and a
 * player on their own.
 */
export type ShortcutAudience = 'everyone' | 'actors' | 'gm';

export interface MapShortcut {
  /** Each key or chord, spelled as the guides spell it; any one of them does it. */
  keys: readonly string[];
  does: string;
  who: ShortcutAudience;
}

/**
 * Every key the map takes, for the ? window. The arrows are here twice, for
 * a token and for walls. The guides' Keyboard Shortcuts tables list the same
 * keys, spelled the same way: the player guide everything that is not the
 * GM's, the GM guide the GM's. A backend check reads this list as text, one
 * shortcut per line, and fails when a table disagrees.
 */
export const MAP_SHORTCUTS: readonly MapShortcut[] = [
  { keys: [',', '.', '<', '>'], does: 'Selecionar o token anterior ou próximo em que você pode agir', who: 'actors' },
  { keys: ['Arrow keys'], does: 'Mover o token selecionado um quadrado', who: 'actors' },
  { keys: ['Shift + arrow keys'], does: 'Mover o token selecionado cinco quadrados', who: 'actors' },
  { keys: ['[', ']'], does: 'Girar o token selecionado 45 graus no sentido anti-horário ou horário', who: 'actors' },
  { keys: ['Enter'], does: 'Abrir o menu do token selecionado', who: 'everyone' },
  { keys: ['Esc'], does: 'Soltar um item por vez: o menu, o Ping armado, um token segurado, a ferramenta e depois a seleção', who: 'everyone' },
  { keys: ['Tab'], does: 'Fazer ping no mapa onde está o ponteiro', who: 'everyone' },
  { keys: ['Double tap'], does: 'Fazer ping no mapa, em tela sensível ao toque, onde não há token nem porta e nenhuma ferramenta está ativa', who: 'everyone' },
  { keys: ['Alt + click'], does: 'Posicionar uma área de magia fora da grade, com a ferramenta de AoE', who: 'everyone' },
  { keys: ['?'], does: 'Mostrar estes atalhos', who: 'everyone' },
  { keys: ['Arrow keys'], does: 'Mover levemente as paredes selecionadas um pixel', who: 'gm' },
  { keys: ['Shift + arrow keys'], does: 'Mover levemente as paredes selecionadas um quadrado', who: 'gm' },
  { keys: ['Ctrl + A'], does: 'Selecionar todas as paredes, no modo Selecionar', who: 'gm' },
  { keys: ['Shift + click'], does: 'Adicionar uma parede à seleção ou removê-la', who: 'gm' },
  { keys: ['Delete', 'Backspace'], does: 'Excluir as paredes selecionadas', who: 'gm' },
  { keys: ['Double-click'], does: 'Concluir uma linha de parede', who: 'gm' },
  { keys: ['Ctrl + Z'], does: 'Desfazer a última alteração nas paredes', who: 'gm' },
  { keys: ['Ctrl + Y', 'Ctrl + Shift + Z'], does: 'Refazer uma alteração nas paredes', who: 'gm' },
  { keys: ['S'], does: 'Selecionar parte da imagem, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['B'], does: 'Pintar com o pincel, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['E'], does: 'Apagar para a cor própria do mapa, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['L'], does: 'Pintar uma linha, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['R'], does: 'Pintar um retângulo, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['O'], does: 'Pintar uma elipse, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['G'], does: 'Pintar um polígono, vértice por vértice, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['C'], does: 'Pintar uma curva, curvada por um segundo arraste, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Enter'], does: 'Fechar um polígono ou pintar uma curva como está, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Backspace'], does: 'Desfazer o último vértice de um polígono, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['M'], does: 'Pintar uma sala, cujas paredes são adicionadas ao salvar, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['P'], does: 'Pintar um carimbo em um quadrado, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['F'], does: 'Preencher uma área, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['T'], does: 'Pintar uma linha de texto, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['I'], does: 'Capturar uma cor da imagem, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Ctrl + C', 'Ctrl + X', 'Ctrl + V'], does: 'Copiar, recortar ou colar a seleção, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Ctrl + A'], does: 'Selecionar a imagem inteira, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Delete', 'Backspace'], does: 'Apagar a seleção para a cor própria do mapa, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Enter'], does: 'Fixar a seleção, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Shift + drag'], does: 'Manter uma linha pintada em incrementos de 15 graus', who: 'gm' },
  { keys: ['[', ']'], does: 'Diminuir ou aumentar a largura do pincel, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Ctrl + Z'], does: 'Desfazer a última alteração na imagem, com o Criador de Mapas ativo', who: 'gm' },
  { keys: ['Ctrl + Y', 'Ctrl + Shift + Z'], does: 'Refazer uma alteração na imagem, com o Criador de Mapas ativo', who: 'gm' },
];

/**
 * What a screen reader hears on reaching the map, after its name: the token
 * keys in words, which read better than the symbols. A backend check holds
 * it to MAP_SHORTCUTS, so a token key added there must be named here too.
 */
export const MAP_KEYS_HINT = 'Clique em um token, ou pressione ponto ou vírgula, para selecionar um. As setas movem o token, cinco quadrados com Shift, os colchetes o giram e Enter abre o menu. Escape solta. Ponto de interrogação lista todos os atalhos. Shift+Tab sai do mapa.';

/** The shortcuts that do something for a viewer of this role. */
export function shortcutsFor(role: string | null | undefined): MapShortcut[] {
  if (role === 'GM') return [...MAP_SHORTCUTS];
  if (role === 'PLAYER') return MAP_SHORTCUTS.filter((s) => s.who !== 'gm');
  return MAP_SHORTCUTS.filter((s) => s.who === 'everyone');
}
