import { formatDate } from './dates.js';
import { criteriaLabel } from './stages.js';

/** Values available to email templates as {{placeholders}}. */
export function templateVars(trial) {
  return {
    account: trial.sf_account_name ?? '',
    opportunity: trial.sf_opportunity_name ?? '',
    contact: trial.customer_contact_name || 'there',
    start_date: formatDate(trial.start_date),
    end_date: formatDate(trial.end_date),
    length: String(trial.trial_length_days ?? 14),
    psc: trial.psc?.full_name ?? '',
    ae: trial.ae_owner ?? '',
  };
}

export function renderTemplate(text = '', vars = {}) {
  return String(text ?? '').replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => (key in vars ? vars[key] : `[${key}]`));
}

/** Markdown executive impact summary built from the trial record. Editable before sharing. */
export function buildExecutiveSummary({ trial, criteria = [], feedback = [] }) {
  const sorted = [...feedback].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const latest = sorted[sorted.length - 1];
  const lines = [];

  lines.push(`# Executive Impact Summary: ${trial.sf_account_name}`, '');
  lines.push(`**Opportunity:** ${trial.sf_opportunity_name}`);
  lines.push(`**Trial:** ${trial.trial_type}, ${formatDate(trial.start_date)} to ${formatDate(trial.end_date)} (${trial.trial_length_days} days)`);
  lines.push(`**Applications:** ${(trial.applications ?? []).join(', ') || '—'}`);
  lines.push(`**Capabilities:** ${(trial.capabilities ?? []).join(', ') || '—'}`, '');

  lines.push('## Business problem', trial.business_problem || '_Not recorded_', '');

  lines.push('## Success criteria results');
  if (criteria.length === 0) lines.push('_No success criteria recorded_');
  for (const c of criteria) {
    lines.push(`- ${c.description}: ${criteriaLabel(c.status)}${c.target ? ` (target: ${c.target})` : ''}`);
  }
  lines.push('');

  lines.push('## Customer feedback');
  if (latest) {
    const reason = latest.would_buy_reason ? `, because ${latest.would_buy_reason}` : '';
    lines.push(`Sentiment ${latest.sentiment ?? '—'}/5. Would buy: ${latest.would_buy ?? 'Unknown'}${reason}.`);
    if (latest.top_positives?.length) lines.push(`Positives: ${latest.top_positives.join('; ')}`);
    if (latest.top_concerns?.length) lines.push(`Concerns: ${latest.top_concerns.join('; ')}`);
  } else {
    lines.push('_No feedback recorded_');
  }
  lines.push('');

  lines.push('## Value observed', '_PSC to complete: link the results to the customer business problem._', '');
  lines.push('## Outcome', `${trial.outcome}${trial.outcome_reason ? ` (${trial.outcome_reason})` : ''}`, '');

  const next = trial.next_step
    ? `${trial.next_step}${trial.next_step_owner ? ` (owner: ${trial.next_step_owner})` : ''}${trial.next_step_date ? ` by ${formatDate(trial.next_step_date)}` : ''}`
    : '_Not agreed yet_';
  lines.push('## Next step', next, '');

  lines.push('## Lessons learned', trial.lessons_learned || '_None recorded_');
  return lines.join('\n');
}
