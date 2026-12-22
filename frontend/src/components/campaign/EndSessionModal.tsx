/**
 * End Session Modal
 * Session State Management
 *
 * Confirmation modal for ending a session.
 * Allows GM to choose whether to save game state and add session notes.
 * Shows session summary (duration, session number).
 */

import { useState } from 'react';
import { Square, Save, Clock, Hash } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { formatDuration } from '@/utils/format';

/** How long ago, in milliseconds, the session started. */
function timeSince(startedAt: string): number {
  return Date.now() - new Date(startedAt).getTime();
}

// ============================================
// Props
// ============================================

interface EndSessionModalProps {
  session: {
    id: string;
    sessionNumber: number;
    startedAt: string;
  };
  onConfirm: (saveState: boolean, notes: string) => Promise<void>;
  onClose: () => void;
  isSubmitting: boolean;
}

// ============================================
// Component
// ============================================

export default function EndSessionModal({
  session,
  onConfirm,
  onClose,
  isSubmitting,
}: EndSessionModalProps) {
  const [saveState, setSaveState] = useState(true);
  const [notes, setNotes] = useState('');

  const duration = formatDuration(timeSince(session.startedAt), 'words');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm(saveState, notes);
  };

  return (
    <Modal open onClose={onClose} title="Encerrar Sessão" icon={Square} size="sm" closeDisabled={isSubmitting}>
      <div className="space-y-5">
        <p className="text-xs text-ink-muted -mt-4">A campanha ficará inativa até a próxima sessão.</p>

        {/* Session Summary */}
        <div className="rounded-lg bg-parchment border border-moss-green/20 p-4 space-y-3">
          <p className="text-xs font-semibold text-stone-gray uppercase tracking-wide">Resumo da Sessão</p>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2">
              <Hash className="w-3.5 h-3.5 text-accent-ink shrink-0" />
              <div>
                <p className="text-xs text-warm-gray">Sessão</p>
                <p className="text-sm font-semibold text-stone-gray">#{session.sessionNumber}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-accent-ink shrink-0" />
              <div>
                <p className="text-xs text-warm-gray">Duração</p>
                <p className="text-sm font-semibold text-stone-gray">{duration}</p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Save State Toggle */}
          <label className="flex items-start gap-3 cursor-pointer group">
            <div className="mt-0.5">
              <input
                type="checkbox"
                checked={saveState}
                onChange={(e) => setSaveState(e.target.checked)}
                disabled={isSubmitting}
                className="w-4 h-4 rounded-sm border-moss-green/30 text-brand-ink focus:ring-moss-green/50 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Save className="w-3.5 h-3.5 text-brand-ink" />
                <span className="text-sm font-medium text-stone-gray">Salvar estado do jogo</span>
              </div>
              <p className="text-xs text-warm-gray mt-0.5">
                Guarda um registro dos tokens do mapa atual, do clima e da camada espiritual junto ao histórico desta sessão. A partida sempre continua a partir da mesa atual.
              </p>
            </div>
          </label>

          {/* Session Notes */}
          <div>
            <label className="block text-xs font-medium text-stone-gray mb-1.5">
              Anotações da Sessão
              <span className="ml-1 font-normal text-warm-gray">(opcional)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSubmitting}
              rows={3}
              maxLength={2000}
              placeholder="O que aconteceu nesta sessão? Alguma anotação para a próxima..."
              className="input-cozy w-full resize-none text-sm"
            />
            <p className="text-xs text-warm-gray mt-1 text-right">{notes.length}/2000</p>
            <p className="text-xs text-warm-gray/70 mt-1">
              Salvo com esta sessão e exibido para todos na campanha em
              <span className="font-medium"> Sessão → Sessões Anteriores</span>, para que os jogadores
              possam relembrar o que aconteceu.
            </p>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              variant="secondary"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={isSubmitting}
              icon={Square}
              className="text-sm"
            >
              {isSubmitting ? 'Encerrando...' : 'Encerrar Sessão'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
