/**
 * Your documents: rulebooks, house rules, handouts.
 *
 * Kept apart from the Asset Library on purpose. That page is maps and tokens,
 * things you look at as pictures; a rulebook among them is the clutter this
 * page exists to avoid, and the asset list leaves documents out unless asked
 * for them by type.
 *
 * What you see here is what you may read: your own uploads, anything global,
 * and campaign documents you belong to. Sharing one with a campaign happens
 * from that campaign's settings, where the GM decides.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, ExternalLink, FilePlus, FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import AssetUploadModal from '@/components/assets/AssetUploadModal';
import DocumentReader, { documentFormat, FORMAT_LABEL } from '@/components/documents/DocumentReader';
import NewDocumentDialog from '@/components/documents/NewDocumentDialog';
import { useAssetsQuery } from '@/hooks/queries';
import { useAssetDelete } from '@/hooks/useAssetDelete';
import { useToast } from '@/contexts/ToastContext';
import api from '@/services/api';
import { AssetType, type Asset } from '@/types';
import { assetScopeLabel } from '@/utils/assetUrl';
import { formatFileSize } from '@/utils/format';

export default function DocumentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [page, setPage] = useState(1);
  const [showUpload, setShowUpload] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [reading, setReading] = useState<Asset | null>(null);
  const [toDelete, setToDelete] = useState<Asset | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const query = useAssetsQuery({ page, limit: 24, type: AssetType.DOCUMENT });
  const documents = query.data?.assets ?? [];
  const pagination = query.data?.pagination;

  /**
   * Whether Delete and Edit are offered: exactly when the server will take
   * them, as the asset list says of each document (canChange). The rule turns
   * on facts this page does not have, such as whether the uploader still
   * manages global assets, or who runs the document's campaign.
   */
  const canChange = (doc: Asset) => doc.canChange === true;

  // The page asks "delete this?" itself; if the server then says something still
  // uses the document, this shows where and asks again.
  const documentDelete = useAssetDelete({
    onDeleted: (doc) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      showToast(`"${doc.name}" excluído`, 'success');
    },
    onError: (message) => showToast(message, 'error'),
    failureMessage: 'Não foi possível excluir esse documento.',
  });

  const handleDelete = async () => {
    if (!toDelete) return;
    const doomed = toDelete;
    setToDelete(null);
    setDeletingId(doomed.id);
    try {
      await documentDelete.deleteAsset(doomed);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-page p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="p-2 rounded-lg hover:bg-surface transition-colors"
              aria-label="Voltar ao painel"
            >
              <ArrowLeft className="w-5 h-5 text-ink" />
            </button>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-moss-green/10">
                <BookOpen className="w-6 h-6 text-brand-ink" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold text-brand-ink font-heading">Documentos</h1>
                <p className="text-sm text-warm-gray">Livros de regras, regras da casa e materiais para ler aqui</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowNew(true)}
              className="flex items-center gap-2"
            >
              <FilePlus className="w-4 h-4" />
              <span className="max-sm:sr-only">Escrever um</span>
            </Button>
            <Button type="button" onClick={() => setShowUpload(true)} className="flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Enviar um documento
            </Button>
          </div>
        </div>

        <p className="text-sm text-ink-secondary">
          PDF, texto simples e Markdown, até o limite de tamanho permitido pela sua instância. Quem pode ler
          depende de onde você o coloca: <strong>Pessoal</strong> é apenas seu até que um Mestre o compartilhe
          com uma campanha; <strong>Campanha</strong> pertence àquela mesa e seus membros podem lê-lo;{' '}
          <strong>Global</strong> pode ser lido por todos nesta instância. Texto e Markdown
          podem ser escritos aqui e editados depois; PDFs são arquivos que você envia.
        </p>

        {/* List */}
        {query.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-ink-secondary py-12 justify-center">
            <Loader2 className="w-4 h-4 animate-spin" />
            Carregando seus documentos…
          </div>
        ) : query.isError ? (
          <p className="text-sm text-danger-ink" role="alert">
            Não foi possível carregar seus documentos.
          </p>
        ) : documents.length === 0 ? (
          <div className="glass-panel p-10 text-center">
            <FileText className="w-10 h-10 mx-auto mb-3 text-brand-ink/50" />
            <p className="text-sm font-medium text-brand-ink mb-1">Nenhum documento ainda</p>
            <p className="text-xs text-warm-gray">
              Envie um livro de regras ou uma página de regras da casa e ela ficará disponível para leitura aqui e em qualquer
              campanha com a qual for compartilhada.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {documents.map((doc) => {
              const format = documentFormat(doc.filename);
              return (
                <li
                  key={doc.id}
                  className="glass-panel p-4 flex items-center gap-4"
                >
                  <div className="p-2 rounded-lg bg-moss-green/10 shrink-0">
                    <FileText className="w-6 h-6 text-brand-ink" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => setReading(doc)}
                      className="text-sm font-medium text-brand-ink hover:underline truncate block text-left max-w-full"
                    >
                      {doc.name}
                    </button>
                    <p className="text-xs text-warm-gray truncate">
                      {FORMAT_LABEL[format]} · {formatFileSize(doc.fileSize, { kbDecimals: 0, largest: 'MB' })} · {assetScopeLabel(doc.scope)}
                      {doc.description ? ` · ${doc.description}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setReading(doc)}
                      className="flex items-center gap-2 text-sm"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span className="max-sm:sr-only">Ler</span>
                    </Button>
                    <a
                      href={api.getDocumentUrl(doc.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="touch-target inline-flex items-center justify-center p-2 rounded-lg text-ink-secondary hover:bg-surface transition-colors"
                      aria-label={`Abrir ${doc.name} em uma nova aba`}
                      title="Abrir em uma nova aba"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    {canChange(doc) && (
                      <button
                        type="button"
                        onClick={() => setToDelete(doc)}
                        disabled={deletingId === doc.id}
                        className="touch-target inline-flex items-center justify-center p-2 rounded-lg text-danger-ink hover:bg-danger/10 transition-colors disabled:opacity-40"
                        aria-label={`Excluir ${doc.name}`}
                        title="Excluir"
                      >
                        {deletingId === doc.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {pagination && pagination.total > pagination.limit && (
          <div className="flex items-center justify-center gap-3 text-sm">
            <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Anterior
            </Button>
            <span className="text-ink-secondary">
              Página {pagination.page} de {Math.ceil(pagination.total / pagination.limit)}
            </span>
            <Button
              type="button"
              variant="secondary"
              disabled={page * pagination.limit >= pagination.total}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        )}
      </div>

      <AssetUploadModal
        isOpen={showUpload}
        onClose={() => setShowUpload(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['assets'] });
          showToast('Documento enviado', 'success');
        }}
        defaultType={AssetType.DOCUMENT}
      />

      <DocumentReader
        isOpen={reading !== null}
        onClose={() => setReading(null)}
        documentId={reading?.id ?? null}
        name={reading?.name ?? ''}
        filename={reading?.filename ?? ''}
        canEdit={reading !== null && canChange(reading)}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ['assets'] })}
      />

      <NewDocumentDialog
        isOpen={showNew}
        onClose={() => setShowNew(false)}
        onCreated={(asset) => {
          queryClient.invalidateQueries({ queryKey: ['assets'] });
          showToast(`"${asset.name}" criado`, 'success');
        }}
      />

      <ConfirmDialog
        isOpen={toDelete !== null}
        title="Excluir documento"
        message={`Excluir "${toDelete?.name ?? ''}"? Qualquer campanha com a qual ele foi compartilhado deixará de tê-lo. Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
      {documentDelete.inUseDialog}
    </div>
  );
}
