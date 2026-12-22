/**
 * One system in the Game Systems tab: its name, version, authors and
 * licence, its id (small selectable text, to quote in a report), and how many
 * campaigns, characters, templates and creatures are on it. A system CozyVTT ships is marked as part of CozyVTT and has no
 * controls. A package has Disable or Enable, Update, Restore version X once
 * an update has replaced a version, and Remove. Remove first asks the
 * server what is on the package: one nothing is on is removed after a plain
 * question, one that something is on only after the administrator types its
 * id (RemovalDialog), and its conversion is the server's.
 *
 * A package's name, authors, licence and description are its author's text,
 * shown as text or in a control's accessible name.
 */

import { useState } from 'react';
import { History, Loader2, Power, RefreshCw, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';
import { adminService } from '@/services/admin.service';
import { gameSystemName } from '@/constants/game-systems';
import type { AdminGameSystem, RemovalPreview } from '@/types/adminGameSystems';
import { readRefusal, type GameSystemRefusal } from './answers';
import { PackageFilePanel, listIsStale } from './PackageFilePanel';
import { COUNT_LABELS, RefusalNotice } from './RefusalNotice';
import { RestorePanel } from './RestorePanel';
import { RemovalDialog } from './RemovalDialog';

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-warm-gray">{label}</dt>
      <dd className="text-stone-gray wrap-anywhere">{value}</dd>
    </div>
  );
}

interface GameSystemRowProps {
  system: AdminGameSystem;
  onChanged: (id: string) => void;
  /** Opens the Admin Panel's Backups tab, which the removal's confirmation offers. */
  onOpenBackups?: () => void;
}

