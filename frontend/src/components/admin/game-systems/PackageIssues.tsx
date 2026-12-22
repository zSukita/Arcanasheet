/**
 * Why the server refused a package file: each issue's place in the file and
 * its reason, as sent. The place names each section and part by its title
 * and id; the path under it is the same place as keys and positions counted
 * from 0, as the guide's "Reading a refusal" explains. An issue with no
 * place is shown by its path, and an empty one is the file as a whole. Both
 * can hold a few characters of the file, so they are shown as text.
 */

import type { PackageIssue } from '@/types/adminGameSystems';
import { ISSUES_SHOWN } from './answers';

export function PackageIssues({ issues }: { issues: readonly PackageIssue[] }) {
  return (
    <div className="space-y-1">
      <ul aria-label="Problemas" className="list-disc pl-5 space-y-0.5 text-xs wrap-anywhere">
        {issues.map((issue, index) => (
          <li key={index}>
            {issue.place !== '' ? (
              <span className="font-semibold">{issue.place}</span>
            ) : (
              <code className="font-mono">{issue.path === '' ? 'O arquivo inteiro' : issue.path}</code>
            )}
            {`: ${issue.reason}`}
            {issue.place !== '' && issue.path !== '' && (
              <span className="block text-ink-secondary">
                {'Caminho: '}
                <code className="font-mono">{issue.path}</code>
              </span>
            )}
          </li>
        ))}
      </ul>
      {issues.length >= ISSUES_SHOWN && (
        <p className="text-xs">O servidor lista os primeiros {ISSUES_SHOWN} problemas encontrados; corrija-os e pré-visualize o arquivo novamente para verificar se há outros.</p>
      )}
    </div>
  );
}

export default PackageIssues;
