/**
 * The confirmation of removing a game system package that something is on.
 * The server converts everything on it in one go (DELETE
 * /api/admin/game-systems/:id with `confirmId`), and nothing undoes that,
 * so before the administrator confirms this says what happens to each kind
 * of thing the server counted on the package (GET .../removal), leaving out
 * a kind there is none of; that importing the package again does not turn
 * it back; asks for a backup first with a way to the Backups tab, and says
 * a restored backup takes the whole server back; and takes the package's id
 * typed in a box: **Remove** is offered only once it matches, and a line
 * beside it says so while it is off. Where the installed package cannot be
 * read, it says how what is on it is converted all the same.
 *
 * A package's name and id are its author's text, shown as text.
 */

import { useId, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import type { RemovalCounts, RemovalPreview } from '@/types/adminGameSystems';
import { BackupNotice } from './BackupNotice';
import { count, countList, joinAnd } from './wording';

/**
 * What the removal does with each thing on the package, one sentence for
 * each kind there is something of and none for a kind there is none of, in
 * the words a person uses ("Flexible sheet" is glossed where it first
 * comes).
 */
export function removalSentences(counts: RemovalCounts): string[] {
  const {
    campaigns, characters, characterTemplates, creatureTemplates, tokenTemplates, tokens, gmOnlyToNotes, gmOnlyDropped, creatureValuesCut,
    restToGmNotes, restToFurtherSheets, everyValueToGmNotes, notesCreated, furtherCharactersCreated, furtherTemplatesCreated,
  } = counts;
  const sheets = characters + characterTemplates;
  const creatures = creatureTemplates + tokenTemplates + tokens;
  const furtherSheets = joinAnd([
    furtherCharactersCreated === 0 ? null : `${count(furtherCharactersCreated, 'personagem adicional', 'personagens adicionais')} para seus donos`,
    furtherTemplatesCreated === 0 ? null : `${count(furtherTemplatesCreated, 'modelo de personagem adicional', 'modelos de personagem adicionais')} (visível para todos na lista de modelos)`,
  ].filter((part): part is string => part !== null));
  const lines: (string | null)[] = [
    campaigns === 0 ? null : `${count(campaigns, 'campanha ficará', 'campanhas ficarão')} sem sistema de jogo e continuarão funcionando normalmente.`,
    sheets === 0
      ? null
      : `${countList([[characters, 'personagem', 'personagens'], [characterTemplates, 'modelo de personagem', 'modelos de personagem']])} ${sheets === 1 ? 'se tornará uma Ficha Flexível: uma ficha livre' : 'se tornarão Fichas Flexíveis: fichas livres'} sem sistema de jogo que ${sheets === 1 ? 'mantém' : 'mantêm'} todos os valores. Valores calculados e botões de rolagem não são mantidos.`,
    creatures === 0
      ? null
      : `${countList([[creatureTemplates, 'criatura', 'criaturas'], [tokenTemplates, 'modelo de token', 'modelos de token'], [tokens, 'token', 'tokens']])} ${creatures === 1 ? 'perderá' : 'perderão'} seu sistema de jogo. Os valores serão mantidos como texto nas notas, e o que não couber nas notas será adicionado aos traços.`,
    gmOnlyToNotes === 0 ? null : `${count(gmOnlyToNotes, 'valor visível apenas para o Mestre irá', 'valores visíveis apenas para o Mestre irão')} para uma nota pessoal do Mestre da campanha do personagem.`,
    gmOnlyDropped === 0
      ? null
      : `${count(gmOnlyDropped, 'valor visível apenas para o Mestre está', 'valores visíveis apenas para o Mestre estão')} em personagens sem campanha ou em modelos, que não têm Mestre para guardá-los, portanto ${gmOnlyDropped === 1 ? 'será excluído' : 'serão excluídos'}.`,
    creatureValuesCut === 0
      ? null
      : `${count(creatureValuesCut, 'criatura, modelo de token ou token guarda', 'criaturas, modelos de token ou tokens guardam')} mais dados do que cabe em suas notas e traços, portanto o excedente será cortado.`,
    restToGmNotes === 0 ? null : `${count(restToGmNotes, 'personagem em uma campanha guarda', 'personagens em campanhas guardam')} mais dados do que cabe em uma Ficha Flexível. O excedente irá para uma nota pessoal do Mestre da campanha, e a ficha indicará isso; o jogador não pode ler essa nota.`,
    restToFurtherSheets === 0 ? null : `${count(restToFurtherSheets, 'personagem sem campanha ou modelo de personagem guarda', 'personagens sem campanha ou modelos de personagem guardam')} mais dados do que cabe em uma Ficha Flexível. O excedente irá para fichas adicionais com o mesmo nome, "(restante da ficha, parte 2)" e assim por diante.`,
    everyValueToGmNotes === 0 ? null : `${count(everyValueToGmNotes, 'personagem em uma campanha não pode', 'personagens em campanhas não podem')} ter seus valores separados entre os exclusivos do Mestre e os demais, portanto todos os valores irão para uma nota pessoal do Mestre da campanha.`,
    notesCreated === 0 ? null : `A remoção criará ${count(notesCreated, 'nota pessoal para os Mestres das campanhas', 'notas pessoais para os Mestres das campanhas')}.`,
    furtherSheets === '' ? null : `Serão criados ${furtherSheets} para guardar o restante das fichas longas demais para uma só.`,
  ];
  return lines.filter((line): line is string => line !== null);
}

/** What importing the package's file again does not do, for what is on it; null where nothing is on it. */
export function reimportSentence({ campaigns, characters, characterTemplates, creatureTemplates, tokenTemplates, tokens }: RemovalCounts): string | null {
  const parts = [
    characters + characterTemplates > 0 ? 'transformar as Fichas Flexíveis novamente em fichas do sistema de jogo' : null,
    campaigns + creatureTemplates + tokenTemplates + tokens > 0
      ? `devolver o sistema de jogo para ${[campaigns > 0 ? 'as campanhas' : null, creatureTemplates + tokenTemplates + tokens > 0 ? 'as criaturas' : null].filter((kind) => kind !== null).join(' e ')}`
      : null,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : `Importar o pacote novamente depois não irá ${parts.join(', nem ')}.`;
}

/** What the removal does differently where the installed package cannot be read; null where it can. */
export function unreadableSentence(preview: RemovalPreview): string | null {
  if (!preview.unreadable) return null;
  return 'O pacote instalado não pôde ser lido, portanto cada valor será mantido sob o nome com que foi salvo, já que não há rótulo para exibir. Para personagens em campanhas, não é possível identificar quais valores são exclusivos do Mestre, então todos os valores irão para uma nota pessoal do Mestre da campanha.';
}

interface RemovalDialogProps {
  /** The package's name, as the list shows it. */
  name: string;
  /** Its id, which the administrator types to confirm. */
  id: string;
  preview: RemovalPreview;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Opens the Admin Panel's Backups tab; without it, the dialog names the tab alone. */
  onOpenBackups?: () => void;
}

export function RemovalDialog({ name, id, preview, busy, onConfirm, onCancel, onOpenBackups }: RemovalDialogProps) {
  const [typed, setTyped] = useState('');
  const boxId = useId();
  const unreadable = unreadableSentence(preview);
  const sentences = removalSentences(preview.counts);
  const reimport = reimportSentence(preview.counts);
  const hintId = useId();
  // Exactly, as the server compares confirmId with the id.
  const matches = typed === id;
  const cancel = () => { if (!busy) onCancel(); };

  return (
    <Modal
      open
      onClose={cancel}
      title={`Remover ${name}`}
      icon={Trash2}
      size="md"
      layer="overlay"
      closeDisabled={busy}
      footer={
        <>
          {!matches && <p id={hintId} className="w-full sm:w-auto sm:mr-auto self-center text-xs text-ink-muted">O botão Remover fica desativado até você digitar o ID acima exatamente.</p>}
          <Button type="button" variant="secondary" onClick={cancel} disabled={busy}>Cancelar</Button>
          <Button
            type="button"
            variant="danger"
            onClick={onConfirm}
            disabled={!matches || busy}
            aria-describedby={matches ? undefined : hintId}
            aria-busy={busy}
            className="flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Remover
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-ink-secondary wrap-anywhere">
        <p>
          {name} está em uso. Removê-lo desvincula tudo o que usa este sistema de jogo e não altera nada mais no servidor.
          Veja o que acontecerá com cada tipo de item:
        </p>
        {unreadable !== null && <p className="text-warning-ink">{unreadable}</p>}
        {sentences.length > 0 && (
          <ul className="list-disc pl-5 space-y-1" aria-label="O que a remoção faz">
            {sentences.map((sentence) => <li key={sentence}>{sentence}</li>)}
          </ul>
        )}
        {reimport !== null && <p>{reimport}</p>}
        <BackupNotice onOpenBackups={onOpenBackups} disabled={busy}>
          Baixe um backup primeiro: a remoção não pode ser desfeita, e um backup é a única forma de reverter.
        </BackupNotice>
        <p>Restaurar um backup faz o servidor inteiro voltar ao momento em que o backup foi criado, portanto tudo o que foi feito depois também será perdido.</p>
        <div>
          <label htmlFor={boxId} className="block font-semibold text-danger-ink mb-1.5">
            Digite <span className="font-mono bg-danger/10 px-1 rounded-sm">{id}</span> para confirmar:
          </label>
          <input
            id={boxId}
            type="text"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            disabled={busy}
            className="input-cozy w-full pointer-coarse:min-h-11 border-danger/30 focus:border-danger/60 focus:ring-danger/20"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>
    </Modal>
  );
}

export default RemovalDialog;
