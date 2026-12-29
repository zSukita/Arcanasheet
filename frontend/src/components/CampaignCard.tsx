// ============================================
// Campaign Card Component
// Displays campaign info with visual cover header
// ============================================

import { useNavigate } from 'react-router';
import { CAMPAIGN_ROLE_LABEL, campaignGmName, campaignOwnerName, ownerDiffersFromGm } from '@/utils/campaignRoles';
import { CampaignRole } from '@/types';
import type { Campaign, CampaignStatus } from '@/types';
import {
  Users,
  Calendar,
  Crown,
  Eye,
  Gamepad2,
  KeyRound,
  ArrowRight,
  Swords,
  Compass,
  Sparkles,
  Dices,
} from 'lucide-react';
import GameSystemBadge from './common/GameSystemBadge';

interface CampaignCardProps {
  campaign: Campaign;
  userRole: CampaignRole;
}

const COVER_STYLES = [
  { gradient: 'from-brand/30 via-accent/15 to-parchment', Icon: Swords },
  { gradient: 'from-accent/25 via-brand/20 to-parchment', Icon: Compass },
  { gradient: 'from-spirit/30 via-brand/15 to-parchment', Icon: Eye },
  { gradient: 'from-info/25 via-spirit/20 to-parchment', Icon: Sparkles },
  { gradient: 'from-brand/20 via-spirit/15 to-parchment', Icon: Dices },
] as const;

function coverStyle(gameSystem: string | null) {
  if (!gameSystem) return COVER_STYLES[4];
  let hash = 0;
  for (let i = 0; i < gameSystem.length; i += 1) {
    hash = (hash * 31 + gameSystem.charCodeAt(i)) >>> 0;
  }
  return COVER_STYLES[hash % COVER_STYLES.length];
}

export default function CampaignCard({ campaign, userRole }: CampaignCardProps) {
  const navigate = useNavigate();

  const getStatusBadge = (status: CampaignStatus) => {
    const badges = {
      PREPARATION: {
        label: 'Preparação',
        class: 'bg-surface/90 text-accent-ink border-accent/40',
      },
      ACTIVE: {
        label: 'Ativa',
        class: 'bg-surface/90 text-brand-ink border-brand/40',
      },
      PAUSED: {
        label: 'Pausada',
        class: 'bg-surface/90 text-ink-secondary border-ink-muted/40',
      },
      COMPLETED: {
        label: 'Concluída',
        class: 'bg-surface/90 text-spirit-ink border-spirit/40',
      },
      ARCHIVED: {
        label: 'Arquivada',
        class: 'bg-surface/90 text-ink-secondary border-ink-muted/40',
      },
      INACTIVE: {
        label: 'Inativa',
        class: 'bg-surface/90 text-ink-secondary border-ink-muted/40',
      },
    };

    return badges[status] || badges.PREPARATION;
  };

  const getRoleBadge = (role: CampaignRole) => {
    const badges = {
      GM: {
        label: CAMPAIGN_ROLE_LABEL[CampaignRole.GM],
        icon: Crown,
        class: 'bg-surface/90 text-brand-ink border-brand/40',
      },
      PLAYER: {
        label: CAMPAIGN_ROLE_LABEL[CampaignRole.PLAYER],
        icon: Gamepad2,
        class: 'bg-surface/90 text-spirit-ink border-spirit/40',
      },
      SPECTATOR: {
        label: CAMPAIGN_ROLE_LABEL[CampaignRole.SPECTATOR],
        icon: Eye,
        class: 'bg-surface/90 text-accent-ink border-accent/40',
      },
    };

    return badges[role] || badges.PLAYER;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Nunca';

    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Hoje';
    if (diffDays === 1) return 'Ontem';
    if (diffDays < 7) return `há ${diffDays} dias`;
    if (diffDays < 30) {
      const weeks = Math.floor(diffDays / 7);
      return weeks === 1 ? 'há 1 semana' : `há ${weeks} semanas`;
    }
    if (diffDays < 365) {
      const months = Math.floor(diffDays / 30);
      return months === 1 ? 'há 1 mês' : `há ${months} meses`;
    }
    const years = Math.floor(diffDays / 365);
    return years === 1 ? 'há 1 ano' : `há ${years} anos`;
  };

  const statusBadge = getStatusBadge(campaign.status);
  const roleBadge = getRoleBadge(userRole);
  const RoleIcon = roleBadge.icon;
  const { gradient, Icon: CoverIcon } = coverStyle(campaign.gameSystem);

  const memberCount = campaign.memberships?.length || 0;
  const gmName = campaignGmName(campaign);
  const showOwner = ownerDiffersFromGm(campaign);
  const ownerName = campaignOwnerName(campaign);

  return (
    <button
      onClick={() => navigate(`/campaigns/${campaign.id}`)}
      className="group relative glass-panel overflow-hidden p-0 text-left flex flex-col w-full
                 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:border-brand/40
                 focus:outline-hidden focus:ring-2 focus:ring-brand/50 active:scale-[0.99]"
    >
      {/* Visual Cover Header */}
      <div className={`relative h-24 w-full bg-linear-to-br ${gradient} border-b border-brand/15 px-4 py-3 flex flex-col justify-between`}>
        <CoverIcon
          aria-hidden="true"
          className="w-20 h-20 absolute -right-3 -bottom-3 text-brand-ink/10 rotate-12 pointer-events-none transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
        />

        <div className="relative flex items-center justify-between gap-2">
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium backdrop-blur-xs ${statusBadge.class}`}>
            {statusBadge.label}
          </span>
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-medium backdrop-blur-xs ${roleBadge.class}`}>
            <RoleIcon className="w-3.5 h-3.5" aria-hidden="true" />
            {roleBadge.label}
          </span>
        </div>

        <div className="relative">
          <GameSystemBadge gameSystem={campaign.gameSystem} size="sm" />
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col w-full">
        <h3 className="text-lg font-semibold text-brand-ink mb-1.5 group-hover:text-spirit-ink transition-colors line-clamp-1">
          {campaign.name}
        </h3>

        {campaign.description ? (
          <p className="text-[13px] leading-relaxed text-ink-secondary mb-4 line-clamp-2">
            {campaign.description}
          </p>
        ) : (
          <p className="text-[13px] italic text-ink-muted mb-4">
            Sem descrição ainda.
          </p>
        )}

        <div className="mt-auto space-y-1.5 text-[13px]">
          <div className="flex items-center gap-2 text-ink">
            <Crown className="w-3.5 h-3.5 text-brand-ink shrink-0" aria-hidden="true" />
            <span className="text-ink-secondary">{CAMPAIGN_ROLE_LABEL[CampaignRole.GM]}:</span>
            <span className="font-medium truncate">{gmName}</span>
          </div>

          {showOwner && (
            <div className="flex items-center gap-2 text-ink">
              <KeyRound className="w-3.5 h-3.5 text-accent-ink shrink-0" aria-hidden="true" />
              <span className="text-ink-secondary">Proprietário:</span>
              <span className="font-medium truncate">{ownerName}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-spirit-ink" aria-hidden="true" />
              <span className="font-medium text-ink">{memberCount}</span>
              <span>{memberCount === 1 ? 'membro' : 'membros'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />
              <span>{formatDate(campaign.lastPlayedAt)}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="px-5 py-3 border-t border-brand/10 flex items-center justify-between text-[13px] font-semibold text-brand-ink group-hover:bg-brand/5 transition-colors w-full">
        <span>Abrir Mesa</span>
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
      </div>
    </button>
  );
}
