/**
 * What a package update changes for the sheets already stored, in plain
 * words: each part by the label the sheet shows, what happens to the values
 * players and GMs have written there, and what the administrator can do
 * about it. The server's change report names the labels (and the title of
 * the group a part is in), so no id and no type name of the package's
 * format reaches this page's text; a part's type is said in ordinary words
 * (TYPE_WORDS).
 *
 * The lines for the parts of a creature say the same, for creatures: what
 * does not fit is written into their notes.
 *
 * A part that takes more than it did (a choice, a column or a row given,
 * a range made wider) gets a line on the sheets alone: a value kept under
 * Values no longer on the sheet that fits it again comes back. A creature's
 * values never come back from its notes, so the server names none for it.
 *
 * Every label is the package's own text, shown as text.
 */

import type {
  CreaturePartsReport, PackageChangeReport, PackageNamed, PackagePartChanged, PackagePartRef, PackagePartType, PackagePartWidened,
  StoredShapeChange, StoredShapeWidening,
} from '@/types/adminGameSystems';
import { joinAnd } from './wording';

/** Whose values are changed, and where what does not fit goes: the character sheets or the creatures. */
interface Target {
  /** Whose values they are, as a noun. */
  holders: string;
  /** What they did with a text part, as a clause. */
  wrote: string;
  /** Who adds the rows of a table whose rows are not the package's. */
  adder: string;
  /** Where what does not fit goes, after "moves" (`goes`) and after "move" (`go`). */
  goes: string;
  go: string;
  /** Where it is kept, after "keep it in". */
  keptIn: string;
}

const SHEETS: Target = {
  holders: 'personagens',
  wrote: 'o que os jogadores escreveram',
  adder: 'os jogadores',
  goes: 'vai para Valores fora da ficha',
  go: 'vão para Valores fora da ficha',
  keptIn: 'Valores fora da ficha',
};

const CREATURES: Target = {
  holders: 'criaturas',
  wrote: 'o que as criaturas guardam',
  adder: 'o Mestre',
  goes: 'é gravado nas notas delas',
  go: 'são gravados nas notas delas',
  keptIn: 'as notas delas',
};

/** A part's type, as a person says it. */
const TYPE_WORDS: Record<PackagePartType, string> = {
  text: 'um texto de uma linha',
  longtext: 'um texto longo',
  number: 'um número',
  boolean: 'uma caixa de sim ou não',
  select: 'uma lista de opções',
  computed: 'um valor calculado',
  resource: 'um contador com máximo',
  table: 'uma tabela',
  list: 'uma lista',
};

/** A table column's type, as a person says it. */
const COLUMN_TYPE_WORDS: Record<Extract<StoredShapeChange, { kind: 'columnType' }>['to'], string> = {
  label: 'um rótulo',
  text: 'um texto de uma linha',
  number: 'um número',
  boolean: 'uma caixa de sim ou não',
  select: 'uma lista de opções',
  computed: 'um valor calculado',
};

type NumbersTaken = { min?: number; max?: number; integer: boolean };

/** What a number part now takes, in words: "números inteiros de 0 a 20". */
function numbersTaken({ min, max, integer }: NumbersTaken): string {
  const kind = integer ? 'números inteiros' : 'números';
  if (min !== undefined && max !== undefined) return `${kind} de ${min} a ${max}`;
  if (min !== undefined) return `${kind} a partir de ${min}`;
  if (max !== undefined) return `${kind} até ${max}`;
  return kind;
}

/** Which values no longer fit a number part: those outside its range, and those with a fraction where it must be whole. */
function misfits({ min, max, integer }: NumbersTaken): string {
  return [min !== undefined || max !== undefined ? 'fora desse intervalo' : null, integer ? 'com casas decimais' : null]
    .filter((part) => part !== null)
    .join(' ou ');
}

