import { useState } from 'react';
import { validateSalesforceUrl } from '../lib/format.js';

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/** Status is always shown as text, not colour alone. */
export function HealthBadge({ status }) {
  if (!status) return <span className="muted">Closed</span>;
  const tone = { Green: 'green', Amber: 'amber', Red: 'red' }[status] ?? 'neutral';
  return <Badge tone={tone}>{status}</Badge>;
}

export function Notice({ kind = 'error', children }) {
  return (
    <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <nav className="tabs" role="tablist">
      {tabs.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={active === key}
          className={active === key ? 'tab active' : 'tab'}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

export function Table({ columns, rows, rowKey = (r, i) => r.id ?? i, empty = 'Nothing to show' }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)}>
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(r) : (r[c.key] ?? '—')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Field({ label, hint, children, span }) {
  return (
    <label className={span ? 'field span-2' : 'field'}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

export function MultiCheck({ label, options, value = [], onChange }) {
  const [q, setQ] = useState('');
  const shown = options.filter((o) => o.toLowerCase().includes(q.toLowerCase()));
  const toggle = (o) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o]);
  return (
    <fieldset className="multi">
      <legend>
        {label} <span className="muted">({value.length} selected)</span>
      </legend>
      <input type="search" placeholder="Filter the list" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="multi-list">
        {shown.map((o) => (
          <label key={o} className="check">
            <input type="checkbox" checked={value.includes(o)} onChange={() => toggle(o)} />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Opportunity name as a link to Salesforce, or a warning if the URL is missing or wrong. */
export function OpportunityLink({ trial }) {
  const check = validateSalesforceUrl(trial.sf_opportunity_url);
  if (!check.ok) {
    return (
      <span>
        {trial.sf_opportunity_name} <Badge tone="amber">{check.message}</Badge>
      </span>
    );
  }
  return (
    <a href={trial.sf_opportunity_url} target="_blank" rel="noopener noreferrer">
      {trial.sf_opportunity_name}
    </a>
  );
}
