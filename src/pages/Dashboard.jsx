import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../lib/api.js';
import { applyFilters, summarise } from '../lib/metrics.js';
import { formatUsd } from '../lib/format.js';

import { stageLabel } from '../lib/stages.js';
import { Table, HealthBadge, OpportunityLink, Notice, Badge } from '../components/ui.jsx';

const pctText = (v) => (v === null || v === undefined ? '—' : `${v}%`);

const groupCols = [
  { key: 'name', label: 'Name' },
  { key: 'total', label: 'Trials' },
  { key: 'live', label: 'Live' },
  { key: 'completed', label: 'Completed' },
  { key: 'successRate', label: 'Success rate', render: (r) => pctText(r.successRate) },
  { key: 'atRisk', label: 'At risk or overdue' },
  { key: 'avgLength', label: 'Avg days (actual)' },
];

const countCols = [
  { key: 'name', label: 'Name' },
  { key: 'count', label: 'Trials' },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [lookups, setLookups] = useState({});
  const [error, setError] = useState('');
  const [f, setF] = useState({ psc: '', application: '', capability: '', from: '', to: '' });

  useEffect(() => {
    Promise.all([api.loadDashboardData(), api.loadLookups()])
      .then(([d, l]) => {
        setData(d);
        setLookups(l);
      })
      .catch((e) => setError(e.message));
  }, []);

  const pscOptions = useMemo(() => {
    if (!data) return [];
    const m = new Map();
    data.trials.forEach((t) => t.psc && m.set(t.psc.id, t.psc.full_name));
    return [...m.entries()];
  }, [data]);

  if (!data) return error ? <Notice>{error}</Notice> : <p>Loading dashboard…</p>;

  const trials = applyFilters(data.trials, {
    pscId: f.psc,
    application: f.application,
    capability: f.capability,
    from: f.from,
    to: f.to,
  });
  const ids = new Set(trials.map((t) => t.id));
  const s = summarise(trials, data.feedback.filter((x) => ids.has(x.trial_id)));
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });

  const kpis = [
    ['Live now', s.counts.live],
    ['In pipeline', s.counts.pipeline],
    ['Completed', s.counts.completed],
    ['Success rate', pctText(s.successRate)],
    ['At risk or overdue', s.counts.atRisk],
    ['Awaiting outcome', s.counts.awaiting],
    ['Live ACV', formatUsd(s.acv.live)],
    ['Won ACV', formatUsd(s.acv.won)],
  ];

  return (
    <div className="stack">
      <h1>Management dashboard</h1>

      <div className="filters">
        <label>
          PSC
          <select value={f.psc} onChange={set('psc')}>
            <option value="">All</option>
            {pscOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>
          Application
          <select value={f.application} onChange={set('application')}>
            <option value="">All</option>
            {(lookups.application ?? []).map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label>
          Capability
          <select value={f.capability} onChange={set('capability')}>
            <option value="">All</option>
            {(lookups.capability ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>
          Start from
          <input type="date" value={f.from} onChange={set('from')} />
        </label>
        <label>
          Start to
          <input type="date" value={f.to} onChange={set('to')} />
        </label>
        <button type="button" className="secondary" onClick={() => setF({ psc: '', application: '', capability: '', from: '', to: '' })}>
          Clear filters
        </button>
      </div>

      <div className="kpis">
        {kpis.map(([label, value]) => (
          <div className="kpi" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <section className="card stack">
        <h2>Outcomes</h2>
        <div className="badges">
          {Object.entries(s.outcomes).map(([outcome, n]) => (
            <Badge key={outcome}>{outcome}: {n}</Badge>
          ))}
        </div>
        <p className="muted">Success rate = (Success + Partial success) divided by completed trials. Withdrawn trials are left out.</p>
      </section>

      <section className="stack">
        <h2>Trials needing attention</h2>
        <Table
          columns={[
            { key: 'account', label: 'Account', render: (t) => <Link to={`/trials/${t.id}`}>{t.sf_account_name}</Link> },
            { key: 'opp', label: 'Opportunity', render: (t) => <OpportunityLink trial={t} /> },
            { key: 'psc', label: 'PSC', render: (t) => t.psc?.full_name ?? '—' },
            { key: 'stage', label: 'Stage', render: (t) => stageLabel(t.stage) },
            { key: 'health', label: 'Health', render: (t) => <HealthBadge status={t.health.status} /> },
            { key: 'flags', label: 'Why', render: (t) => t.health.flags.map((x) => x.message).join('; ') || '—' },
          ]}
          rows={s.atRiskList}
          empty="No trials at risk or overdue"
        />
      </section>

      <section className="stack">
        <h2>Funnel (open trials by stage)</h2>
        <Table columns={countCols} rows={s.funnel} rowKey={(r) => r.key} />
      </section>

      <section className="stack">
        <h2>By application</h2>
        <Table columns={groupCols} rows={s.byApplication} rowKey={(r) => r.name} />
      </section>

      <section className="stack">
        <h2>By capability</h2>
        <Table columns={groupCols} rows={s.byCapability} rowKey={(r) => r.name} />
      </section>

      <section className="stack">
        <h2>By PSC</h2>
        <Table columns={groupCols} rows={s.byPsc} rowKey={(r) => r.name} />
      </section>

      <section className="stack">
        <h2>Outcome reasons (completed trials)</h2>
        <Table columns={countCols} rows={s.reasons} rowKey={(r) => r.name} empty="No outcome reasons recorded yet" />
      </section>

      <section className="stack">
        <h2>Competitor mentions in feedback</h2>
        <Table columns={countCols} rows={s.competitors} rowKey={(r) => r.name} empty="No competitors recorded yet" />
      </section>

      <section className="stack">
        <h2>Trials by start month</h2>
        <Table columns={countCols} rows={s.byMonth} rowKey={(r) => r.name} empty="No start dates yet" />
      </section>

    </div>
  );
}