export function GameSystemRow({ system, onChanged, onOpenBackups }: GameSystemRowProps) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState<'enable' | 'counting' | 'remove' | null>(null);
  const [refusal, setRefusal] = useState<GameSystemRefusal | null>(null);
  const [updating, setUpdating] = useState(false);
  const [restoring, setRestoring] = useState(false);
  /** What the server said is on the package, while its removal is being confirmed. */
  const [removal, setRemoval] = useState<RemovalPreview | null>(null);
  const name = system.builtIn ? gameSystemName(system.id) : system.name ?? system.id;

  const setEnabled = async (enabled: boolean) => {
    setRefusal(null);
    setBusy('enable');
    try {
      const { message } = await adminService.setGameSystemEnabled(system.id, enabled);
      showToast(message, 'success');
      onChanged(system.id);
    } catch (err) {
      setRefusal(readRefusal(err, 'Falha ao alterar o sistema de jogo'));
      if (listIsStale(err)) onChanged(system.id);
    } finally {
      setBusy(null);
    }
  };

  /** Asks the server what is on the package, then asks the administrator. */
  const askToRemove = async () => {
    setRefusal(null);
    setBusy('counting');
    try {
      setRemoval(await adminService.gameSystemRemoval(system.id));
    } catch (err) {
      setRefusal(readRefusal(err, 'Falha ao contar o que usa este sistema de jogo'));
      if (listIsStale(err)) onChanged(system.id);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (removal === null) return;
    const convert = removal.inUse;
    setRefusal(null);
    setBusy('remove');
    try {
      await (convert ? adminService.removeGameSystem(system.id, system.id) : adminService.removeGameSystem(system.id));
      setRemoval(null);
      showToast(convert ? 'Sistema de jogo removido e os itens que o usavam foram convertidos' : 'Sistema de jogo removido', 'success');
      onChanged(system.id);
    } catch (err) {
      setRemoval(null);
      setRefusal(readRefusal(err, 'Falha ao remover o sistema de jogo'));
      onChanged(system.id);
    } finally {
      setBusy(null);
    }
  };

  const openBackups = onOpenBackups === undefined ? undefined : () => {
    setRemoval(null);
    onOpenBackups();
  };

  return (
    <li className="px-4 py-3 border-b border-warm-gray/10 last:border-b-0 space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h4 className="font-semibold text-brand-ink text-sm min-w-0 wrap-anywhere">{name}</h4>
        {/* TODO(ui): a package the server could not load is marked Enabled like a working one, and only the server log says otherwise; the row should say that it could not be loaded, and that updating or removing it goes ahead without it. */}
        {system.builtIn ? (
          <span className="text-xs rounded-full px-2 py-0.5 bg-moss-green/10 text-brand-ink">Integrado ao Arcanasheet</span>
        ) : system.enabled ? (
          <span className="text-xs rounded-full px-2 py-0.5 bg-success/10 text-success-ink">Ativado</span>
        ) : (
          <span className="text-xs rounded-full px-2 py-0.5 bg-warning/10 text-warning-ink">
            Desativado: não é oferecido para novos itens; os existentes continuam funcionando normalmente
          </span>
        )}
      </div>

      {!system.builtIn && system.description !== null && (
        <p className="text-xs text-stone-gray whitespace-pre-wrap wrap-anywhere">{system.description}</p>
      )}

      {!system.builtIn && (
        <p className="text-xs text-warm-gray">
          ID: <span className="font-mono select-all text-stone-gray wrap-anywhere">{system.id}</span>
        </p>
      )}

      <dl className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-x-4 gap-y-1 text-xs">
        {!system.builtIn && (
          <>
            <Detail label="Versão" value={system.version ?? ''} />
            <Detail label="Autores" value={system.authors.join(', ')} />
            <Detail label="Licença" value={system.licenceName ?? ''} />
          </>
        )}
        {COUNT_LABELS.map(([key, label]) => <Detail key={key} label={label} value={system.counts[key].toLocaleString()} />)}
      </dl>

      {!system.builtIn && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => { void setEnabled(!system.enabled); }}
            disabled={busy !== null}
            aria-label={`${system.enabled ? 'Desativar' : 'Ativar'} ${name}`}
            variant="secondary" className="flex items-center gap-1.5 text-xs py-1 px-2"
          >
            {busy === 'enable' ? <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> : <Power className="w-3 h-3" aria-hidden="true" />}
            {system.enabled ? 'Desativar' : 'Ativar'}
          </Button>
          <Button
            onClick={() => setUpdating((open) => !open)}
            aria-label={`Atualizar ${name}`}
            aria-expanded={updating}
            variant="secondary" className="flex items-center gap-1.5 text-xs py-1 px-2"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            Atualizar
          </Button>
          {system.previousVersion !== null && (
            <Button
              onClick={() => setRestoring((open) => !open)}
              aria-label={`Restaurar versão ${system.previousVersion} de ${name}`}
              aria-expanded={restoring}
              variant="secondary" className="flex items-center gap-1.5 text-xs py-1 px-2 wrap-anywhere"
            >
              <History className="w-3 h-3 shrink-0" aria-hidden="true" />
              {`Restaurar versão ${system.previousVersion}`}
            </Button>
          )}
          <Button
            onClick={() => { void askToRemove(); }}
            disabled={busy !== null}
            aria-label={`Remover ${name}`}
            variant="danger" className="flex items-center gap-1.5 text-xs py-1 px-2"
          >
            {busy === 'counting' || busy === 'remove' ? <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> : <Trash2 className="w-3 h-3" aria-hidden="true" />}
            Remover
          </Button>
        </div>
      )}

      {refusal && <RefusalNotice refusal={refusal} />}

      {restoring && !system.builtIn && system.previousVersion !== null && (
        <div className="border border-moss-green/20 rounded-lg p-3 space-y-2">
          <RestorePanel system={system} name={name} version={system.previousVersion} onChanged={onChanged} onOpenBackups={onOpenBackups} />
          <Button onClick={() => setRestoring(false)} variant="ghost" className="text-xs py-1 px-2">Fechar</Button>
        </div>
      )}

      {updating && !system.builtIn && (
        <div className="border border-moss-green/20 rounded-lg p-3 space-y-2">
          <PackageFilePanel mode={{ kind: 'update', system, name }} onChanged={onChanged} onOpenBackups={onOpenBackups} />
          <Button onClick={() => setUpdating(false)} variant="ghost" className="text-xs py-1 px-2">Fechar</Button>
        </div>
      )}

      <ConfirmDialog
        isOpen={removal !== null && !removal.inUse}
        title="Remover sistema de jogo"
        message={`${name} será removido deste servidor. Nada o utiliza no momento, portanto nenhuma campanha, personagem, modelo ou criatura será alterado. O arquivo pode ser importado novamente depois.`}
        confirmLabel="Remover"
        isLoading={busy === 'remove'}
        onConfirm={() => { void remove(); }}
        onCancel={() => setRemoval(null)}
      />
      {removal !== null && removal.inUse && (
        <RemovalDialog
          name={name}
          id={system.id}
          preview={removal}
          busy={busy === 'remove'}
          onConfirm={() => { void remove(); }}
          onCancel={() => setRemoval(null)}
          onOpenBackups={openBackups}
        />
      )}
    </li>
  );
}

export default GameSystemRow;
