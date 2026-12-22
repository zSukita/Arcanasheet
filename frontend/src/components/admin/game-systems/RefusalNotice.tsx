/**
 * A refusal from the administrator's game system routes, as the server sent
 * it, with what it carries: a refused file's issues, an update's change
 * report and the sheets on the system, and what is on a system whose
 * removal was refused.
 */

import { AlertCircle } from 'lucide-react';
import type { CreatureValueCounts, GameSystemCounts, HeavyAccount, OverLimitSheet, RetiredValueCounts } from '@/types/adminGameSystems';
import type { CreaturesOnSystem, GameSystemRefusal } from './answers';
import { ChangeReport } from './ChangeReport';
import { PackageIssues } from './PackageIssues';
import { removalSentences } from './RemovalDialog';
import { count, countList } from './wording';

export const COUNT_LABELS: readonly [keyof GameSystemCounts, string][] = [
  ['campaigns', 'Campanhas'],
  ['characters', 'Personagens'],
  ['characterTemplates', 'Modelos'],
  ['creatures', 'Criaturas'],
];

/** How many sheets are on a system, as a sentence. */
export function sheetsSentence({ characters, characterTemplates }: { characters: number; characterTemplates: number }): string {
  const sheets = countList([[characters, 'personagem', 'personagens'], [characterTemplates, 'modelo de personagem', 'modelos de personagem']]);
  if (sheets === '') return 'Nenhum personagem ou modelo de personagem usa este sistema de jogo.';
  return `${sheets} ${characters + characterTemplates === 1 ? 'usa' : 'usam'} este sistema de jogo.`;
}

/**
 * What a new version does to the values on a system's sheets, a sentence
 * for the values moved to "Values no longer on the sheet" and one for those
 * brought back; none for what does not happen.
 */
export function movedSentences({ characters, characterTemplates }: RetiredValueCounts): string[] {
  const sheets = (characterCount: number, templateCount: number) =>
    countList([[characterCount, 'personagem', 'personagens'], [templateCount, 'modelo de personagem', 'modelos de personagem']]);
  return [
    ...(characters.moved + characterTemplates.moved > 0
      ? [`Em ${sheets(characters.moved, characterTemplates.moved)}, valores serão movidos para Valores fora da ficha.`]
      : []),
    ...(characters.back + characterTemplates.back > 0
      ? [`Em ${sheets(characters.back, characterTemplates.back)}, valores retornarão de Valores fora da ficha.`]
      : []),
  ];
}

/**
 * What a new version does to the values the creatures on a system keep: a
 * sentence for the creatures, token templates and tokens whose values it
 * has no place for, which are written into their notes, and one for those
 * whose notes and traits cannot hold all of it; none for what does not
 * happen.
 */
export function creatureMovedSentences({ creatures, tokenTemplates, tokens }: CreatureValueCounts): string[] {
  const kinds = (pick: (moves: { moved: number; cut: number }) => number) =>
    countList([[pick(creatures), 'criatura', 'criaturas'], [pick(tokenTemplates), 'modelo de token', 'modelos de token'], [pick(tokens), 'token', 'tokens']]);
  const moved = creatures.moved + tokenTemplates.moved + tokens.moved;
  const cut = creatures.cut + tokenTemplates.cut + tokens.cut;
  return [
    ...(moved > 0
      ? [`Em ${kinds((moves) => moves.moved)}, valores para os quais a nova versão não tem campo serão gravados nas notas, com os nomes que tinham; valores compatíveis permanecem onde estão.`]
      : []),
    ...(cut > 0
      ? [`As notas e traços de ${count(cut, 'criatura, modelo de token ou token', 'criaturas, modelos de token ou tokens')} não comportam tudo, portanto o excedente será cortado.`]
      : []),
  ];
}

/** How many sheets already keep as many values no longer on the sheet as one can, as a sentence. */
export function overLimitSentence(overLimit: number): string {
  return `${count(overLimit, 'personagem ou modelo de personagem já atingiu', 'personagens e modelos de personagem já atingiram')} o limite máximo de valores fora da ficha.`;
}

