/**
 * Restoring the version of a package its last update replaced: what the
 * server says the restore would install and change (its preview, asked for
 * when the panel opens), then **Restore** once the administrator has read
 * it. A restore is an update back to that version, held to the same rules,
 * so the preview is shown as an update's is (ChangesFromInstalled) and a
 * refusal as the server sent it. Afterwards the version it replaced is the
 * one a restore puts back, so a second restore goes forward again: the
 * sentence about what restoring does is shown with the preview only, and the
 * result names the version installed now.
 */

import { useEffect, useState } from 'react';
import { History, Loader2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { adminService } from '@/services/admin.service';
import type { AdminGameSystem, CreatureValueCounts, PackageChangeReport, PackageSummary, RetiredValueCounts } from '@/types/adminGameSystems';
import { readChangeReport, readCreatureValues, readRefusal, readRetiredValues, type GameSystemRefusal } from './answers';
import { BackupNotice } from './BackupNotice';
import { ChangeReport } from './ChangeReport';
import { ChangesFromInstalled, listIsStale } from './PackageFilePanel';
import { RefusalNotice, creatureMovedSentences, movedSentences } from './RefusalNotice';

interface RestorePanelProps {
  system: AdminGameSystem;
  /** The package's name as the row shows it. */
  name: string;
  /** The version a restore puts back, as the list gives it. */
  version: string;
  onChanged: (id: string) => void;
  /** Opens the Admin Panel's Backups tab, which the preview offers. */
  onOpenBackups?: () => void;
}

type Preview = { kind: 'loading' } | { kind: 'ready'; summary: PackageSummary } | { kind: 'refused'; refusal: GameSystemRefusal };

export function RestorePanel({ system, name, version, onChanged, onOpenBackups }: RestorePanelProps) {
  // The version this panel was opened to put back: after the restore the list names the one it replaced.
  const [putBack] = useState(version);
  const [preview, setPreview] = useState<Preview>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<GameSystemRefusal | null>(null);
  const [result, setResult] = useState<{ message: string; installed: string; changes: PackageChangeReport | null; moved: RetiredValueCounts | null; creatureValues: CreatureValueCounts | null } | null>(null);

  useEffect(() => {
    let current = true;
    adminService.previewGameSystemRestore(system.id).then(
      (summary) => { if (current) setPreview({ kind: 'ready', summary }); },
      (err: unknown) => { if (current) setPreview({ kind: 'refused', refusal: readRefusal(err, 'Falha ao ler a versão anterior') }); },
    );
    return () => { current = false; };
  }, [system.id]);

  const restore = async () => {
    if (busy) return;
    setRefusal(null);
    setBusy(true);
    try {
      const answer = await adminService.restoreGameSystem(system.id);
      setResult({
        message: answer.message, installed: answer.system.version ?? putBack, changes: readChangeReport(answer.changes), moved: readRetiredValues(answer.retiredValues), creatureValues: readCreatureValues(answer.creatureValues),
      });
      onChanged(system.id);
    } catch (err) {
      setRefusal(readRefusal(err, 'Falha ao restaurar o sistema de jogo'));
      if (listIsStale(err)) onChanged(system.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={`Restaurar ${name}`} className="space-y-3 text-xs">
      {result === null && (
        <p className="text-stone-gray wrap-anywhere">
          {`Restaurar reinstala a versão ${putBack}, que foi substituída pela última atualização. Funciona como uma atualização para essa versão: os personagens e modelos em ${name} são convertidos para ela, e a versão instalada agora passa a ser a versão disponível para uma futura restauração.`}
        </p>
      )}
      {/* Always on the page, so a screen reader hears the reading start and finish and the answer arrive. */}
      <div role="status" className="space-y-3 empty:hidden">
        {preview.kind === 'loading' && (
          <p className="flex items-center gap-2 text-warm-gray">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            Lendo a versão anterior…
          </p>
        )}
        {preview.kind === 'ready' && result === null && <p className="sr-only">A pré-visualização está pronta.</p>}
        {result && (
          <div className="bg-moss-green/10 border border-moss-green/30 rounded-lg p-3 space-y-2 text-stone-gray">
            <p className="text-brand-ink">{result.message}</p>
            <p className="wrap-anywhere">{`A versão ${result.installed} está instalada agora.`}</p>
            {result.changes !== null && <ChangeReport report={result.changes} />}
            {result.moved !== null && movedSentences(result.moved).map((line) => <p key={line}>{line}</p>)}
            {result.creatureValues !== null && creatureMovedSentences(result.creatureValues).map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
      </div>
      {preview.kind === 'refused' && <RefusalNotice refusal={preview.refusal} />}
      {preview.kind === 'ready' && preview.summary.installed !== null && result === null && (
        <>
          <ChangesFromInstalled installed={preview.summary.installed} version={preview.summary.version} restoring />
          <BackupNotice onOpenBackups={onOpenBackups} disabled={busy}>
            Baixe um backup primeiro: uma restauração altera os dados de personagens e criaturas e só pode ser desfeita restaurando um backup.
          </BackupNotice>
          <Button onClick={() => { void restore(); }} disabled={busy} className="flex items-center gap-2 text-sm py-1.5 px-3">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <History className="w-3.5 h-3.5" aria-hidden="true" />}
            Restaurar
          </Button>
        </>
      )}
      {refusal && <RefusalNotice refusal={refusal} />}
    </section>
  );
}

export default RestorePanel;
