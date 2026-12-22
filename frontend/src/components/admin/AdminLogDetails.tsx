/**
 * Who wrote a line of the admins' activity log, and what it changed, for the
 * Activity tab's Recent Admin Actions.
 */
import type { AdminSystemLog } from '@/types';

/** The names the Admin Panel gives the fields a line's changes can list; any other is shown as stored. */
const FIELD_LABELS: Record<string, string> = {
  globalAssetManager: 'Recursos Globais',
  templateEditor: 'Modelos',
  email: 'E-mail',
  displayName: 'Nome de exibição',
  avatarUrl: 'Avatar',
  bio: 'Biografia',
  instanceName: 'Nome da instância',
  timezone: 'Fuso horário',
  allowRegistration: 'Permitir cadastro público',
  requireAdminApproval: 'Exigir aprovação do administrador',
  themeId: 'Tema',
  fontId: 'Fonte',
  customThemeColors: 'Cores personalizadas',
  customLogoUrl: 'Logo',
  customFaviconUrl: 'Favicon',
  customMascotUrl: 'Mascote',
};

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'nenhum';
  if (typeof value === 'boolean') return value ? 'sim' : 'não';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'number') return String(value);
  return JSON.stringify(value);
}

function isBeforeAndAfter(value: unknown): value is { from: unknown; to: unknown } {
  return typeof value === 'object' && value !== null && 'from' in value && 'to' in value;
}

/** A change that says only that the field changed, as the bio's does: the log keeps none of its text. */
function isChangedOnly(value: unknown): value is { changed: true } {
  return typeof value === 'object' && value !== null && (value as { changed?: unknown }).changed === true && !('from' in value);
}

/**
 * A line's changes in words. An account change and a settings change store
 * each field as `{ from, to }`, except a bio, which is stored as
 * `{ changed: true }` with none of its text. A settings change, and a bio
 * change, written by an earlier version stored the new value of every setting
 * sent and the bio's text before and after, and still read that way.
 */
export function changeLines(context: AdminSystemLog['context']): string[] {
  const changes = context?.changes;
  if (typeof changes !== 'object' || changes === null || Array.isArray(changes)) return [];
  return Object.entries(changes as Record<string, unknown>).map(([field, value]) => {
    const label = FIELD_LABELS[field] ?? field;
    if (isChangedOnly(value)) return `${label}: alterado`;
    return isBeforeAndAfter(value)
      ? `${label}: era ${formatValue(value.from)}, agora é ${formatValue(value.to)}`
      : `${label}: agora é ${formatValue(value)}`;
  });
}

/** The administrator who acted; a line keeps only the account's id, so a deleted account names no one. */
export function LogActor({ log }: { log: Pick<AdminSystemLog, 'userId' | 'actor'> }) {
  if (log.actor) {
    return (
      <>
        <div className="text-stone-gray">{log.actor.displayName}</div>
        <div className="text-xs text-warm-gray break-all">{log.actor.email}</div>
      </>
    );
  }
  if (log.userId) return <span className="text-xs text-warm-gray italic">Conta excluída</span>;
  return <span className="text-xs text-warm-gray">A instância</span>;
}

/** The values before and after, folded away under the message. */
export function LogChanges({ context }: { context: AdminSystemLog['context'] }) {
  const lines = changeLines(context);
  if (lines.length === 0) return null;
  return (
    <details className="mt-1">
      <summary className="text-xs text-warm-gray cursor-pointer">O que mudou</summary>
      <ul className="mt-1 space-y-0.5 text-xs text-stone-gray">
        {lines.map((text) => (
          <li key={text} className="wrap-break-word whitespace-pre-wrap">{text}</li>
        ))}
      </ul>
    </details>
  );
}
