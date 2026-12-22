/**
 * Files in the uploads folder that no asset names, for an admin to find and
 * delete. Such a file is left when an asset's file could not be removed with
 * it, or when a restored backup brings back files its database does not know.
 * Nothing in CozyVTT can show or reach one, so without this it stays on disk
 * until someone looks through the folder by hand.
 *
 * Checking lists them and changes nothing. Deleting asks first and sends the
 * files listed; the server deletes each one only if no asset names it then.
 */
import { useState } from 'react';
import { FileX, Loader2, Search } from 'lucide-react';
import { api } from '@/services/api';
import { apiErrorMessage } from '@/utils/errors';
import { formatDateTime, formatFileSize } from '@/utils/format';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import type { OrphanedFilesDeletion, OrphanedFilesReport } from '@/types';

const plural = (count: number, one: string, many: string) => `${count.toLocaleString()} ${count === 1 ? one : many}`;

function deletionSummary(result: OrphanedFilesDeletion): string {
  const parts = [`${plural(result.deleted.length, 'arquivo excluído', 'arquivos excluídos')}.`];
  if (result.skipped.length > 0) {
    parts.push(
      `${result.skipped.length.toLocaleString()} ${result.skipped.length === 1 ? 'foi mantido porque não é mais um arquivo órfão' : 'foram mantidos porque não são mais arquivos órfãos'}.`
    );
  }
  if (result.failed.length > 0) {
    parts.push(
      `${plural(result.failed.length, 'arquivo não pôde ser excluído', 'arquivos não puderam ser excluídos')}; o log do servidor indica o motivo.`
    );
  }
  return parts.join(' ');
}

export default function OrphanedFilesPanel() {
  const [report, setReport] = useState<OrphanedFilesReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  const check = async () => {
    setChecking(true);
    setError('');
    setResult('');
    try {
      setReport(await api.listOrphanedFiles());
    } catch (err: unknown) {
      setError(apiErrorMessage(err) ?? 'Falha ao verificar a pasta de uploads');
    } finally {
      setChecking(false);
    }
  };

  const remove = async () => {
    if (!report) return;
    setDeleting(true);
    setError('');
    try {
      const outcome = await api.deleteOrphanedFiles(report.files.map((f) => f.path));
      // Deleted, or no longer leftover files: either way not listed any more.
      const gone = new Set([...outcome.deleted, ...outcome.skipped]);
      const removed = report.files.filter((f) => gone.has(f.path));
      setReport({
        ...report,
        files: report.files.filter((f) => !gone.has(f.path)),
        total: report.total - removed.length,
        totalBytes: report.totalBytes - removed.reduce((sum, f) => sum + f.size, 0),
      });
      setResult(deletionSummary(outcome));
    } catch (err: unknown) {
      setError(apiErrorMessage(err) ?? 'Falha ao excluir os arquivos');
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  };

  const listed = report?.files.length ?? 0;

  return (
    <section className="glass-panel p-5 mt-6" aria-labelledby="orphaned-files-heading">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
        <div className="max-w-2xl">
          <h3 id="orphaned-files-heading" className="text-base font-semibold text-brand-ink flex items-center gap-2">
            <FileX className="w-4 h-4" aria-hidden="true" />
            Arquivos Órfãos
          </h3>
          <p className="text-xs text-warm-gray mt-1">
            Arquivos na pasta de uploads que não pertencem a nenhum recurso, como um arquivo que não pôde ser removido
            quando seu recurso foi excluído ou trazido de volta por um backup restaurado. Nada no Arcanasheet os utiliza.
            A verificação apenas os lista; nada é excluído até você confirmar.
          </p>
        </div>
        <Button onClick={check} disabled={checking || deleting} variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3">
          {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Search className="w-3.5 h-3.5" aria-hidden="true" />}
          Verificar Arquivos Órfãos
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger-ink bg-danger/10 border border-danger/30 rounded-lg p-3 mt-3">{error}</p>
      )}
      {result && (
        <p role="status" className="text-sm text-brand-ink bg-moss-green/10 border border-moss-green/30 rounded-lg p-3 mt-3">{result}</p>
      )}

      {report && (
        <div className="mt-3 space-y-3 text-sm">
          {report.total === 0 ? (
            <p className="text-warm-gray">Nenhum arquivo órfão. Todos os arquivos na pasta de uploads pertencem a um recurso.</p>
          ) : (
            <>
              <p className="text-stone-gray">
                {plural(report.total, 'arquivo órfão', 'arquivos órfãos')}, {formatFileSize(report.totalBytes)} no total.
                {report.total > listed && ` Os primeiros ${listed.toLocaleString()} estão listados; exclua-os e verifique novamente para ver o restante.`}
              </p>
              {listed > 0 && (
                <div className="max-h-72 overflow-auto rounded-lg border border-warm-gray/20">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-warm-gray/20 bg-moss-green/5 text-left text-warm-gray uppercase tracking-wide">
                        <th className="px-3 py-2 font-semibold">Arquivo</th>
                        <th className="px-3 py-2 font-semibold whitespace-nowrap">Tamanho</th>
                        <th className="px-3 py-2 font-semibold whitespace-nowrap">Última modificação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.files.map((f) => (
                        <tr key={f.path} className="border-b border-warm-gray/10 last:border-0">
                          <td className="px-3 py-1.5 font-mono break-all text-stone-gray">{f.path}</td>
                          <td className="px-3 py-1.5 whitespace-nowrap text-warm-gray">{formatFileSize(f.size)}</td>
                          <td className="px-3 py-1.5 whitespace-nowrap text-warm-gray">{formatDateTime(f.modifiedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {listed > 0 && (
                <Button onClick={() => setConfirming(true)} disabled={deleting} variant="danger" className="text-sm py-1.5 px-3">
                  {`Excluir ${plural(listed, 'Arquivo', 'Arquivos')}`}
                </Button>
              )}
            </>
          )}
          {report.recent > 0 && (
            <p className="text-xs text-warm-gray">
              Mais {report.recent.toLocaleString()} {report.recent === 1 ? 'arquivo foi modificado' : 'arquivos foram modificados'} nos últimos {report.minimumAgeMinutes} minutos e{' '}
              {report.recent === 1 ? 'não está listado' : 'não estão listados'}, pois um envio ainda pode estar em andamento. Verifique novamente mais tarde.
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirming}
        title="Excluir Arquivos Órfãos"
        message={`Excluir ${plural(listed, 'o arquivo listado', 'os arquivos listados')} do servidor? Nenhum recurso faz referência a eles, portanto nada no Arcanasheet os utiliza, mas arquivos excluídos não podem ser recuperados sem um backup da pasta de uploads. Cada arquivo é verificado novamente antes e mantido caso passe a pertencer a algum recurso.`}
        confirmLabel="Excluir Arquivos"
        variant="danger"
        isLoading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </section>
  );
}
