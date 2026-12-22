/**
 * Choosing a package file, previewing it and sending it: to import a new
 * game system, or to update an installed one with a new version of its file.
 * A campaign archive exported from a campaign on a package may be chosen in
 * its place: the server takes the package file out of it, and that file is
 * previewed and sent as one chosen on its own would be.
 *
 * Preview sends the file to the server, which reads it and installs nothing,
 * and shows what it answers: the file's issues, or what the file holds and
 * its blank sheet, and for an installed id what the file would change on the
 * sheets already stored and how many of them would have values moved to, or
 * brought back from, their values no longer on the sheet, and how many
 * creatures would have values written into their notes (ChangesFromInstalled,
 * which a restore's preview shows too). Import or Update then sends the same bytes the
 * preview read, so what is installed is what was previewed. Every refusal
 * is shown as the server sent it, with the issues, change report and counts
 * it carries.
 */

import { useId, useRef, useState } from 'react';
import { PACKAGE_MAX_BYTES } from '@/constants/sheetLimits';
import { apiErrorStatus } from '@/utils/errors';
import { Eye, Loader2, Upload } from 'lucide-react';
import Button from '@/components/ui/Button';
import { useToast } from '@/contexts/ToastContext';
import { adminService } from '@/services/admin.service';
import type {
  AdminGameSystem, CreatureValueCounts, InstalledComparison, PackageChangeReport, PackagePreview as Preview, PackageSummary, RetiredValueCounts,
} from '@/types/adminGameSystems';
import { readChangeReport, readCreatureValues, readCreaturesOnSystem, readIssues, readRefusal, readRetiredValues, type GameSystemRefusal } from './answers';
import { ChangeReport } from './ChangeReport';
import { PackageIssues } from './PackageIssues';
import { PackagePreview } from './PackagePreview';
import { BackupNotice } from './BackupNotice';
import { OverLimitSheets, RefusalNotice, creatureMovedSentences, creaturesSentence, movedSentences, overLimitSentence } from './RefusalNotice';

export type PackageFileMode = { kind: 'import' } | { kind: 'update'; system: AdminGameSystem; name: string };

interface Previewed {
  /** The bytes sent for the preview, sent again on Import or Update. */
  file: File;
  /** The file's text, read only once the server accepted it; null when it could not be read. */
  text: string | null;
  preview: Preview;
}

/**
 * The bytes to send for a chosen file, held so that Import or Update sends
 * what the preview read. A file past the package limit is cut one byte past
 * it without being read, and the server answers it with its own issue.
 */
async function bytesToSend(chosen: File): Promise<File> {
  const type = chosen.type || 'application/json';
  if (chosen.size > PACKAGE_MAX_BYTES) return new File([chosen.slice(0, PACKAGE_MAX_BYTES + 1)], chosen.name, { type });
  return new File([await chosen.arrayBuffer()], chosen.name, { type });
}

/** The name the package file taken out of a campaign archive is sent under, which the server does not read. */
const FROM_ARCHIVE = 'game-system.json';

/** Whether a chosen file is a ZIP archive, as a campaign archive is: its first bytes are "PK". A package's text never starts so. */
async function isArchive(chosen: File): Promise<boolean> {
  const start = new Uint8Array(await chosen.slice(0, 2).arrayBuffer());
  return start.length === 2 && start[0] === 0x50 && start[1] === 0x4b;
}

/** The package file a campaign archive carries, which the server takes out of it, to send as a package file. */
async function packageOutOf(archive: File): Promise<File> {
  const { packageFile } = await adminService.packageFromArchive(archive);
  return new File([packageFile], FROM_ARCHIVE, { type: 'application/json' });
}

/** The text of a file the server accepted, as the server reads it: UTF-8, a byte order mark dropped. Null when it cannot be read. */
async function textOf(file: File): Promise<string | null> {
  try {
    return new TextDecoder().decode(await file.arrayBuffer());
  } catch {
    return null;
  }
}

/**
 * Whether a refusal says the list the tab shows is out of date: the
 * package is gone (404), or something on it or another of its id changed
 * meanwhile (409).
 */
export const listIsStale = (err: unknown): boolean => {
  const status = apiErrorStatus(err);
  return status === 404 || status === 409;
};

/** Whether the file can be sent under the panel's action: a file of the row's own id to Update, one of an id not installed to Import. */
function canSend(summary: PackageSummary, mode: PackageFileMode): boolean {
  return mode.kind === 'update' ? summary.id === mode.system.id : summary.installed === null;
}

/** What a file would change for the installed package of its id. */
function Comparison({ summary, mode }: { summary: PackageSummary; mode: PackageFileMode }) {
  const installed = summary.installed;
  if (mode.kind === 'update' && summary.id !== mode.system.id) {
    return (
      <p className="text-xs text-warning-ink wrap-anywhere">
        {`Este arquivo é de outro sistema de jogo: o ID dele é ${summary.id}, e não ${mode.system.id}.`}
      </p>
    );
  }
  if (installed === null) {
    return mode.kind === 'update'
      ? <p className="text-xs text-warm-gray">Nenhum sistema de jogo com o ID deste arquivo está instalado.</p>
      : null;
  }
  if (mode.kind === 'import') {
    return (
      <p className="text-xs text-warm-gray wrap-anywhere">
        {`Um sistema de jogo com este ID já está instalado, versão ${installed.version ?? 'desconhecida'}. Use Atualizar na linha correspondente para substituí-lo.`}
      </p>
    );
  }
  return <ChangesFromInstalled installed={installed} version={summary.version} />;
}

