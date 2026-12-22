// ============================================
// Delete Character Modal
// Confirmation dialog, warning when the character is in a campaign
// ============================================

import { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import type { CharacterSummary, Campaign } from '@/types';
import { Button, Modal } from '@/components/ui';
import { apiErrorMessage } from '@/utils/errors';
import { gameSystemName } from '@/constants/game-systems';

interface DeleteCharacterModalProps {
  isOpen: boolean;
  character: CharacterSummary | null;
  campaign?: Campaign | null;
  onClose: () => void;
  onConfirm: (characterId: string) => Promise<void>;
}

export default function DeleteCharacterModal({
  isOpen,
  character,
  campaign,
  onClose,
  onConfirm,
}: DeleteCharacterModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleClose = () => {
    if (!loading) {
      setError('');
      onClose();
    }
  };

  if (!character) return null;

  // Check if character is in an active or paused campaign
  const isInActiveCampaign = campaign && (
    campaign.status === 'ACTIVE' || campaign.status === 'PAUSED'
  );

  // Check if character is in preparation/completed/archived campaign
  const isInInactiveCampaign = campaign && (
    campaign.status === 'PREPARATION' ||
    campaign.status === 'COMPLETED' ||
    campaign.status === 'ARCHIVED'
  );

  const statusLabels: Record<string, string> = {
    PREPARATION: 'em preparação',
    ACTIVE: 'ativa',
    PAUSED: 'pausada',
    COMPLETED: 'concluída',
    ARCHIVED: 'arquivada',
    INACTIVE: 'inativa',
  };
  const statusLabel = campaign ? (statusLabels[campaign.status] ?? campaign.status.toLowerCase()) : '';

  // An owner may delete a character in a campaign being played, as the
  // server allows; the dialog warns, naming the campaign.
  const handleConfirm = async () => {
    setError('');
    setLoading(true);

    try {
      await onConfirm(character.id);
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao excluir personagem');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={isOpen} onClose={handleClose} title="Excluir Personagem" icon={Trash2} size="sm" closeDisabled={loading}>
      {/* Error Alert */}
      {error && (
        <div role="alert" className="mb-4 bg-danger/10 border border-danger/30 rounded-lg p-4">
          <p className="text-sm text-danger-ink font-medium">{error}</p>
        </div>
      )}

      {/* Content */}
      <div className="space-y-4">
                {/* Active Campaign Warning */}
                {isInActiveCampaign && (
                  <div className="bg-warm-amber/10 border border-warm-amber/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-accent-ink mb-1">
                          {character.name} está em uma campanha em andamento
                        </h3>
                        <p className="text-sm text-stone-gray">
                          Excluí-lo remove o personagem da lista de <strong>{campaign!.name}</strong>,
                          que está atualmente {statusLabel}, para todos na mesa.
                          Esta ação não pode ser desfeita.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Inactive Campaign Warning */}
                {isInInactiveCampaign && (
                  <div className="bg-warm-amber/10 border border-warm-amber/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-accent-ink mb-1">
                          Personagem Vinculado a uma Campanha
                        </h3>
                        <p className="text-sm text-stone-gray">
                          Este personagem está vinculado a <strong>{campaign!.name}</strong>{' '}
                          ({statusLabel}). Recomenda-se desvincular o personagem antes de excluí-lo.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Unassigned Character Confirmation */}
                {!campaign && (
                  <div className="bg-moss-green/10 border border-moss-green/30 rounded-lg p-4">
                    <p className="text-sm text-stone-gray">
                      Tem certeza de que deseja excluir <strong className="text-brand-ink">{character.name}</strong>?
                      Esta ação não pode ser desfeita.
                    </p>
                  </div>
                )}

                {/* Character Info */}
                <div className="glass-panel p-4">
                  <h3 className="font-semibold text-brand-ink mb-2">Detalhes do Personagem</h3>
                  <dl className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-warm-gray">Nome:</dt>
                      <dd className="text-stone-gray font-medium">{character.name}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-warm-gray">Sistema de Jogo:</dt>
                      <dd className="text-stone-gray font-medium">
                        {gameSystemName(character.gameSystem)}
                      </dd>
                    </div>
                    {campaign && (
                      <div className="flex justify-between">
                        <dt className="text-warm-gray">Campanha:</dt>
                        <dd className="text-stone-gray font-medium">{campaign.name}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

      {/* Actions */}
      <div className="flex gap-3 pt-6">
        <Button
          type="button"
          onClick={handleClose}
          disabled={loading}
          variant="secondary"
          className="flex-1"
        >
          Cancelar
        </Button>

        <Button
          type="button"
          onClick={handleConfirm}
          loading={loading}
          icon={Trash2}
          variant="danger"
          className="flex-1"
        >
          {loading ? 'Excluindo...' : 'Excluir Personagem'}
        </Button>
      </div>
    </Modal>
  );
}