/** The lines for one change to a part, a sentence each. `name` is the part as the lines show it. */
export function describeChange(change: StoredShapeChange, name: string, target: Target = SHEETS): string[] {
  const { holders, go, goes } = target;
  const columnOf = (column: PackageNamed) => `a coluna ${column.label} de ${name}`;
  const startingWith = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  switch (change.kind) {
    case 'type': {
      const { from, to } = change;
      if (from === 'computed') return [`${name} era calculado e agora é ${TYPE_WORDS[to]}. Nada estava armazenado nele, então começa vazio.`];
      if (from === 'text' && to === 'longtext') return [`${name} passa a ser ${TYPE_WORDS[to]}; ${target.wrote} é mantido.`];
      if (from === 'longtext' && to === 'text') {
        return [`${name} passa a ser ${TYPE_WORDS[to]}. Valores de uma linha que cabem são mantidos; qualquer outro mantém sua primeira linha, cortada para caber, e o valor completo ${goes}.`];
      }
      return [`${name} passa a ser ${TYPE_WORDS[to]}; o que ${holders} guardam ali ${goes}.`];
    }
    case 'nameField':
      return [`${name} agora guarda o nome do personagem; valores vazios ou longos demais para um nome ${go}.`];
    case 'bounds': {
      const unfit = misfits(change);
      const subject = change.column === undefined ? name : columnOf(change.column);
      return [`${startingWith(subject)} agora aceita ${numbersTaken(change)}${unfit === '' ? '' : `; valores ${unfit} ${go}`}.`];
    }
    case 'optionsRemoved': {
      const labels = change.options.map((option) => option.label);
      const one = labels.length === 1;
      const from = change.column === undefined ? name : columnOf(change.column);
      return [`${one ? 'A opção' : 'As opções'} ${joinAnd(labels)} ${one ? 'foi removida' : 'foram removidas'} de ${from}; ${holders} que ${one ? 'a escolheram' : 'escolheram uma delas'} mantêm o valor em ${target.keptIn}, e a seleção começa vazia.`];
    }
    case 'resourceParts': {
      const lines: string[] = [];
      if (change.gained.includes('maximum')) lines.push(`${name} agora possui um máximo digitado na ficha.`);
      if (change.gained.includes('temporary')) lines.push(`${name} agora também guarda pontos temporários.`);
      if (change.lost.includes('maximum')) lines.push(`${name} não guarda mais um máximo digitado, pois o pacote agora o define; os máximos digitados por ${holders} ${go}.`);
      if (change.lost.includes('temporary')) lines.push(`${name} não possui mais pontos temporários; os que ${holders} guardam ${go}.`);
      return lines;
    }
    case 'checkableRemoved':
      return [`Os itens de ${name} não podem mais ser marcados; as marcações feitas por ${holders} ${go}.`];
    case 'tableRows':
      return [change.to === 'free'
        ? `${name} agora tem linhas adicionadas por ${target.adder}, em vez de linhas fixas do pacote; o que ${holders} guardam ali ${goes}.`
        : `${name} agora tem linhas fixas do pacote, em vez de linhas adicionadas por ${target.adder}; o que ${holders} guardam ali ${goes}.`];
    case 'columnsRemoved': {
      const labels = change.columns.map((column) => column.label);
      const one = labels.length === 1;
      return [`${one ? 'A coluna' : 'As colunas'} ${joinAnd(labels)} não ${one ? 'guarda' : 'guardam'} mais valores em ${name}; o que ${holders} guardam ${one ? 'nela' : 'nelas'} ${goes}.`];
    }
    case 'columnType':
      return [`${startingWith(columnOf(change.column))} passa a ser ${COLUMN_TYPE_WORDS[change.to]}; o que ${holders} guardam nela ${goes}.`];
    case 'rowsRemoved': {
      const labels = change.rows.map((row) => row.label);
      const one = labels.length === 1;
      return [`${one ? 'A linha' : 'As linhas'} ${joinAnd(labels)} ${one ? 'foi removida' : 'foram removidas'} de ${name}; o que ${holders} guardam ${one ? 'nela' : 'nelas'} ${goes}.`];
    }
    default: {
      // A kind added to StoredShapeChange fails to compile here until it is described.
      const undescribed: never = change;
      return undescribed;
    }
  }
}

/** What a line for a part that takes more ends with: values kept for it come back. */
const COME_BACK = 'valores guardados em Valores fora da ficha que voltem a caber retornam automaticamente';

/** The line for one way a part takes more than it did. `name` is the part as the lines show it. */
export function describeWidening(widening: StoredShapeWidening, name: string): string {
  const columnOf = (column: PackageNamed) => `a coluna ${column.label} de ${name}`;
  const startingWith = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  const counted = (labels: string[], singular: string, plural: string) => `${labels.length === 1 ? singular : plural} ${joinAnd(labels)}`;
  switch (widening.kind) {
    case 'bounds': {
      const subject = widening.column === undefined ? name : columnOf(widening.column);
      return `${startingWith(subject)} agora aceita ${numbersTaken(widening)}; ${COME_BACK}.`;
    }
    case 'optionsAdded': {
      const labels = widening.options.map((option) => option.label);
      const into = widening.column === undefined ? name : columnOf(widening.column);
      return `${counted(labels, 'A opção', 'As opções')} ${labels.length === 1 ? 'foi adicionada' : 'foram adicionadas'} a ${into}; ${COME_BACK}.`;
    }
    case 'columnsAdded': {
      const labels = widening.columns.map((column) => column.label);
      return `${counted(labels, 'A coluna', 'As colunas')} agora ${labels.length === 1 ? 'guarda' : 'guardam'} valores em ${name}; ${COME_BACK}.`;
    }
    case 'rowsAdded': {
      const labels = widening.rows.map((row) => row.label);
      return `${counted(labels, 'A linha', 'As linhas')} ${labels.length === 1 ? 'foi adicionada' : 'foram adicionadas'} a ${name}; ${COME_BACK}.`;
    }
    case 'checkableAdded':
      return `Os itens de ${name} agora podem ser marcados; ${COME_BACK}.`;
    case 'nameFieldLeft':
      return `${name} não guarda mais o nome do personagem; ${COME_BACK}.`;
    case 'belowZero':
      // A current value that left for being below zero stays where it is: the counter holds 0 in its place.
      return `${name} agora pode ficar abaixo de 0.`;
    default: {
      // A kind added to StoredShapeWidening fails to compile here until it is described.
      const undescribed: never = widening;
      return undescribed;
    }
  }
}