const KIND_NAMES: Record<OverLimitSheet['kind'], string> = { character: 'Personagem', characterTemplate: 'Modelo de personagem' };

/** One sheet past its limit, as a line: its kind, its name, a character's owner and its id. */
function overLimitLine({ kind, id, name, owner }: OverLimitSheet): string {
  const owned = owner === null ? '' : `, de ${owner.displayName} (${owner.email})`;
  return `${KIND_NAMES[kind]}: ${name}${owned}, ID ${id}`;
}

/** The sheets past their limit an answer names, and how many more there are. Every text is shown as text. */
export function OverLimitSheets({ counts }: { counts: RetiredValueCounts }) {
  if (counts.overLimitSheets.length === 0) return null;
  const more = counts.overLimit - counts.overLimitSheets.length;
  return (
    <div className="space-y-1">
      <ul aria-label="Fichas que atingiram o limite de valores fora da ficha" className="list-disc pl-5 space-y-0.5 wrap-anywhere">
        {counts.overLimitSheets.map((sheet) => <li key={`${sheet.kind}:${sheet.id}`}>{overLimitLine(sheet)}</li>)}
      </ul>
      {more > 0 && <p>{`e mais ${more.toLocaleString()}`}</p>}
    </div>
  );
}

/** How many creatures, token templates and tokens carry a system's stat blocks, as a sentence. */
export function creaturesSentence({ creatures, tokenTemplates, creatureTokens }: CreaturesOnSystem): string {
  const carrying = countList([[creatures, 'criatura', 'criaturas'], [tokenTemplates, 'modelo de token', 'modelos de token'], [creatureTokens, 'token', 'tokens']]);
  if (carrying === '') return 'Nenhuma criatura, modelo de token ou token usa as fichas de atributos deste sistema de jogo.';
  return `${carrying} ${creatures + tokenTemplates + creatureTokens === 1 ? 'usa' : 'usam'} as fichas de atributos deste sistema de jogo.`;
}

/** A stored size in plain words. */
function sizeText(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString(undefined, { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString()} KB`;
}

/** Who holds the most on the package, from a change or a preview that ran out of time, and what the administrator can do. Every text is shown as text. */
export function HeaviestAccounts({ accounts }: { accounts: HeavyAccount[] }) {
  if (accounts.length === 0) return null;
  return (
    <div className="space-y-1">
      <p>Estas contas possuem mais dados neste sistema de jogo. Peça que reduzam ou excluam personagens e modelos que não precisam mais, ou exclua uma conta na aba Usuários, e tente novamente.</p>
      <ul aria-label="Contas com mais dados neste sistema de jogo" className="list-disc pl-5 space-y-0.5 wrap-anywhere">
        {accounts.map((account) => (
          <li key={account.email}>{`${account.displayName} (${account.email}): ${count(account.sheets, 'ficha', 'fichas')}, ${sizeText(account.bytes)}`}</li>
        ))}
      </ul>
    </div>
  );
}

export function RefusalNotice({ refusal }: { refusal: GameSystemRefusal }) {
  return (
    <div role="alert" className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-3 text-xs space-y-2 wrap-anywhere">
      <p className="flex items-start gap-2">
        <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{refusal.message}</span>
      </p>
      {refusal.issues !== null && refusal.issues.length > 0 && <PackageIssues issues={refusal.issues} />}
      {refusal.changes !== null && <ChangeReport report={refusal.changes} />}
      {refusal.sheets !== null && <p>{sheetsSentence(refusal.sheets)}</p>}
      {refusal.retiredValues !== null && refusal.retiredValues.overLimit > 0 && (
        <>
          <p>{overLimitSentence(refusal.retiredValues.overLimit)}</p>
          <OverLimitSheets counts={refusal.retiredValues} />
        </>
      )}
      <HeaviestAccounts accounts={refusal.heaviestAccounts} />
      {refusal.removal !== null && removalSentences(refusal.removal).length > 0 && (
        <ul className="list-disc pl-5 space-y-0.5">
          {removalSentences(refusal.removal).map((sentence) => <li key={sentence}>{sentence}</li>)}
        </ul>
      )}
    </div>
  );
}

export default RefusalNotice;
