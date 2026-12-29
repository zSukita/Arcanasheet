/**
 * CharacterTemplatesPage
 * Browse, publish and copy shareable starter sheets.
 *
 * Every template on the instance is visible to every user — that is the point
 * of the feature. What varies is who may *edit* one: its author, an admin, or
 * a user holding the templateEditor permission.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Home, Plus, Search, X, Loader2, Pencil, Trash2, Copy, Upload, User as UserIcon } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useCharacterTemplatesQuery, refetchGameSystemsAfterRefusal, storeCharacterInList } from '@/hooks/queries';
import { useToast } from '@/contexts/ToastContext';
import api from '@/services/api';
import type { CharacterTemplate, CharacterTemplateSummary } from '@/types';
import { canModifyTemplate } from '@/utils/templatePermissions';
import { apiErrorMessage } from '@/utils/errors';
import { FLEXIBLE_SYSTEM_LABEL, UNSUPPORTED_SYSTEM_LABEL, isSupportedOrNoSystem } from '@/constants/game-systems';
import { isKnownSystem, groupedOfferedSystems, systemEntry } from '@/game-systems/registry';
import { useInstalledSystems } from '@/hooks/useInstalledSystems';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import NewCharacterTemplateModal from '@/components/character/NewCharacterTemplateModal';
import CharacterTemplateEditorModal from '@/components/character/CharacterTemplateEditorModal';
import ImportCharacterModal from '@/components/character/ImportCharacterModal';

export default function CharacterTemplatesPage() {
  // Names an installed package's templates, and filters by it, once the list of systems arrives.
  useInstalledSystems();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [systemFilter, setSystemFilter] = useState('');
  const [mineOnly, setMineOnly] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState<CharacterTemplate | null>(null);
  const [deleting, setDeleting] = useState<CharacterTemplateSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [usingId, setUsingId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const templatesQuery = useCharacterTemplatesQuery({
    search: search || undefined,
    gameSystem: systemFilter || undefined,
    mine: mineOnly || undefined,
  });

  const templates = templatesQuery.data?.templates ?? [];

  /** Mirrors the server rule — see utils/templatePermissions. */
  const canModify = (template: CharacterTemplateSummary) => canModifyTemplate(user, template);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['character-templates'] });

  /** Open the editor on a template, fetched with its sheet: the list carries none. */
  const handleEdit = async (summary: CharacterTemplateSummary) => {
    setOpeningId(summary.id);
    try {
      setEditing(await api.getCharacterTemplate(summary.id));
    } catch {
      showToast('Falha ao abrir o modelo', 'error');
    } finally {
      setOpeningId(null);
    }
  };

  /** Copy a template into a character owned by the current user. */
  const handleUse = async (summary: CharacterTemplateSummary) => {
    setUsingId(summary.id);
    try {
      // The list carries no sheets, so the template is fetched with its own.
      const template = await api.getCharacterTemplate(summary.id);
      const created = await api.createCharacter({
        name: template.name,
        gameSystem: template.gameSystem ?? undefined,
        data: systemEntry(template.gameSystem).sheetForNewCharacter(template.data) as never,
        tokenImageUrl: template.tokenImageUrl ?? undefined,
      });
      storeCharacterInList(queryClient, created.character);
      showToast(`"${created.character.name}" criado a partir deste modelo`, 'success');
      navigate(`/characters/${created.character.id}/edit`);
    } catch (err) {
      // The server says why, such as an account already at its most characters.
      showToast(apiErrorMessage(err) || 'Falha ao criar um personagem a partir deste modelo', 'error');
      void refetchGameSystemsAfterRefusal(queryClient, err, summary.gameSystem);
    } finally {
      setUsingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await api.deleteCharacterTemplate(deleting.id);
      showToast('Modelo excluído', 'success');
      setDeleting(null);
      refresh();
    } catch {
      showToast('Falha ao excluir o modelo', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-page bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20">
      <div className="bg-moss-green/10 border-b border-moss-green/20">
        <div className="max-w-7xl mx-auto px-6 py-6">
          {/* Wraps so the buttons drop below the heading on a phone too
              narrow for both. */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Button
                onClick={() => navigate('/dashboard')}
                variant="secondary"
                className="flex items-center gap-2"
                title="Voltar ao Painel"
              >
                <Home className="w-5 h-5" />
                <span className="hidden sm:inline">Painel</span>
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-brand-ink mb-2">Modelos de Personagem</h1>
                <p className="text-stone-gray">
                  Fichas iniciais compartilhadas nesta instância — copie uma ou publique a sua
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* A character export is a sheet plus a game system, which is
                  exactly what a template holds — including one exported from a
                  different instance. */}
              <Button
                onClick={() => setShowImport(true)}
                variant="secondary"
                className="flex items-center gap-2"
                title="Publicar um JSON de personagem como modelo"
              >
                <Upload className="w-5 h-5" />
                <span className="hidden sm:inline">Importar</span>
              </Button>
              <Button onClick={() => setShowCreate(true)} className="flex items-center gap-2">
                <Plus className="w-5 h-5" />
                <span className="max-sm:sr-only">Novo Modelo</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <main id="main-content" className="max-w-7xl mx-auto px-6 py-8">
        {/* Filters */}
        <div className="bg-parchment/50 border border-moss-green/20 rounded-xl p-4 mb-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-gray/60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar modelos..."
                aria-label="Buscar modelos"
                className="input-cozy w-full pl-9 pr-9"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-gray/60 hover:text-brand-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <select
              value={systemFilter}
              onChange={(e) => setSystemFilter(e.target.value)}
              aria-label="Filtrar por sistema de jogo"
              className="input-cozy lg:w-64"
            >
              <option value="">Todos os sistemas de jogo</option>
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
                      <option value="flexible">{flexibleLabel}</option>
                    </optgroup>
                  </>
                );
              })()}
            </select>

            <label className="flex items-center gap-2 text-sm text-stone-gray cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={mineOnly}
                onChange={(e) => setMineOnly(e.target.checked)}
                className="accent-moss-green"
              />
              Apenas os meus
            </label>
          </div>
        </div>

        {templatesQuery.isPending ? (
          <div className="flex items-center justify-center py-16 text-stone-gray">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Carregando modelos...
          </div>
        ) : templatesQuery.error ? (
          <EmptyState
            title="Falha ao carregar modelos"
            description="Verifique sua conexão e tente novamente."
            action={<Button onClick={() => templatesQuery.refetch()}>Tentar novamente</Button>}
          />
        ) : templates.length === 0 ? (
          <EmptyState
            title={search || systemFilter || mineOnly ? 'Nenhum modelo corresponde aos filtros' : 'Nenhum modelo ainda'}
            description={
              search || systemFilter || mineOnly
                ? 'Tente limpar a busca ou os filtros.'
                : 'Publique uma ficha inicial para que outros possam criar personagens a partir dela — útil para jogadores novos no sistema ou que ainda não entraram na sua campanha.'
            }
            action={
              !(search || systemFilter || mineOnly) && (
                <Button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Novo Modelo
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.map((template) => (
              <article
                key={template.id}
                className="bg-parchment/50 border border-moss-green/20 rounded-xl p-4 shadow-md hover:shadow-xl transition-shadow flex flex-col"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-12 h-12 rounded-lg bg-moss-green/10 border border-moss-green/30 flex items-center justify-center overflow-hidden shrink-0">
                    {template.tokenImageUrl ? (
                      <img
                        src={template.tokenImageUrl}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserIcon className="w-5 h-5 text-brand-ink/40" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="font-semibold text-brand-ink truncate">{template.name}</h2>
                    <p className="text-xs text-warm-gray truncate">
                      {template.gameSystem
                        ? isKnownSystem(template.gameSystem) ? systemEntry(template.gameSystem).shortLabel : UNSUPPORTED_SYSTEM_LABEL
                        : FLEXIBLE_SYSTEM_LABEL}
                      {' · '}
                      {template.createdBy?.displayName ?? 'Autor desconhecido'}
                    </p>
                  </div>
                </div>

                {template.description && (
                  <p className="text-sm text-stone-gray mb-4 line-clamp-3">{template.description}</p>
                )}

                <div className="flex items-center gap-2 mt-auto pt-2">
                  {/* A template of a system CozyVTT no longer supports makes no character. */}
                  {isSupportedOrNoSystem(template.gameSystem) && (
                    <Button
                      onClick={() => handleUse(template)}
                      loading={usingId === template.id}
                      className="flex items-center gap-1.5 flex-1"
                    >
                      <Copy className="w-4 h-4" />
                      Usar
                    </Button>
                  )}

                  {canModify(template) && (
                    <>
                      <Button
                        onClick={() => handleEdit(template)}
                        loading={openingId === template.id}
                        variant="secondary"
                        iconOnly
                        aria-label={`Editar ${template.name}`}
                        title="Editar este modelo"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        onClick={() => setDeleting(template)}
                        variant="secondary"
                        iconOnly
                        aria-label={`Excluir ${template.name}`}
                        title="Excluir este modelo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {showCreate && (
        <NewCharacterTemplateModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            refresh();
          }}
        />
      )}

      {showImport && (
        <ImportCharacterModal
          mode="template"
          existingCharacterNames={templates.map((t) => t.name)}
          onClose={() => setShowImport(false)}
          onImport={async ({ name, gameSystem, data, description, packageVersion }) => {
            const created = await api.createCharacterTemplate({ name, gameSystem, data, description, packageVersion });
            showToast('Modelo publicado a partir do arquivo importado', 'success');
            refresh();
            return created.data;
          }}
        />
      )}

      {editing && (
        <CharacterTemplateEditorModal
          template={editing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}

      <ConfirmDialog
        isOpen={deleting !== null}
        title="Excluir este modelo?"
        message={
          deleting
            ? `"${deleting.name}" será removido para todos. Personagens já criados a partir dele não serão afetados.`
            : ''
        }
        confirmLabel="Excluir"
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
