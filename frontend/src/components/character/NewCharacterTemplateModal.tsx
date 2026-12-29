/**
 * NewCharacterTemplateModal
 * Publishes a new shareable starter sheet.
 *
 * The sheet itself starts from the same blank the character-creation flow uses,
 * fetched from the backend so it arrives with every field its game system
 * requires. The author then fills it in through the normal sheet editor.
 */

import { useState } from 'react';
import { FileText } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import api from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { refetchGameSystemsAfterRefusal } from '@/hooks/queries';
import { canNamePackage, gameSystemName } from '@/constants/game-systems';
import { packageSheetWithoutRetired } from '@/utils/rules/packageRetired';
import { groupedOfferedSystems, offeredSystems } from '@/game-systems/registry';
import { useInstalledSystems } from '@/hooks/useInstalledSystems';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Field from '@/components/ui/Field';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { pictureForTemplate, TEMPLATE_PUBLISHED_WITHOUT_PICTURE } from '@/utils/templatePicture';

interface NewCharacterTemplateModalProps {
  onClose: () => void;
  onCreated: () => void;
  /** Prefill from an existing sheet — used by "Save as Template". */
  initial?: {
    name?: string;
    gameSystem?: string | null;
    data?: unknown;
    tokenImageUrl?: string | null;
  };
}

export default function NewCharacterTemplateModal({
  onClose,
  onCreated,
  initial,
}: NewCharacterTemplateModalProps) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  // The systems offered change as the list of installed ones arrives or is fetched again.
  useInstalledSystems();
  const offered = offeredSystems();

  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState('');
  const [gameSystem, setGameSystem] = useState(initial?.gameSystem ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When prefilled from an existing sheet the system is fixed — the data only
  // makes sense against the system it was written for.
  const systemLocked = initial?.data !== undefined;
  // The server takes a new template only on a system offered for one: a
  // sheet of a disabled package, say, cannot be saved as a template.
  const lockedSystemRefused = systemLocked && !!gameSystem && !offered.some((entry) => entry.id === gameSystem);

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError('O nome do modelo é obrigatório');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      // A package sheet's values no longer on the sheet are its own: a template takes none.
      let data = canNamePackage(gameSystem) ? packageSheetWithoutRetired(initial?.data) : initial?.data;

      // No sheet supplied: start from the backend's blank for this system so
      // every required field is present, exactly as character creation does.
      if (data === undefined) {
        const systemParam = gameSystem || 'null';
        const starter = await api.getStarterSheet(systemParam, 'blank');
        data = starter.data ?? {};
      }

      // A character's picture goes with it only when everyone can load it.
      const tokenImageUrl = await pictureForTemplate(initial?.tokenImageUrl);

      await api.createCharacterTemplate({
        name: name.trim(),
        description: description.trim() || null,
        gameSystem: gameSystem || null,
        tokenImageUrl,
        data,
      });

      if (initial?.tokenImageUrl && !tokenImageUrl) {
        showToast(TEMPLATE_PUBLISHED_WITHOUT_PICTURE, 'warning');
      } else {
        showToast('Modelo publicado', 'success');
      }
      onCreated();
    } catch (err) {
      const message =
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Falha ao criar o modelo';
      setError(message);
      // A package disabled or updated meanwhile: the list is fetched again,
      // and a package it no longer offers is no longer chosen, unless the
      // sheet being saved holds it. The server's message stays shown.
      const tried = gameSystem;
      await refetchGameSystemsAfterRefusal(queryClient, err, tried);
      if (!systemLocked && tried && !offeredSystems().some((entry) => entry.id === tried)) setGameSystem('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial?.data !== undefined ? 'Salvar como Modelo' : 'Novo Modelo de Personagem'}
      icon={FileText}
      closeDisabled={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} loading={saving} disabled={lockedSystemRefused}>
            Publicar Modelo
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-secondary">
          Modelos ficam visíveis para todos nesta instância. Qualquer pessoa pode copiar um para
          criar um personagem próprio; apenas você pode editá-lo ou removê-lo.
        </p>

        <Field label="Nome do modelo" required error={error}>
          {(props) => (
            <Input
              {...props}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex.: Guerreiro Iniciante"
              maxLength={200}
            />
          )}
        </Field>

        <Field
          label="Descrição"
          hint="Para que serve este modelo e a quem ele se destina — exibido no cartão."
        >
          {(props) => (
            <Textarea
              {...props}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Um personagem corpo a corpo direto ao ponto, ótimo para uma primeira sessão."
            />
          )}
        </Field>

        <Field
          label="Sistema de jogo"
          hint={
            systemLocked
              ? 'Obtido da ficha a partir da qual este modelo foi criado.'
              : 'Fixo após a publicação, da mesma forma que funciona para personagens.'
          }
          error={lockedSystemRefused
            ? 'O sistema de jogo desta ficha não está disponível para novos modelos neste servidor, portanto ela não pode ser salva como modelo.'
            : undefined}
        >
          {(props) => (
            <Select
              {...props}
              value={gameSystem ?? ''}
              disabled={systemLocked}
              onChange={(e) => setGameSystem(e.target.value)}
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
              {/* The system of the sheet saved as a template, when it is offered no longer: the server says whether it takes it. */}
              {gameSystem && !offered.some((entry) => entry.id === gameSystem) && (
                <option value={gameSystem}>{gameSystemName(gameSystem)}</option>
              )}
            </Select>
          )}
        </Field>
      </div>
    </Modal>
  );
}