/**
 * What a new version would change for the installed package: the parts it
 * adds, takes away and changes, how many characters and templates would
 * have values moved to or brought back from their values no longer on the
 * sheet, how many creatures would have values written into their notes,
 * and why the server would refuse it as things stand. A restore's preview
 * is the update back to the version it puts back (`restoring`), and always
 * says that what an update wrote into creatures' notes stays there.
 */
export function ChangesFromInstalled({ installed, version, restoring = false }: { installed: InstalledComparison; version: string; restoring?: boolean }) {
  const changes = readChangeReport(installed.changes);
  const moved = readRetiredValues(installed.retiredValues);
  const creatures = readCreaturesOnSystem({ ...installed });
  const creatureValues = readCreatureValues(installed.creatureValues);
  return (
    <section aria-label={restoring ? 'O que a restauração altera' : 'O que este arquivo altera'} className="space-y-2 text-xs">
      <p className="text-warm-gray wrap-anywhere">
        {`Instalado: versão ${installed.version ?? 'desconhecida'}. ${restoring ? 'Restaurando' : 'Este arquivo'}: versão ${version}.`}
      </p>
      {changes === null
        ? <p className="text-stone-gray">A versão instalada não pôde ser lida, portanto este arquivo não pode ser comparado a ela. Todo valor de uma ficha para o qual a nova versão não tiver campo vai para Valores fora da ficha, e todo valor assim em uma criatura é gravado nas notas dela. Cada valor é mantido sob o nome com que foi salvo, já que a versão antiga não está disponível para fornecer seu rótulo.</p>
        : <ChangeReport report={changes} />}
      {moved !== null && movedSentences(moved).map((line) => <p key={line} className="text-stone-gray">{line}</p>)}
      {creatures !== null && <p className="text-stone-gray">{creaturesSentence(creatures)}</p>}
      {creatureValues !== null && creatureMovedSentences(creatureValues).map((line) => <p key={line} className="text-stone-gray">{line}</p>)}
      {/* Any restore may meet values an update wrote into notes: a part given back, a bound widened back, a type put back. */}
      {restoring && (
        <p className="text-stone-gray">Valores que uma atualização anterior gravou nas notas de criaturas, modelos de token e tokens permanecem nas notas: uma restauração nunca os remove de lá, e os campos de onde vieram começam vazios. O Mestre pode copiar de volta os valores que desejar.</p>
      )}
      {installed.updateRefused && (
        <p className="text-warning-ink">
          {`Como as coisas estão, o servidor recusaria esta ${restoring ? 'restauração' : 'atualização'}: ${heldBackBy(installed)}`}
        </p>
      )}
      {installed.refusal === 'retiredFull' && moved !== null && <OverLimitSheets counts={moved} />}
    </section>
  );
}

/** What the server would refuse an update for: the sheets' records past their limit. */
function heldBackBy(installed: InstalledComparison): string {
  return overLimitSentence(readRetiredValues(installed.retiredValues)?.overLimit ?? 0);
}

interface PackageFilePanelProps {
  mode: PackageFileMode;
  onChanged: (id: string) => void;
  /** Opens the Admin Panel's Backups tab, which an update's preview offers. */
  onOpenBackups?: () => void;
}