const partsCount = (parts: CreaturePartsReport) => parts.added.length + parts.removed.length + parts.changed.length;

/** Whether the report names nothing. */
export function reportsNothing(report: PackageChangeReport): boolean {
  return partsCount(report) + report.widened.length + report.gmOnlyChanged.length + partsCount(report.creatures) === 0;
}

type GmOnlyChanged = PackageChangeReport['gmOnlyChanged'];

/** Each part's name as the lines show it: its label, and the group it is in where another part named has the same label. */
function nameFor(parts: CreaturePartsReport, widened: PackagePartWidened[], gmOnly: GmOnlyChanged): (part: { label: string; section: string | null }) => string {
  const seen = new Map<string, number>();
  const others = [...parts.added, ...parts.removed, ...parts.changed, ...gmOnly];
  // A part that takes more and is named already counts once.
  const listed = new Set(others.map((part) => part.id));
  for (const { label } of [...others, ...widened.filter((part) => !listed.has(part.id))]) seen.set(label, (seen.get(label) ?? 0) + 1);
  return ({ label, section }) => ((seen.get(label) ?? 0) > 1 && section !== null ? `${label} (em ${section})` : label);
}

/**
 * The lines for the parts of a sheet or of a creature: what is taken away or
 * changed first, as that is where values move; then what takes more, where
 * values come back; then what is added.
 */
function describeParts(parts: CreaturePartsReport, widened: PackagePartWidened[], gmOnly: GmOnlyChanged, target: Target): string[] {
  const name = nameFor(parts, widened, gmOnly);
  const removed = parts.removed.map((part) => (part.stored
    ? `${name(part)} foi removido; o que ${target.holders} guardam ali ${target.goes}.`
    : `${name(part)} foi removido. Era um valor calculado, então nada estava armazenado nele.`));
  const changed = parts.changed.flatMap((part: PackagePartChanged) => part.changes.flatMap((change) => describeChange(change, name(part), target)));
  const flipped = gmOnly.map((part) => (part.gmOnly
    ? `${name(part)} agora é visível apenas para o Mestre; os jogadores não o veem mais.`
    : `${name(part)} agora é visível para os jogadores. O que o Mestre escreveu ali vai para Valores fora da ficha do Mestre; o campo começa vazio.`));
  const wider = widened.flatMap((part) => part.widenings.map((each) => describeWidening(each, name(part))));
  const added = parts.added.map((part: PackagePartRef) => `${name(part)} foi adicionado, como ${TYPE_WORDS[part.type]}.`);
  return [...removed, ...changed, ...flipped, ...wider, ...added];
}

/** The lines for the sheets, and for the creatures. */
export function describeReport(report: PackageChangeReport): { sheets: string[]; creatures: string[] } {
  return {
    sheets: describeParts(report, report.widened, report.gmOnlyChanged, SHEETS),
    creatures: describeParts(report.creatures, [], [], CREATURES),
  };
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <ul className="list-disc pl-5 space-y-0.5 text-xs text-stone-gray wrap-anywhere">
      {lines.map((line, index) => <li key={index}>{line}</li>)}
    </ul>
  );
}

export function ChangeReport({ report }: { report: PackageChangeReport }) {
  if (reportsNothing(report)) {
    return <p className="text-xs text-warm-gray">Nada do que esta ficha ou suas criaturas armazenam foi adicionado, removido ou alterado.</p>;
  }
  const { sheets, creatures } = describeReport(report);
  return (
    <div className="space-y-2">
      {sheets.length > 0 && (
        <div className="space-y-1">
          {creatures.length > 0 && <p className="text-xs font-semibold text-stone-gray">Nas fichas de personagem</p>}
          <Lines lines={sheets} />
        </div>
      )}
      {creatures.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-stone-gray">Nas criaturas</p>
          <Lines lines={creatures} />
        </div>
      )}
    </div>
  );
}

export default ChangeReport;
