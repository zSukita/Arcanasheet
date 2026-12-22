/**
 * The lines and sections the Fantasy d20 and Horror d100 stat blocks share:
 * saves, skills, defences and senses, then traits and actions, in the
 * accent of the block they are drawn in.
 */

import type { NpcStatBlock } from '@/types';
import { formatSaveList, formatSkillList, type SkillNumber } from './statBlockProficiency';
import { FANTASY_D20_SAVES, formatFantasyD20Saves } from './fantasyD20StatBlock';

/**
 * Per-system accent classes.
 *
 * Written out in full because Tailwind only ships classes it can find as
 * literal strings — a template joining `text-` to the accent's name at runtime
 * produced class names that were never generated, so the accent did nothing.
 */
const ACCENTS = {
  danger: { text: 'text-danger-ink', border: 'border-danger/20' },
  success: { text: 'text-success-ink', border: 'border-success/20' },
  warning: { text: 'text-warning-ink', border: 'border-warning/20' },
  brand: { text: 'text-brand-ink', border: 'border-brand/20' },
} as const;

type AccentName = keyof typeof ACCENTS;

export function StatBlockDetailLines({ statBlock, accentColor, fantasyD20 = false, skillsAs = 'bonus' }: { statBlock: NpcStatBlock; accentColor: AccentName; fantasyD20?: boolean; skillsAs?: SkillNumber }) {
  const accent = ACCENTS[accentColor].text;
  const lines: Array<{ label: string; value: string }> = [];

  if (statBlock.savingThrows && Object.keys(statBlock.savingThrows).length > 0) {
    // Fantasy d20's three saves as it prints them; anything else (a 5E
    // creature's six) as written.
    const saves = statBlock.savingThrows;
    const fantasyD20Keys: string[] = FANTASY_D20_SAVES.map((save) => save.key);
    const others = Object.fromEntries(Object.entries(saves).filter(([key]) => !fantasyD20 || !fantasyD20Keys.includes(key)));
    const value = [fantasyD20 ? formatFantasyD20Saves(saves) : '', formatSaveList(others)].filter(Boolean).join(', ');
    if (value) lines.push({ label: 'Testes de Resistência', value });
  }
  if (statBlock.skills && Object.keys(statBlock.skills).length > 0) {
    lines.push({ label: 'Perícias', value: formatSkillList(statBlock.skills, skillsAs) });
  }
  if (statBlock.damageVulnerabilities) lines.push({ label: 'Vulnerabilidades', value: statBlock.damageVulnerabilities });
  if (statBlock.damageResistances) lines.push({ label: 'Resistências', value: statBlock.damageResistances });
  if (statBlock.damageImmunities) lines.push({ label: 'Imunidades', value: statBlock.damageImmunities });
  if (statBlock.conditionImmunities) lines.push({ label: 'Imunidades a Condições', value: statBlock.conditionImmunities });
  if (statBlock.senses) lines.push({ label: 'Sentidos', value: statBlock.senses });
  if (statBlock.languages) lines.push({ label: 'Idiomas', value: statBlock.languages });

  if (lines.length === 0) return null;

  return (
    <div className="space-y-0.5 text-ink">
      {lines.map(({ label, value }) => (
        <div key={label}>
          <span className={`font-semibold ${accent}`}>{label}</span> {value}
        </div>
      ))}
    </div>
  );
}

export function StatBlockActionSections({ statBlock, accentColor }: { statBlock: NpcStatBlock; accentColor: AccentName }) {
  const sections: Array<{ title: string; items: Array<{ name: string; description: string }> }> = [];

  if (statBlock.traits?.length) sections.push({ title: 'Características', items: statBlock.traits });
  if (statBlock.actions?.length) sections.push({ title: 'Ações', items: statBlock.actions });
  if (statBlock.bonusActions?.length) sections.push({ title: 'Ações Bônus', items: statBlock.bonusActions });
  if (statBlock.reactions?.length) sections.push({ title: 'Reações', items: statBlock.reactions });
  if (statBlock.legendaryActions?.length) sections.push({ title: 'Ações Lendárias', items: statBlock.legendaryActions });

  if (sections.length === 0) return null;

  return (
    <>
      {sections.map(({ title, items }) => (
        <div key={title}>
          <div className={`text-[10px] font-bold ${ACCENTS[accentColor].text} uppercase tracking-wide border-b ${ACCENTS[accentColor].border} pb-0.5 mb-1`}>
            {title}
          </div>
          <div className="space-y-1">
            {items.map((item, i) => (
              <div key={i}>
                <span className="font-semibold italic text-ink">{item.name}.</span>{' '}
                <span className="text-ink-secondary">{item.description}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