export function PackageFilePanel({ mode, onChanged, onOpenBackups }: PackageFilePanelProps) {
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [chosen, setChosen] = useState<File | null>(null);
  const [previewed, setPreviewed] = useState<Previewed | null>(null);
  const [busy, setBusy] = useState<'preview' | 'send' | null>(null);
  const [refusal, setRefusal] = useState<GameSystemRefusal | null>(null);
  const [result, setResult] = useState<{ message: string; changes: PackageChangeReport | null; moved: RetiredValueCounts | null; creatureValues: CreatureValueCounts | null } | null>(null);
  /** Counts the files chosen, so an answer for one no longer chosen is not shown. */
  const choice = useRef(0);

  const reset = () => {
    setPreviewed(null);
    setRefusal(null);
    setResult(null);
  };

  const preview = async () => {
    if (!chosen || busy) return;
    reset();
    setBusy('preview');
    const asked = choice.current;
    try {
      const file = (await isArchive(chosen)) ? await packageOutOf(chosen) : await bytesToSend(chosen);
      if (asked !== choice.current) return;
      const answer = await adminService.previewGameSystem(file);
      const text = answer.ok ? await textOf(file) : null;
      if (asked !== choice.current) return;
      setPreviewed({ file, text, preview: answer.ok ? answer : { ok: false, issues: readIssues(answer.issues) ?? [] } });
    } catch (err) {
      if (asked === choice.current) setRefusal(readRefusal(err, 'Falha ao ler o pacote'));
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    if (!previewed || busy) return;
    setRefusal(null);
    setResult(null);
    setBusy('send');
    try {
      if (mode.kind === 'import') {
        const { message, system } = await adminService.importGameSystem(previewed.file);
        showToast(message, 'success');
        setChosen(null);
        setPreviewed(null);
        if (inputRef.current) inputRef.current.value = '';
        onChanged(system.id);
      } else {
        const answer = await adminService.updateGameSystem(mode.system.id, previewed.file);
        setResult({
          message: answer.message, changes: readChangeReport(answer.changes), moved: readRetiredValues(answer.retiredValues), creatureValues: readCreatureValues(answer.creatureValues),
        });
        setPreviewed(null);
        onChanged(mode.system.id);
      }
    } catch (err) {
      setRefusal(readRefusal(err, mode.kind === 'import' ? 'Falha ao importar o sistema de jogo' : 'Falha ao atualizar o sistema de jogo'));
      const sentId = mode.kind === 'update' ? mode.system.id : previewed.preview.ok ? previewed.preview.summary.id : null;
      if (listIsStale(err) && sentId !== null) onChanged(sentId);
    } finally {
      setBusy(null);
    }
  };

  const accepted = previewed?.preview.ok ? previewed.preview.summary : null;
  const action = mode.kind === 'import' ? 'Importar' : 'Atualizar';

  return (
    <section
      aria-labelledby={mode.kind === 'import' ? titleId : undefined}
      aria-label={mode.kind === 'update' ? `Atualizar ${mode.name}` : undefined}
      className="space-y-3"
    >
      {mode.kind === 'import' && (
        <h3 id={titleId} className="font-semibold text-brand-ink text-sm">Importar um sistema de jogo</h3>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json,.cozyvtt,.zip"
          aria-label="Arquivo de pacote ou arquivo de campanha"
          className="hidden"
          onChange={(e) => {
            choice.current += 1;
            setChosen(e.target.files?.[0] ?? null);
            reset();
          }}
        />
        <Button
          onClick={() => inputRef.current?.click()}
          disabled={busy !== null}
          variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          {chosen ? 'Trocar arquivo' : 'Escolher arquivo'}
        </Button>
        <Button
          onClick={() => { void preview(); }}
          disabled={!chosen || busy !== null}
          variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
        >
          {busy === 'preview' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
          Pré-visualizar
        </Button>
        {chosen && <span className="text-xs text-warm-gray font-mono min-w-0 wrap-anywhere">{chosen.name}</span>}
      </div>
      {!chosen && (
        <p className="text-xs text-warm-gray">
          Um arquivo <span className="font-mono">.json</span> de pacote ou um arquivo de campanha (<span className="font-mono">.cozyvtt</span>) exportado de uma campanha que usa o sistema de jogo.
        </p>
      )}

      {previewed && !previewed.preview.ok && (
        <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-3 text-xs space-y-2">
          <p>O Arcanasheet não consegue ler este arquivo como um pacote de sistema de jogo:</p>
          <PackageIssues issues={previewed.preview.issues} />
        </div>
      )}

      {previewed && accepted && (
        <div className="space-y-3 border border-moss-green/20 rounded-lg p-3">
          <Comparison summary={accepted} mode={mode} />
          <PackagePreview summary={accepted} text={previewed.text} />
          {canSend(accepted, mode) && mode.kind === 'update' && (
            <div className="text-xs">
              <BackupNotice onOpenBackups={onOpenBackups} disabled={busy !== null}>
                Baixe um backup primeiro: uma atualização altera os dados de personagens e criaturas e só pode ser desfeita restaurando um backup.
              </BackupNotice>
            </div>
          )}
          {canSend(accepted, mode) && (
            <Button onClick={() => { void send(); }} disabled={busy !== null} className="flex items-center gap-2 text-sm py-1.5 px-3">
              {busy === 'send' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              {action}
            </Button>
          )}
        </div>
      )}

      {refusal && <RefusalNotice refusal={refusal} />}

      {/* Always on the page, so a screen reader hears a preview start, a preview finish and an answer arrive. */}
      <div role="status" className="space-y-3 empty:hidden">
        {busy === 'preview' && <p className="sr-only">Lendo o arquivo.</p>}
        {previewed && !busy && <p className="sr-only">{previewed.preview.ok ? 'A pré-visualização está pronta.' : 'O arquivo não pôde ser lido como um pacote de sistema de jogo.'}</p>}
        {result && (
          <div className="bg-moss-green/10 border border-moss-green/30 rounded-lg p-3 text-xs space-y-2 text-stone-gray">
            <p className="text-brand-ink">{result.message}</p>
            {result.changes !== null && <ChangeReport report={result.changes} />}
            {result.moved !== null && movedSentences(result.moved).map((line) => <p key={line}>{line}</p>)}
            {result.creatureValues !== null && creatureMovedSentences(result.creatureValues).map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
      </div>
    </section>
  );
}

export default PackageFilePanel;
