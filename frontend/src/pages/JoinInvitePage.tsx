import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Loader2, Users, Crown, ArrowRight, AlertTriangle } from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useTheme } from '@/contexts/ThemeContext';
import GameSystemBadge from '@/components/common/GameSystemBadge';
import type { SystemId } from '@/types';
import { Button } from '@/components/ui';
import { apiErrorMessage } from '@/utils/errors';

interface InvitePreview {
  id: string;
  name: string;
  description: string | null;
  gameSystem: SystemId | null;
  status: string;
  gmName: string;
  memberCount: number;
}

export default function JoinInvitePage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { authenticated } = useAuth();
  const { showToast } = useToast();
  const { mascotUrl } = useTheme();

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [campaign, setCampaign] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .previewCampaignInviteLink(code)
      .then((res) => {
        if (active) setCampaign({ ...res.campaign, gameSystem: res.campaign.gameSystem as SystemId | null });
      })
      .catch((err) => {
        if (active) {
          setError(apiErrorMessage(err) || 'Este link de convite é inválido ou foi revogado.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  const handleJoin = async () => {
    try {
      setJoining(true);
      const res = await api.joinCampaignByInviteLink(code);
      showToast(
        res.alreadyMember ? 'Você já faz parte desta campanha.' : 'Bem-vindo à mesa!',
        'success'
      );
      navigate(`/campaigns/${res.campaignId}`, { replace: true });
    } catch (err) {
      showToast(apiErrorMessage(err) || 'Não foi possível entrar na campanha.', 'error');
    } finally {
      setJoining(false);
    }
  };

  const nextParam = `?next=${encodeURIComponent(`/convite/${code}`)}`;

  return (
    <div className="min-h-page flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-parchment border border-brand/20 shadow-lg p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <img src={mascotUrl} alt="Arcanasheet" className="w-14 h-14 object-contain" />
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-ink">
            Convite de Campanha
          </p>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center gap-3 text-ink-secondary">
            <Loader2 className="w-7 h-7 animate-spin text-brand-ink" aria-hidden="true" />
            <p className="text-sm">Verificando convite...</p>
          </div>
        ) : error || !campaign ? (
          <div className="space-y-4 text-center py-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-danger/10 text-danger-ink flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-ink">Link indisponível</h1>
              <p className="text-sm text-ink-secondary">
                {error || 'Este convite não existe mais ou foi revogado pelo Mestre.'}
              </p>
            </div>
            <Link to={authenticated ? '/dashboard' : '/'}>
              <Button variant="secondary" className="w-full">
                {authenticated ? 'Ir para o Painel' : 'Voltar ao Início'}
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl bg-surface/70 border border-brand/15 p-4 space-y-2.5 text-center">
              <h1 className="text-2xl font-bold text-ink break-words">{campaign.name}</h1>
              {campaign.gameSystem && (
                <div className="flex justify-center">
                  <GameSystemBadge gameSystem={campaign.gameSystem} />
                </div>
              )}
              {campaign.description && (
                <p className="text-sm text-ink-secondary line-clamp-3">{campaign.description}</p>
              )}
              <div className="pt-2 flex flex-wrap items-center justify-center gap-4 text-[13px] text-ink-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-brand-ink" aria-hidden="true" />
                  Mestre: <strong className="text-ink">{campaign.gmName}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-brand-ink" aria-hidden="true" />
                  {campaign.memberCount} {campaign.memberCount === 1 ? 'participante' : 'participantes'}
                </span>
              </div>
            </div>

            {authenticated ? (
              <Button onClick={handleJoin} loading={joining} icon={ArrowRight} className="w-full">
                {joining ? 'Entrando...' : 'Entrar na Campanha'}
              </Button>
            ) : (
              <div className="space-y-2.5">
                <Link to={`/auth/login${nextParam}`} className="block">
                  <Button icon={ArrowRight} className="w-full">
                    Entrar na minha conta
                  </Button>
                </Link>
                <Link to={`/auth/register${nextParam}`} className="block">
                  <Button variant="secondary" className="w-full">
                    Criar conta grátis e jogar
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
