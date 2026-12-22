/**
 * PaintQuestions
 * What Paint asks the GM: before Save writes over the map's picture (Save
 * over it, or Not now, which Esc is too), naming the other maps using it;
 * about paint not saved, before something takes it off the screen (Save my
 * painting, Discard my painting, or Not now, which Esc is too; before the
 * map is deleted, Discard or Not now), and, when its map left the screen
 * without asking, what to do with the painting left behind (Download my
 * painting, where the keyboard starts, or Discard my painting: a choice
 * must be made, so Esc does nothing there).
 */

import { Download } from 'lucide-react';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { Button, Modal } from '@/components/ui';
import { leavingQuestion, type PaintLeaveAnswer, type PaintLeaving } from './map/paint/usePaintGuards';
import type { PaintLeftover } from './map/paint/usePaintSurface';

const DISCARD_LINK = 'touch-target text-sm text-danger-ink underline underline-offset-2 hover:no-underline disabled:opacity-50';

/** Names as a sentence lists them: "A", "A and B", "A, B and C". */
function listed(names: readonly string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** What Save asks before it writes over the picture of `mapName`. */
export function saveQuestion(mapName: string): string {
  return `Salvar vai sobrescrever a imagem atual de ${mapName}, e nenhuma versão anterior será mantida. Tem certeza de que deseja continuar?`;
}

/** What the question adds of the other maps using the picture, by name, or null for none. */
export function sharingWords(sharing: readonly string[]): string | null {
  if (sharing.length === 0) return null;
  return `${listed(sharing)} ${sharing.length === 1 ? 'usa' : 'usam'} a mesma imagem e também ${sharing.length === 1 ? 'será alterado' : 'serão alterados'}.`;
}

export function PaintSaveQuestion({ open, mapName, sharing, onSave, onCancel }: {
  open: boolean;
  mapName: string;
  /** The names of the other maps of the campaign using the picture. */
  sharing: readonly string[];
  onSave: () => void;
  onCancel: () => void;
}) {
  const alsoChanging = sharingWords(sharing);
  return (
    <ConfirmDialog
      isOpen={open}
      title="Sobrescrever a imagem do mapa?"
      message={saveQuestion(mapName)}
      confirmLabel="Salvar por cima"
      cancelLabel="Agora não"
      variant="warning"
      onConfirm={onSave}
      onCancel={onCancel}
    >
      {alsoChanging && <p className="text-sm text-ink-secondary">{alsoChanging}</p>}
    </ConfirmDialog>
  );
}

export function PaintLeaveQuestion({ leaving, mapName, overwrites, answering, onAnswer }: {
  leaving: PaintLeaving | null;
  mapName: string;
  /** A save would write over the map's picture. */
  overwrites: boolean;
  answering: boolean;
  onAnswer: (answer: PaintLeaveAnswer) => void;
}) {
  if (leaving === 'delete') {
    return (
      <ConfirmDialog
        isOpen
        title="Descartar sua pintura?"
        message={leavingQuestion(mapName, leaving)}
        confirmLabel="Descartar minha pintura"
        cancelLabel="Agora não"
        variant="danger"
        onConfirm={() => onAnswer('discard')}
        onCancel={() => onAnswer('later')}
      />
    );
  }
  return (
    <ConfirmDialog
      isOpen={leaving !== null}
      title="Salvar sua pintura?"
      message={leaving ? leavingQuestion(mapName, leaving, overwrites) : ''}
      confirmLabel="Salvar minha pintura"
      cancelLabel="Agora não"
      variant="warning"
      isLoading={answering}
      onConfirm={() => onAnswer('save')}
      onCancel={() => onAnswer('later')}
    >
      <button type="button" onClick={() => onAnswer('discard')} disabled={answering} className={DISCARD_LINK}>
        Descartar minha pintura
      </button>
    </ConfirmDialog>
  );
}

/** Why the painting was left behind, as the GM is told. */
export function leftoverWords(leftover: PaintLeftover): string {
  return leftover.reason === 'not-gm'
    ? `Você não é mais o Mestre, então sua pintura de ${leftover.mapName} não pode ser salva. Baixe-a para guardar como imagem; um rascunho também fica neste navegador até você sair, disponível novamente se voltar a ser Mestre.`
    : `${leftover.mapName} não está mais na sua tela, então sua pintura dele não foi salva. Baixe-a para guardar como imagem.`;
}

export function PaintLeftoverQuestion({ leftover, onDownload, onDiscard }: {
  leftover: PaintLeftover | null;
  onDownload: () => void;
  onDiscard: () => void;
}) {
  return (
    <Modal
      open={leftover !== null}
      onClose={() => undefined}
      closeDisabled
      title="Sua pintura não foi salva"
      size="sm"
      layer="overlay"
      footer={
        <>
          <button type="button" onClick={onDiscard} className={DISCARD_LINK}>
            Descartar minha pintura
          </button>
          <Button type="button" icon={Download} onClick={onDownload} data-autofocus="">
            Baixar minha pintura
          </Button>
        </>
      }
    >
      {leftover && <p className="text-sm text-ink-secondary">{leftoverWords(leftover)}</p>}
    </Modal>
  );
}
