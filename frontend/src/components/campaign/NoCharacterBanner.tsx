import { useState } from 'react';
import { Link } from 'react-router';
import { UserPlus, FileText, X } from 'lucide-react';
import { useCampaign } from '@/contexts/CampaignContext';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui';

/**
 * Shown at the top of a campaign table when a PLAYER joins (for example via
 * a direct invite link /convite/:code) without a character assigned yet.
 */
export default function NoCharacterBanner() {
  const { campaign, userRole, loading } = useCampaign();
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);

  if (loading || dismissed || !campaign || !user || userRole !== 'PLAYER') {
    return null;
  }

  const hasCharacter = (campaign.characters ?? []).some((c) => c.userId === user.id);
  if (hasCharacter) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-warm-amber/15 border-b border-warm-amber/30 text-ink"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <UserPlus className="w-4 h-4 text-accent-ink shrink-0" aria-hidden="true" />
        <p className="text-sm font-medium">
          Você entrou na mesa sem um personagem vinculado. Escolha uma ficha ou copie um modelo pronto!
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Link to="/characters">
          <Button variant="secondary" className="h-8 px-3 text-xs">
            Minhas Fichas
          </Button>
        </Link>
        <Link to="/character-templates">
          <Button icon={FileText} className="h-8 px-3 text-xs">
            Usar Modelo Pronto
          </Button>
        </Link>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dispensar aviso"
          className="p-1 rounded hover:bg-ink/10 text-ink-secondary hover:text-ink transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
