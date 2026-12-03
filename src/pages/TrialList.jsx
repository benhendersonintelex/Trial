import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../lib/api.js';
import { RUNNING_STAGES, STAGES, OUTCOMES, stageLabel } from '../lib/stages.js';
import { trialDay } from '../lib/dates.js';
import { formatUsd, toCsv } from '../lib/format.js';
import { Table, HealthBadge, OpportunityLink, Notice } from '../components/ui.jsx';

const VIEWS = {
  all: { label: 'All trials', test: () => true },
  mine: {
    label: 'My live trials',
    test: (t, me) => t.psc_owner === me && t.outcome === 'Open' && RUNNING_STAGES.includes(t.stage),
  },
  flagged: { label: 'Flagged (at risk or overdue)', test: (t) => t.outcome === 'Open' && t.health.flags.length > 0 },
  closedown: {
    label: 'Ready for close-down',
    test: (t) => t.outcome === 'Open' && ['checkin_2', 'closedown'].includes(t.stage),
  },
};

const CSV_COLUMNS = [
  { key: 'sf_account_name', label: 'Account' },
  { key: 'sf_opportunity_name', label: 'Opportunity' },
  { key: 'sf_opportunity_url', label: 'Opportunity URL' },
  { label: 'Applications', value: (t) => t.applications },
  { label: 'Capabilities', value: (t) => t.capabilities },
  { label: 'PSC', value: (t) => t.psc?.full_name },
  { key: 'stage', label: 'Stage' },
  { key: 'outcome', label: 'Outcome' },
  { key: 'outcome_reason', label: 'Outcome reason' },
  { key: 'acv_usd', label: 'ACV USD' },
  { key: 'start_date', label: 'Start' },
  { key: 'end_date', label: 'End' },
  { label: 'Health', value: (t) => t.health.status ?? '' },
];

export default function TrialList({ profile }) {
  const [trials, setTrials] = useState(null);
  const [error, setError] = useState('');
  const [view, setView] = useState('all');
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('');
  const [outcome, setOutcome] = useState('');
  const [health, setHealth] = useState('');

  useEffect(() => {
    api.loadDashboardData().then((d) => setTrials(d.trials)).catch((e) => setError(e.message));
  }, []);

  const rows = useMemo(() => {
    if (!trials) return [];
    const needle = q.trim().toLowerCase();
    return trials.filter(
      (t) =>
        VIEWS[view].test(t, profile.id) &&
        (!stage || t.stage === stage) &&
        (!outcome || t.outcome === outcome) &&
        (!health || t.health.status === health || (health === 'Closed' && t.outcome !== 'Open')) &&
        (!needle || [t.sf_account_name, t.sf_opportunity_name, ...(t.applications ?? [])].join(' ').toLowerCase().includes(needle))
    );
  }, [trials, view, q, stage, outcome, health, profile.id]);

  const exportCsv = () => {
    const blob = new Blob([toCsv(rows, CSV_COLUMNS)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trials.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const columns = [
    { key: 'account', label: 'Account', render: (t) => <Link to={`/trials/${t.id}`}>{t.sf_account_name}</Link> },
    { key: 'opp', label: 'Opportunity', render: (t) => <OpportunityLink trial={t} /> },
    {
      key: 'apps',
      label: 'Applications',
      render: (t) => {
        const apps = t.applications ?? [];
        return apps.length > 2 ? `${apps.slice(0, 2).join(', ')} +${apps.length - 2}` : apps.join(', ') || '—';
      },
    },
    { key: 'psc', label: 'PSC', render: (t) => t.psc?.full_name ?? '—' },
    { key: 'stage', label: 'Stage', render: (t) => stageLabel(t.stage) },
    { key: 'health', label: 'Health', render: (t) => <HealthBadge status={t.health.status} /> },
    {
      key: 'day',
      label: 'Day',
      render: (t) => {
        const d = trialDay(t.start_date);
        return t.outcome === 'Open' && d ? `${d} of ${t.trial_length_days}` : '—';
      },
    },
    { key: 'outcome', label: 'Outcome' },
    { key: 'acv', label: 'ACV', render: (t) => formatUsd(t.acv_usd) },
  ];

  if (error) return <Notice>{error}</Notice>;
  if (!trials) return <p>Loading trials…</p>;

  return (
    <div className="stack">
      <div className="row-wrap">
        <h1 style={{ marginRight: 'auto' }}>Trials</h1>
        <button type="button" className="secondary" onClick={exportCsv} disabled={!rows.length}>Export CSV</button>
      </div>

      <div className="row-wrap" role="group" aria-label="Saved views">
        {Object.entries(VIEWS).map(([key, v]) => (
          <button key={key} type="button" className={view === key ? '' : 'secondary'} onClick={() => setView(key)}>
            {v.label}
          </button>
        ))}
      </div>

      <div className="filters">
        <label>
          Search
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Account, opportunity or application" />
        </label>
        <label>
          Stage
          <select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">All</option>
            {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label>
          Outcome
          <select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">All</option>
            {OUTCOMES.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </label>
        <label>
          Health
          <select value={health} onChange={(e) => setHealth(e.target.value)}>
            <option value="">All</option>
            <option value="Green">Green</option>
            <option value="Amber">Amber</option>
            <option value="Red">Red</option>
            <option value="Closed">Closed</option>
          </select>
        </label>
      </div>

      <p className="muted">{rows.length} of {trials.length} trials</p>
      <Table columns={columns} rows={rows} empty="No trials match these filters" />
    </div>
  );
}
