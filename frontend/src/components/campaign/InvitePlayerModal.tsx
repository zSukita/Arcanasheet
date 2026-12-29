/**
 * Invite Player Modal
 *
 * Finds the person to invite by searching for their display name. The server
 * answers at most INVITE_SEARCH_MAX_RESULTS matches: INVITE_SEARCH_MIN_LENGTH
 * or more characters find names that contain them, and fewer find only names
 * that are exactly them, so running a campaign is not a way to list everyone
 * on the instance and a one-letter name can still be found. Renders through
 * the shared Modal's portal, so the sidebar does not clip it.
 */

import { useState, useEffect } from 'react';
import { Mail, Loader2, User as UserIcon, Link2, Copy, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '@/services/api';
import { useServerConfigQuery } from '@/hooks/queries';
import { useToast } from '@/contexts/ToastContext';
import type { FriendEntry, InvitableUser } from '@/types';
import { Button, Modal, Field, Input } from '@/components/ui';
import { apiErrorMessage, errorSummary } from '@/utils/errors';
import { INVITE_SEARCH_MIN_LENGTH, INVITE_SEARCH_MAX_RESULTS } from '@/constants/inviteSearchLimits';

/** How long typing has to pause before a search goes out. */
const SEARCH_DELAY_MS = 300;

/**
 * How long an invitation from the app stands before it runs out. The GM can
 * withdraw one sooner from Campaign Settings → Members.
 */
const INVITATION_EXPIRY_DAYS = 14;

interface InvitePlayerModalProps {
  /**
   * Whether it is open. A parent keeps it mounted and changes its `key` on
   * each opening, so it fades out on close and opens with an empty search.
   */
  open?: boolean;
  campaignId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function InvitePlayerModal({
  open = true,
  campaignId,
  onClose,
  onSuccess,
}: InvitePlayerModalProps) {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<InvitableUser[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  /** The search the listed matches answer, once one has come back. */
  const [answered, setAnswered] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviteLinkBusy, setInviteLinkBusy] = useState(false);
  // Opt-in, and deliberately not remembered between invitations: emailing
  // someone is a decision worth making each time rather than a setting that
  // quietly stays on.
  const [sendEmail, setSendEmail] = useState(false);

  const { showToast } = useToast();
  const { data: serverConfig } = useServerConfigQuery();
  const emailAvailable = serverConfig?.smtp?.configured ?? false;

  const term = search.trim();

  useEffect(() => {
    if (!open) return;
    let active = true;
    void api
      .getFriends()
      .then((res) => {
        if (active) setFriends(res.friends);
      })
      .catch(() => {
        // Non-fatal quick list.
      });
    void api
      .getCampaignInviteLink(campaignId)
      .then((res) => {
        if (active) setInviteCode(res.inviteCode);
      })
      .catch(() => {
        // Non-fatal invite link preview.
      });
    return () => {
      active = false;
    };
  }, [open, campaignId]);

  const shareableUrl = inviteCode ? `${window.location.origin}/convite/${inviteCode}` : '';

  const handleGenerateLink = async () => {
    try {
      setInviteLinkBusy(true);
      const res = await api.createCampaignInviteLink(campaignId);
      setInviteCode(res.inviteCode);
      showToast('Link de convite pronto para compartilhar!', 'success');
    } catch (err) {
      showToast(apiErrorMessage(err) || 'Falha ao gerar link de convite', 'error');
    } finally {
      setInviteLinkBusy(false);
    }
  };

  const handleRevokeLink = async () => {
    try {
      setInviteLinkBusy(true);
      await api.revokeCampaignInviteLink(campaignId);
      setInviteCode(null);
      showToast('Link de convite revogado.', 'success');
    } catch (err) {
      showToast(apiErrorMessage(err) || 'Falha ao revogar link', 'error');
    } finally {
      setInviteLinkBusy(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareableUrl) return;
    try {
      await navigator.clipboard.writeText(shareableUrl);
      showToast('Link copiado! Mande no WhatsApp ou Discord.', 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente.', 'error');
    }
  };

  useEffect(() => {
    if (term.length === 0) {
      setUsers([]);
      setHasMore(false);
      setAnswered(null);
      setSearching(false);
      return;
    }
    let current = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const response = await api.listInvitableUsers(campaignId, term);
        if (!current) return;
        setUsers(response.users);
        setHasMore(response.hasMore);
        setAnswered(term);
        setError('');
      } catch (err) {
        if (!current) return;
        setError(apiErrorMessage(err) || 'Falha ao buscar pessoas para convidar');
      } finally {
        if (current) setSearching(false);
      }
    }, SEARCH_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [campaignId, term]);

  // A pick that a new search no longer lists is no longer a pick (unless it is a friend).
  useEffect(() => {
    if (
      selectedUserId &&
      !users.some((user) => user.id === selectedUserId) &&
      !friends.some((friend) => friend.userId === selectedUserId)
    ) {
      setSelectedUserId('');
    }
  }, [users, friends, selectedUserId]);

  const handleInvite = async () => {
    if (!selectedUserId) {
      setError('Escolha quem você deseja convidar');
      return;
    }
    try {
      setSending(true);
      setError('');
      const { emailSent } = await api.inviteUserToCampaign(
        campaignId,
        selectedUserId,
        sendEmail && emailAvailable,
        INVITATION_EXPIRY_DAYS
      );
      // Say what actually happened. Asking for an email and not getting one is
      // worth knowing about, and the server is the only thing that can tell us.
      showToast(
        emailSent ? 'Convite enviado e encaminhado por e-mail.' : 'Convite enviado.',
        'success'
      );
      onSuccess();
      onClose();
    } catch (err) {
      console.error('Error sending invitation:', errorSummary(err));
      setError(apiErrorMessage(err) || 'Falha ao enviar o convite');
    } finally {
      setSending(false);
    }
  };

  const showNoMatches = !searching && answered === term && users.length === 0;
  const wholeNameOnly = term.length < INVITE_SEARCH_MIN_LENGTH;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Convidar Jogador"
      icon={Mail}
      size="sm"
      closeDisabled={sending}
      footer={
        <>
          <Button type="button" onClick={onClose} disabled={sending} variant="secondary">
            Cancelar
          </Button>
          <Button
            onClick={handleInvite}
            disabled={!selectedUserId}
            loading={sending}
            icon={Mail}
          >
            {sending ? 'Enviando...' : 'Enviar Convite'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Direct Shareable Invite Link */}
        <div className="rounded-xl border border-brand/20 bg-surface/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-ink">
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              Link de convite direto
            </span>
            {inviteCode && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleGenerateLink}
                  disabled={inviteLinkBusy}
                  title="Gerar novo link (invalida o anterior)"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-ink-secondary hover:text-ink hover:bg-parchment transition-colors disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Novo
                </button>
                <button
                  type="button"
                  onClick={handleRevokeLink}
                  disabled={inviteLinkBusy}
                  title="Revogar link"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-danger-ink hover:bg-danger/10 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  Revogar
                </button>
              </div>
            )}
          </div>
          {inviteCode ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareableUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-ink-muted/30 bg-paper text-xs text-ink font-mono"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleCopyLink}
                icon={Copy}
                className="h-9 px-3 shrink-0"
              >
                Copiar
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={handleGenerateLink}
              loading={inviteLinkBusy}
              icon={Link2}
              className="w-full h-9"
            >
              Gerar link de convite
            </Button>
          )}
        </div>

        {/* Error */}
        {error && (
          <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger/30">
            <p className="text-sm text-danger-ink">{error}</p>
          </div>
        )}

        {friends.length > 0 && term.length === 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              Seus Amigos (convite rápido)
            </p>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {friends.map((friend) => {
                const selected = selectedUserId === friend.userId;
                return (
                  <button
                    key={friend.userId}
                    type="button"
                    onClick={() => setSelectedUserId(friend.userId)}
                    className={`w-full p-2.5 rounded-lg border text-left flex items-center gap-2.5 transition-colors ${
                      selected
                        ? 'bg-brand/15 border-brand text-brand-ink'
                        : 'bg-surface/60 border-brand/15 hover:border-brand/40 text-ink'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        friend.status === 'in_campaign'
                          ? 'bg-accent'
                          : friend.status === 'online'
                            ? 'bg-success'
                            : 'bg-ink-muted/40'
                      }`}
                    />
                    <span className="flex-1 text-sm font-medium truncate">{friend.displayName}</span>
                    <span className="text-xs text-ink-secondary">
                      {friend.status === 'in_campaign'
                        ? 'Em mesa'
                        : friend.status === 'online'
                          ? 'Online'
                          : 'Offline'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Field
          label="Buscar por nome de exibição"
          hint="Digite pelo menos 2 letras do nome de exibição, ou o nome completo se tiver apenas uma letra."
        >
          {(field) => (
            <Input
              {...field}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={50}
              autoComplete="off"
              data-autofocus
              disabled={sending}
            />
          )}
        </Field>

        {searching && (
          <div className="flex items-center justify-center py-4" aria-live="polite">
            <Loader2 className="w-6 h-6 text-brand-ink animate-spin" aria-label="Buscando" />
          </div>
        )}

        {!searching && users.length > 0 && (
          <div role="radiogroup" aria-label="Pessoas encontradas" className="space-y-1 max-h-64 overflow-y-auto">
            {users.map((user) => (
              <label
                key={user.id}
                className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer border ${
                  selectedUserId === user.id
                    ? 'border-brand-ink/50 bg-moss-green/10'
                    : 'border-transparent hover:bg-moss-green/5'
                }`}
              >
                <input
                  type="radio"
                  name="invitee"
                  value={user.id}
                  aria-label={user.displayName}
                  checked={selectedUserId === user.id}
                  onChange={() => { setSelectedUserId(user.id); setError(''); }}
                  disabled={sending}
                  className="w-4 h-4 text-brand-ink focus:ring-moss-green/50"
                />
                {/* The picture is how two people with the same name are told apart. */}
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-moss-green/20 flex items-center justify-center" aria-hidden="true">
                    <UserIcon className="w-4 h-4 text-brand-ink/60" />
                  </span>
                )}
                <span className="text-sm text-ink break-all">{user.displayName}</span>
              </label>
            ))}
          </div>
        )}

        {!searching && hasMore && (
          <p className="text-xs text-warm-gray">
            Exibindo os primeiros {INVITE_SEARCH_MAX_RESULTS} resultados. Digite mais letras para refinar a busca.
          </p>
        )}

        {showNoMatches && wholeNameOnly && (
          <p className="text-sm text-ink-muted text-center py-2">
            Ninguém chamado “{term}” pode ser convidado. Digite {INVITE_SEARCH_MIN_LENGTH} ou mais letras para buscar por parte do nome.
          </p>
        )}

        {showNoMatches && !wholeNameOnly && (
          <p className="text-sm text-ink-muted text-center py-2">
            Ninguém com esse nome pode ser convidado. A pessoa precisa ter uma conta neste servidor e não pode
            já estar nesta campanha nem ter um convite pendente.
          </p>
        )}

        {/* Email is opt-in. The invitation shows up on the player's dashboard
            regardless, so most of the time telling them yourself is enough.
            Note the label cannot name their email address — the invitable-users
            endpoint withholds addresses so a GM cannot harvest them. */}
        <label
          className={`flex items-start gap-3 ${
            emailAvailable ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'
          }`}
        >
          <div className="mt-0.5">
            <input
              type="checkbox"
              checked={sendEmail && emailAvailable}
              onChange={(e) => setSendEmail(e.target.checked)}
              disabled={sending || !emailAvailable}
              className="w-4 h-4 rounded-sm border-moss-green/30 text-brand-ink focus:ring-moss-green/50"
            />
          </div>
          <div>
            <span className="text-sm text-ink">Também enviar um convite por e-mail</span>
            <p className="text-xs text-warm-gray mt-0.5">
              {emailAvailable
                ? 'O convite aparecerá no painel da pessoa de qualquer maneira.'
                : 'O envio de e-mail não está configurado neste servidor, então apenas o convite no painel será exibido.'}
            </p>
          </div>
        </label>
      </div>
    </Modal>
  );
}
