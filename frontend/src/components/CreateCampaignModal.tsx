// ============================================
// Create Campaign Modal
// Modal dialog for creating a new campaign
// ============================================

import { useState, useCallback, FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import campaignService from '@/services/campaign.service';
import type { Campaign, SystemId } from '@/types';
import { gameSystemName } from '@/constants/game-systems';
import { groupedOfferedSystems, offeredSystems, systemEntry } from '@/game-systems/registry';
import { useInstalledSystems } from '@/hooks/useInstalledSystems';
import { refetchGameSystemsAfterRefusal } from '@/hooks/queries';
import GameSystemBadge from '@/components/common/GameSystemBadge';
import { Button, Modal, Field, Input, Textarea, Select } from '@/components/ui';
import { apiErrorMessage } from '@/utils/errors';
import { CAMPAIGN_LIMITS } from '@/constants/campaignLimits';

interface CreateCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (campaign: Campaign) => void;
}

export default function CreateCampaignModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateCampaignModalProps) {
  const [name, setName] = useState('');
  // The systems offered change as the list of installed ones arrives or is fetched again.
  useInstalledSystems();
  const queryClient = useQueryClient();
  const [gameSystem, setGameSystem] = useState<SystemId | null>(null);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const offered = offeredSystems();
  const chosen = systemEntry(gameSystem);

  const handleClose = useCallback(() => {
    if (!loading) {
      setName('');
      setGameSystem(null);
      setDescription('');
      setError('');
      onClose();
    }
  }, [loading, onClose]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    // The box stops at the server's longest name; an empty one is refused here.
    if (!name.trim()) {
      setError('O nome da campanha é obrigatório');
      return;
    }

    setLoading(true);

    try {
      const campaign = await campaignService.createCampaign({
        name: name.trim(),
        gameSystem: gameSystem || undefined,
        description: description.trim() || undefined,
      });

      // Reset form
      setName('');
      setGameSystem(null);
      setDescription('');

      // Notify parent
      onSuccess(campaign);

      // Close modal
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err) || 'Falha ao criar campanha');
      // A package refused here may have been disabled since the list was
      // fetched: the list is fetched again, and a package it no longer
      // offers is no longer chosen. The server's message stays shown.
      const tried = gameSystem;
      await refetchGameSystemsAfterRefusal(queryClient, err, tried);
      if (tried && !offeredSystems().some((entry) => entry.id === tried)) setGameSystem(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={isOpen} onClose={handleClose} title="Criar Campanha" icon={Plus} closeDisabled={loading}>
      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="mb-4 bg-danger/10 border border-danger/30 rounded-lg p-4"
        >
          <p className="text-sm text-danger-ink font-medium">{error}</p>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nome da Campanha" required hint={`Dê à sua campanha um nome marcante (até ${CAMPAIGN_LIMITS.maxNameLength} caracteres)`}>
          {(field) => (
            <Input
              {...field}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="A Estrada das Lanternas"
              maxLength={CAMPAIGN_LIMITS.maxNameLength}
              disabled={loading}
              data-autofocus
              required
            />
          )}
        </Field>

        <Field label="Sistema de Jogo" hint="Selecione o sistema de jogo desta campanha. Isso define o layout e a validação das fichas de personagem.">
          {(field) => (
            <Select
              {...field}
              value={gameSystem || ''}
              onChange={(e) => setGameSystem(e.target.value || null)}
              disabled={loading}
            >
              {(() => {
                const { builtIn, packages, flexibleLabel } = groupedOfferedSystems();
                return (
                  <>
                    <optgroup label="Sistemas integrados">
                      {builtIn.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                    </optgroup>
                    {packages.length > 0 && (
                      <optgroup label="Pacotes instalados">
                        {packages.map((entry) => (
                          <option key={entry.id} value={entry.id}>
                            {entry.label}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Opção genérica">
                      <option value="">{flexibleLabel}</option>
                    </optgroup>
                  </>
                );
              })()}
              {/* A package chosen and then left out of the list: the server says why when it is sent. */}
              {gameSystem && !offered.some((entry) => entry.id === gameSystem) && (
                <option value={gameSystem}>{gameSystemName(gameSystem)}</option>
              )}
            </Select>
          )}
        </Field>

        {chosen.kind === 'package' && (
          <div className="rounded-lg p-3 border border-ink/10 space-y-2">
            <GameSystemBadge gameSystem={chosen.id} showFull />
            {chosen.description && (
              <p className="text-sm text-ink-muted whitespace-pre-wrap">{chosen.description}</p>
            )}
            <p className="text-xs text-ink-muted">
              Uma campanha criada com um sistema de jogo instalado pelo administrador mantém esse sistema: não será possível trocá-lo por outro depois.
            </p>
          </div>
        )}

        <Field label="Descrição" hint="Breve resumo da história e do cenário da sua campanha">
          {(field) => (
            <Textarea
              {...field}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Uma aventura clássica de fantasia onde heróis buscam um templo esquecido..."
              maxLength={CAMPAIGN_LIMITS.maxDescriptionLength}
              rows={4}
              disabled={loading}
            />
          )}
        </Field>

        {/* Info Box */}
        <div className="rounded-lg p-4 bg-brand/10 border border-brand/30">
          <p className="text-sm text-ink">
            <strong className="text-brand-ink">Nota:</strong> Você será definido automaticamente
            como o Mestre desta campanha. Você poderá convidar jogadores nas configurações da
            campanha.
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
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
            type="submit"
            disabled={!name.trim()}
            loading={loading}
            icon={Plus}
            className="flex-1"
          >
            {loading ? 'Criando...' : 'Criar Campanha'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
