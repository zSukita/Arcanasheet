/**
 * GenericStatBlock
 * System-agnostic stat block renderer used for a campaign with no game system,
 * or one CozyVTT no longer supports.
 * Shows all available data in a clean, neutral layout.
 */

import type { NpcStatBlock } from '@/types';
import { abilityModifier, formatModifier } from '@/utils/rules/fifthEdition';
import { formatSaveList, formatSkillList } from './statBlockProficiency';

interface Props {
  statBlock: NpcStatBlock;
  tokenName: string;
}

const abilityMod = (score: number) => formatModifier(abilityModifier(score));

const ABILITY_LABELS = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' } as const;

export default function GenericStatBlock({ statBlock, tokenName }: Props) {
  return (
    <div className="space-y-2 text-xs text-ink">
      {/* Header */}
      <div className="border-b-2 border-moss-green/40 pb-1.5">
        <h3 className="text-sm font-bold text-brand-ink">{tokenName}</h3>
        <div className="italic text-ink-muted">
          {statBlock.creatureType || 'Criatura'}
          {statBlock.alignment && `, ${statBlock.alignment}`}
        </div>
      </div>

      {/* Core stats */}
      <div className="flex gap-4 flex-wrap">
        <div><span className="font-semibold text-brand-ink">CA</span> {statBlock.ac}</div>
        {statBlock.hpMax != null && (
          <div>
            <span className="font-semibold text-brand-ink">PV</span> {statBlock.hpMax}
            {statBlock.hitDice && ` (${statBlock.hitDice})`}
          </div>
        )}
        <div><span className="font-semibold text-brand-ink">Deslocamento</span> {statBlock.speed}</div>
        {statBlock.challengeRating && (
          <div>
            <span className="font-semibold text-brand-ink">ND</span> {statBlock.challengeRating}
            {statBlock.xp != null && ` (${statBlock.xp.toLocaleString()} XP)`}
          </div>
        )}
      </div>

      {/* Abilities */}
      <div className="grid grid-cols-6 gap-1 text-center bg-moss-green/5 rounded-sm p-1.5">
        {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((ab) => (
          <div key={ab}>
            <div className="text-[9px] font-bold text-brand-ink uppercase">{ABILITY_LABELS[ab]}</div>
            <div className="font-semibold">{statBlock.abilities[ab]}</div>
            <div className="text-[10px] text-ink-muted">({abilityMod(statBlock.abilities[ab])})</div>
          </div>
        ))}
      </div>

      {/* Detail lines */}
      <DetailLines statBlock={statBlock} />

      {/* Action sections */}
      {statBlock.traits?.length ? <ActionList title="Características" items={statBlock.traits} /> : null}
      {statBlock.actions?.length ? <ActionList title="Ações" items={statBlock.actions} /> : null}
      {statBlock.bonusActions?.length ? <ActionList title="Ações Bônus" items={statBlock.bonusActions} /> : null}
      {statBlock.reactions?.length ? <ActionList title="Reações" items={statBlock.reactions} /> : null}
      {statBlock.legendaryActions?.length ? <ActionList title="Ações Lendárias" items={statBlock.legendaryActions} /> : null}

      {statBlock.notes && (
        <div className="text-[10px] text-ink-muted italic border-t border-moss-green/20 pt-1.5">
          {statBlock.notes}
        </div>
      )}
    </div>
  );
}

function DetailLines({ statBlock }: { statBlock: NpcStatBlock }) {
  const entries: Array<[string, string]> = [];

  if (statBlock.savingThrows && Object.keys(statBlock.savingThrows).length > 0) {
    entries.push(['Testes de Resistência', formatSaveList(statBlock.savingThrows)]);
  }
  if (statBlock.skills && Object.keys(statBlock.skills).length > 0) {
    entries.push(['Perícias', formatSkillList(statBlock.skills)]);
  }
  if (statBlock.damageVulnerabilities) entries.push(['Vulnerabilidades', statBlock.damageVulnerabilities]);
  if (statBlock.damageResistances) entries.push(['Resistências', statBlock.damageResistances]);
  if (statBlock.damageImmunities) entries.push(['Imunidades', statBlock.damageImmunities]);
  if (statBlock.conditionImmunities) entries.push(['Imun. a Condições', statBlock.conditionImmunities]);
  if (statBlock.senses) entries.push(['Sentidos', statBlock.senses]);
  if (statBlock.languages) entries.push(['Idiomas', statBlock.languages]);

  if (entries.length === 0) return null;

  return (
    <div className="space-y-0.5 border-y border-moss-green/20 py-1.5">
      {entries.map(([label, value]) => (
        <div key={label}>
          <span className="font-semibold text-brand-ink">{label}</span> {value}
        </div>
      ))}
    </div>
  );
}

function ActionList({ title, items }: { title: string; items: Array<{ name: string; description: string }> }) {
  return (
    <div>
      <div className="text-[10px] font-bold text-brand-ink uppercase tracking-wide border-b border-moss-green/20 pb-0.5 mb-1">
        {title}
      </div>
      <div className="space-y-1.5">
        {items.map((item, i) => (
          <div key={i} className="leading-snug">
            <span className="font-semibold italic text-ink">{item.name}.</span>{' '}
            <span className="text-ink-secondary">{item.description}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
