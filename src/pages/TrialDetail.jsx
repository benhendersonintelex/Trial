import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as api from '../lib/api.js';
import { evaluateTrial } from '../lib/health.js';
import {
  STAGES,
  CRITERIA_STATUSES,
  CHECKIN_TYPES,
  QUALIFY_DECISIONS,
  WOULD_BUY,
  OUTCOMES,
  gateCheck,
  nextStage,
  stageIndex,
  stageLabel,
  criteriaLabel,
} from '../lib/stages.js';
import { buildExecutiveSummary, renderTemplate, templateVars } from '../lib/summary.js';
import { formatUsd } from '../lib/format.js';
import { formatDate } from '../lib/dates.js';
import { Badge, HealthBadge, Notice, Field, Tabs, Table, OpportunityLink } from '../components/ui.jsx';

const TABS = [
  ['runbook', 'Runbook'],
  ['criteria', 'Success criteria'],
  ['checkins', 'Check-ins'],
  ['feedback', 'Feedback'],
  ['files', 'Files'],
  ['outcome', 'Outcome and summary'],
  ['activity', 'Activity'],
];

const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const lines = (text) => text.split('\n').map((x) => x.trim()).filter(Boolean);

export default function TrialDetail({ profile }) {
  const { id } = useParams();
  const [bundle, setBundle] = useState(null);
  const [tab, setTab] = useState('runbook');
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setBundle(await api.loadTrialBundle(id));
    } catch (e) {
      setError(e.message);
    }
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Every write goes through act(): it shows any error (including database rule messages) and then refreshes.
  const act = useCallback(
    async (fn) => {
      setError('');
      try {
        await fn();
      } catch (e) {
        setError(e.message);
      }
      await reload();
    },
    [reload]
  );

  if (!bundle) return error ? <Notice>{error}</Notice> : <p>Loading trial…</p>;

  const { trial, checklist, criteria, checkins, feedback, attachments, activity, lookups, templates } = bundle;
  const canEdit = ['admin', 'manager'].includes(profile.role) || (profile.role === 'psc' && trial.psc_owner === profile.id);
  const health = evaluateTrial(trial, { checklist, criteria });
  const shared = { trial, checklist, criteria, checkins, feedback, attachments, activity, lookups, templates, canEdit, act, profile };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{trial.sf_account_name}</h1>
          <p><OpportunityLink trial={trial} /></p>
          <p className="muted">
            PSC: {trial.psc?.full_name ?? '—'} · AE: {trial.ae_owner || '—'} · ACV: {formatUsd(trial.acv_usd)} · Start: {formatDate(trial.start_date)} · End: {formatDate(trial.end_date)}
          </p>
        </div>
        <div className="badges">
          <Badge>{stageLabel(trial.stage)}</Badge>
          <HealthBadge status={health.status} />
          <Badge>{trial.outcome}</Badge>
          {canEdit && <Link className="button secondary" to={`/trials/${trial.id}/edit`}>Edit details</Link>}
        </div>
      </div>

      {error && <Notice>{error}</Notice>}
      {health.flags.map((f) => (
        <Notice key={f.code} kind={f.level === 'Red' ? 'error' : 'warn'}>{f.message}</Notice>
      ))}
      {health.warnings.map((w) => (
        <Notice key={w} kind="warn">{w}</Notice>
      ))}

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'runbook' && <Runbook {...shared} />}
      {tab === 'criteria' && <Criteria {...shared} />}
      {tab === 'checkins' && <Checkins {...shared} />}
      {tab === 'feedback' && <Feedback {...shared} />}
      {tab === 'files' && <Files {...shared} />}
      {tab === 'outcome' && <Outcome {...shared} />}
      {tab === 'activity' && <Activity {...shared} />}
    </div>
  );
}

function Runbook({ trial, checklist, canEdit, act, profile, templates }) {
  const [draft, setDraft] = useState({ label: '', stage: 'setup', required: false });
  const gate = gateCheck(checklist, trial.stage, trial.qualify_decision);
  const next = nextStage(trial.stage);
  const current = stageIndex(trial.stage);
  const setTrial = (patch) => act(() => api.updateRow('trials', trial.id, patch));

  const addItem = () =>
    act(async () => {
      if (!draft.label.trim()) throw new Error('Enter a label for the checklist item.');
      await api.insertRow('trial_checklist_items', {
        trial_id: trial.id,
        stage: draft.stage,
        label: draft.label.trim(),
        required: draft.required,
        assignee: 'PSC',
        sort_order: 999,
      });
      setDraft({ ...draft, label: '', required: false });
    });

  return (
    <div className="stack">
      <ol className="stage-bar">
        {STAGES.map((s, i) => (
          <li key={s.key} className={i === current ? 'current' : i < current ? 'done' : ''} aria-current={i === current ? 'step' : undefined}>
            {s.label}
          </li>
        ))}
      </ol>

      <section className="card stack">
        <div className="row-wrap">
          <Field label="Qualify decision">
            <select disabled={!canEdit} value={trial.qualify_decision ?? ''} onChange={(e) => setTrial({ qualify_decision: e.target.value || null })}>
              <option value="">Not recorded</option>
              {QUALIFY_DECISIONS.map((q) => <option key={q.value} value={q.value}>{q.label}</option>)}
            </select>
          </Field>
          <Field label="Close-down session booked for">
            <input
              type="datetime-local"
              disabled={!canEdit}
              value={toLocalInput(trial.closedown_session_at)}
              onChange={(e) => setTrial({ closedown_session_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
            />
          </Field>
          <Field label="Customer activity">
            <button type="button" className="secondary" disabled={!canEdit} onClick={() => setTrial({ last_customer_activity_at: new Date().toISOString() })}>
              Log customer activity now
            </button>
          </Field>
        </div>
        <div className="row-wrap">
          <button type="button" disabled={!canEdit || !next || !gate.ok} onClick={() => setTrial({ stage: next })}>
            {next ? `Advance to: ${stageLabel(next)}` : 'Final stage reached'}
          </button>
          {next && gate.ok && <span className="muted">All required items are done.</span>}
        </div>
        {next && !gate.ok && (
          <ul className="gate-reasons">
            {gate.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
        )}
      </section>

      <section className="stack">
        <h2>Runbook checklist</h2>
        <p className="muted">Items marked * are required before the stage can advance.</p>
        {STAGES.filter((s) => s.key !== 'outcome').map((s) => {
          const items = checklist.filter((i) => i.stage === s.key);
          const doneCount = items.filter((i) => i.done).length;
          return (
            <details key={s.key} open={s.key === trial.stage} className="card">
              <summary>{s.label} · {doneCount}/{items.length} done</summary>
              <ul className="checklist">
                {items.map((item) => (
                  <ChecklistRow key={item.id} item={item} canEdit={canEdit} act={act} profile={profile} />
                ))}
              </ul>
            </details>
          );
        })}

        {canEdit && (
          <div className="card row-wrap">
            <Field label="Add a checklist item" span>
              <input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} placeholder="e.g. Security questionnaire returned" />
            </Field>
            <Field label="Stage">
              <select value={draft.stage} onChange={(e) => setDraft({ ...draft, stage: e.target.value })}>
                {STAGES.filter((s) => s.key !== 'outcome').map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </Field>
            <label className="check">
              <input type="checkbox" checked={draft.required} onChange={(e) => setDraft({ ...draft, required: e.target.checked })} />
              Required
            </label>
            <button type="button" onClick={addItem}>Add item</button>
          </div>
        )}
      </section>

      <section className="stack">
        <h2>Email templates</h2>
        <p className="muted">Templates fill in from the trial record. Copy them into Outlook. The app does not send email.</p>
        {templates.filter((t) => t.type === 'email').map((t) => (
          <EmailTemplate key={t.id} template={t} trial={trial} />
        ))}
      </section>
    </div>
  );
}

function ChecklistRow({ item, canEdit, act, profile }) {
  const [notes, setNotes] = useState(item.notes ?? '');
  const toggle = () =>
    act(() =>
      api.updateRow('trial_checklist_items', item.id, {
        done: !item.done,
        done_at: item.done ? null : new Date().toISOString(),
        done_by: item.done ? null : profile.id,
      })
    );
  return (
    <li className={item.done ? 'done' : ''}>
      <label>
        <input type="checkbox" checked={item.done} disabled={!canEdit} onChange={toggle} />
        {item.required && <strong title="Required">*</strong>}
        {item.label}
      </label>
      <select value={item.assignee} disabled={!canEdit} aria-label="Assignee" onChange={(e) => act(() => api.updateRow('trial_checklist_items', item.id, { assignee: e.target.value }))}>
        <option>PSC</option>
        <option>Customer</option>
      </select>
      <input
        type="date"
        aria-label="Due date"
        value={item.due_date ?? ''}
        disabled={!canEdit}
        onChange={(e) => act(() => api.updateRow('trial_checklist_items', item.id, { due_date: e.target.value || null }))}
      />
      <input
        placeholder="Notes"
        aria-label="Notes"
        value={notes}
        disabled={!canEdit}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => notes !== (item.notes ?? '') && act(() => api.updateRow('trial_checklist_items', item.id, { notes }))}
      />
    </li>
  );
}

function EmailTemplate({ template, trial }) {
  const vars = templateVars(trial);
  const subject = renderTemplate(template.subject, vars);
  const [text, setText] = useState(() => renderTemplate(template.body, vars));
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${text}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <details className="card">
      <summary>{template.label}</summary>
      <p><strong>Subject:</strong> {subject}</p>
      <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row-wrap" style={{ marginTop: '.5rem' }}>
        <button type="button" className="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy to clipboard'}</button>
      </div>
    </details>
  );
}

function Criteria({ trial, criteria, canEdit, act }) {
  const [draft, setDraft] = useState({ description: '', owner: '', target: '' });

  const add = () =>
    act(async () => {
      if (!draft.description.trim()) throw new Error('Describe the success criterion.');
      await api.insertRow('trial_success_criteria', {
        trial_id: trial.id,
        description: draft.description.trim(),
        owner: draft.owner || null,
        target: draft.target || null,
        position: criteria.length + 1,
      });
      setDraft({ description: '', owner: '', target: '' });
    });

  return (
    <div className="stack">
      <p className="muted">Agree these with the customer before kick-off. Their status feeds the health flags and the executive summary.</p>
      <Table
        columns={[
          { key: 'description', label: 'Criterion' },
          { key: 'owner', label: 'Owner' },
          { key: 'target', label: 'Target' },
          {
            key: 'status',
            label: 'Status',
            render: (c) => (
              <select disabled={!canEdit} aria-label="Status" value={c.status} onChange={(e) => act(() => api.updateRow('trial_success_criteria', c.id, { status: e.target.value }))}>
                {CRITERIA_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            ),
          },
          {
            key: 'del',
            label: '',
            render: (c) => (canEdit ? <button type="button" className="link" onClick={() => act(() => api.deleteRow('trial_success_criteria', c.id))}>Remove</button> : null),
          },
        ]}
        rows={criteria}
        empty="No success criteria yet"
      />
      {canEdit && (
        <div className="card row-wrap">
          <Field label="Criterion" span>
            <input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="e.g. Reduce incident close time by 20 percent" />
          </Field>
          <Field label="Owner (customer)">
            <input value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} />
          </Field>
          <Field label="Target">
            <input value={draft.target} onChange={(e) => setDraft({ ...draft, target: e.target.value })} />
          </Field>
          <button type="button" onClick={add}>Add criterion</button>
        </div>
      )}
    </div>
  );
}

function Checkins({ trial, checkins, canEdit, act, profile }) {
  const blank = { checkin_type: 'checkin_1', held_at: '', attendees: '', notes: '', sentiment: 4, questions: '' };
  const [draft, setDraft] = useState(blank);

  const save = () =>
    act(async () => {
      const questions_log = lines(draft.questions).map((question) => ({ question, status: 'open' }));
      await api.insertRow('trial_checkins', {
        trial_id: trial.id,
        checkin_type: draft.checkin_type,
        held_at: draft.held_at ? new Date(draft.held_at).toISOString() : new Date().toISOString(),
        attendees: draft.attendees || null,
        notes: draft.notes || null,
        sentiment: Number(draft.sentiment),
        questions_log,
        created_by: profile.id,
      });
      setDraft(blank);
    });

  const toggleQuestion = (c, idx) =>
    act(() =>
      api.updateRow('trial_checkins', c.id, {
        questions_log: c.questions_log.map((q, i) => (i === idx ? { ...q, status: q.status === 'answered' ? 'open' : 'answered' } : q)),
      })
    );

  return (
    <div className="stack">
      {canEdit && (
        <div className="card row-wrap">
          <Field label="Type">
            <select value={draft.checkin_type} onChange={(e) => setDraft({ ...draft, checkin_type: e.target.value })}>
              {CHECKIN_TYPES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </Field>
          <Field label="Held at">
            <input type="datetime-local" value={draft.held_at} onChange={(e) => setDraft({ ...draft, held_at: e.target.value })} />
          </Field>
          <Field label="Sentiment (1 to 5)">
            <select value={draft.sentiment} onChange={(e) => setDraft({ ...draft, sentiment: e.target.value })}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
          <Field label="Attendees">
            <input value={draft.attendees} onChange={(e) => setDraft({ ...draft, attendees: e.target.value })} />
          </Field>
          <Field label="Notes" span>
            <textarea value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </Field>
          <Field label="Questions raised (one per line)" span>
            <textarea value={draft.questions} onChange={(e) => setDraft({ ...draft, questions: e.target.value })} />
          </Field>
          <button type="button" onClick={save}>Log check-in</button>
        </div>
      )}

      {checkins.length === 0 && <p className="muted">No check-ins logged yet.</p>}
      {checkins.map((c) => (
        <article key={c.id} className="card stack">
          <h3 style={{ margin: 0 }}>
            {CHECKIN_TYPES.find((t) => t.value === c.checkin_type)?.label} · {formatDate(c.held_at)} · sentiment {c.sentiment ?? '—'}/5
          </h3>
          {c.attendees && <p className="muted">Attendees: {c.attendees}</p>}
          {c.notes && <p>{c.notes}</p>}
          {c.questions_log?.length > 0 && (
            <div>
              <strong>Questions (tick when answered)</strong>
              <ul className="checklist">
                {c.questions_log.map((q, idx) => (
                  <li key={idx}>
                    <label className="check">
                      <input type="checkbox" disabled={!canEdit} checked={q.status === 'answered'} onChange={() => toggleQuestion(c, idx)} />
                      {q.question}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

function Feedback({ trial, criteria, feedback, canEdit, act, profile }) {
  const blank = {
    source_stage: 'checkin_1',
    sentiment: 4,
    ratings: {},
    positives: '',
    concerns: '',
    feature_requests: '',
    product_area: '',
    competitor: '',
    would_buy: 'Unknown',
    would_buy_reason: '',
    stakeholders_to_inform: '',
  };
  const [draft, setDraft] = useState(blank);
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const save = () =>
    act(async () => {
      await api.insertRow('trial_feedback', {
        trial_id: trial.id,
        source_stage: draft.source_stage,
        sentiment: Number(draft.sentiment),
        criteria_ratings: draft.ratings,
        top_positives: lines(draft.positives).slice(0, 3),
        top_concerns: lines(draft.concerns).slice(0, 3),
        feature_requests: draft.feature_requests || null,
        product_area: draft.product_area || null,
        competitor: draft.competitor || null,
        would_buy: draft.would_buy,
        would_buy_reason: draft.would_buy_reason || null,
        stakeholders_to_inform: draft.stakeholders_to_inform || null,
        created_by: profile.id,
      });
      setDraft(blank);
    });

  return (
    <div className="stack">
      {canEdit && (
        <div className="card stack">
          <div className="row-wrap">
            <Field label="Captured at">
              <select value={draft.source_stage} onChange={set('source_stage')}>
                <option value="kickoff">Kick-off</option>
                <option value="checkin_1">Check-in 1 (early feedback)</option>
                <option value="checkin_2">Check-in 2</option>
                <option value="closedown">Close-down session</option>
              </select>
            </Field>
            <Field label="Overall sentiment (1 to 5)">
              <select value={draft.sentiment} onChange={set('sentiment')}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
            <Field label="Would they buy?">
              <select value={draft.would_buy} onChange={set('would_buy')}>
                {WOULD_BUY.map((w) => <option key={w}>{w}</option>)}
              </select>
            </Field>
            <Field label="Why" span>
              <input value={draft.would_buy_reason} onChange={set('would_buy_reason')} />
            </Field>
          </div>

          {criteria.length > 0 && (
            <div className="row-wrap">
              {criteria.map((c) => (
                <Field label={`Rating: ${c.description}`} key={c.id}>
                  <select
                    value={draft.ratings[c.id] ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, ratings: { ...d.ratings, [c.id]: e.target.value } }))}
                  >
                    <option value="">Not rated</option>
                    {CRITERIA_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </Field>
              ))}
            </div>
          )}

          <div className="row-wrap">
            <Field label="Top positives (one per line, max 3)" span>
              <textarea value={draft.positives} onChange={set('positives')} />
            </Field>
            <Field label="Top concerns (one per line, max 3)" span>
              <textarea value={draft.concerns} onChange={set('concerns')} />
            </Field>
          </div>
          <div className="row-wrap">
            <Field label="Feature requests" span>
              <textarea value={draft.feature_requests} onChange={set('feature_requests')} />
            </Field>
            <Field label="Product area">
              <input value={draft.product_area} onChange={set('product_area')} />
            </Field>
            <Field label="Competitor mentioned">
              <input value={draft.competitor} onChange={set('competitor')} />
            </Field>
            <Field label="Who else needs to see the result" span>
              <input value={draft.stakeholders_to_inform} onChange={set('stakeholders_to_inform')} />
            </Field>
          </div>
          <div><button type="button" onClick={save}>Save feedback</button></div>
        </div>
      )}

      {feedback.length === 0 && <p className="muted">No feedback captured yet.</p>}
      {feedback.map((f) => (
        <article key={f.id} className="card stack">
          <strong>
            {STAGES.find((s) => s.key === f.source_stage)?.label ?? f.source_stage} · {formatDate(f.created_at)} · sentiment {f.sentiment ?? '—'}/5 · would buy: {f.would_buy ?? 'Unknown'}
          </strong>
          {f.would_buy_reason && <p className="muted">{f.would_buy_reason}</p>}
          {f.top_positives?.length > 0 && <p><strong>Positives:</strong> {f.top_positives.join('; ')}</p>}
          {f.top_concerns?.length > 0 && <p><strong>Concerns:</strong> {f.top_concerns.join('; ')}</p>}
          {f.feature_requests && <p><strong>Feature requests:</strong> {f.feature_requests}</p>}
          {f.competitor && <p><strong>Competitor:</strong> {f.competitor}</p>}
        </article>
      ))}
    </div>
  );
}

function Files({ trial, attachments, canEdit, act, profile }) {
  const onPick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    act(() => api.uploadAttachment(trial, file, profile.id));
  };

  return (
    <div className="stack">
      <p className="muted">Files are stored privately. Do not upload customer passwords or credentials.</p>
      {canEdit && (
        <label className="button" style={{ width: 'fit-content' }}>
          Upload file
          <input type="file" hidden onChange={onPick} />
        </label>
      )}
      <Table
        columns={[
          { key: 'file_name', label: 'File' },
          { key: 'size', label: 'Size', render: (a) => (a.size_bytes ? `${Math.round(a.size_bytes / 1024)} KB` : '—') },
          { key: 'created_at', label: 'Uploaded', render: (a) => formatDate(a.created_at) },
          { key: 'open', label: '', render: (a) => <button type="button" className="link" onClick={() => act(() => api.openAttachment(a))}>Open</button> },
          {
            key: 'del',
            label: '',
            render: (a) => (canEdit ? <button type="button" className="link" onClick={() => act(() => api.removeAttachment(a))}>Delete</button> : null),
          },
        ]}
        rows={attachments}
        empty="No files attached"
      />
    </div>
  );
}

function Outcome({ trial, lookups, criteria, feedback, canEdit, act }) {
  const pick = (t) => ({
    outcome: t.outcome,
    outcome_reason: t.outcome_reason ?? '',
    outcome_notes: t.outcome_notes ?? '',
    lessons_learned: t.lessons_learned ?? '',
    reference_candidate: Boolean(t.reference_candidate),
    next_step: t.next_step ?? '',
    next_step_owner: t.next_step_owner ?? '',
    next_step_date: t.next_step_date ?? '',
    expected_decision_date: t.expected_decision_date ?? '',
  });
  const [form, setForm] = useState(() => pick(trial));
  const [summary, setSummary] = useState(() => buildExecutiveSummary({ trial, criteria, feedback }));

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const nz = (v) => (v === '' ? null : v);

  const save = () =>
    act(() =>
      api.updateRow('trials', trial.id, {
        outcome: form.outcome,
        outcome_reason: nz(form.outcome_reason),
        outcome_notes: nz(form.outcome_notes),
        lessons_learned: nz(form.lessons_learned),
        reference_candidate: form.reference_candidate,
        next_step: nz(form.next_step),
        next_step_owner: nz(form.next_step_owner),
        next_step_date: nz(form.next_step_date),
        expected_decision_date: nz(form.expected_decision_date),
      })
    );

  const download = () => {
    const blob = new Blob([summary], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trial.sf_account_name}-executive-summary.md`.replace(/[^\w.-]+/g, '_');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="stack">
      <section className="card row-wrap">
        <Field label="Outcome">
          <select disabled={!canEdit} value={form.outcome} onChange={set('outcome')}>
            {OUTCOMES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Outcome reason">
          <select disabled={!canEdit} value={form.outcome_reason} onChange={set('outcome_reason')}>
            <option value="">Not set</option>
            {(lookups.outcome_reason ?? []).map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Next step" span>
          <input disabled={!canEdit} value={form.next_step} onChange={set('next_step')} />
        </Field>
        <Field label="Next step owner">
          <input disabled={!canEdit} value={form.next_step_owner} onChange={set('next_step_owner')} />
        </Field>
        <Field label="Next step date">
          <input type="date" disabled={!canEdit} value={form.next_step_date} onChange={set('next_step_date')} />
        </Field>
        <Field label="Expected decision date">
          <input type="date" disabled={!canEdit} value={form.expected_decision_date} onChange={set('expected_decision_date')} />
        </Field>
        <Field label="Outcome notes" span>
          <textarea disabled={!canEdit} value={form.outcome_notes} onChange={set('outcome_notes')} />
        </Field>
        <Field label="Lessons learned (what to repeat, what to change)" span>
          <textarea disabled={!canEdit} value={form.lessons_learned} onChange={set('lessons_learned')} />
        </Field>
        <label className="check">
          <input type="checkbox" disabled={!canEdit} checked={form.reference_candidate} onChange={(e) => setForm((f) => ({ ...f, reference_candidate: e.target.checked }))} />
          Candidate for a reference or case study
        </label>
        {canEdit && (
          <div><button type="button" onClick={save}>Save outcome</button></div>
        )}
      </section>

      <section className="card stack">
        <h2>Executive impact summary</h2>
        <p className="muted">Built from the record. Edit it here, then download as Markdown or print to PDF from the browser.</p>
        <textarea className="summary-edit" rows={18} value={summary} onChange={(e) => setSummary(e.target.value)} />
        <div className="row-wrap no-print">
          <button type="button" className="secondary" onClick={() => setSummary(buildExecutiveSummary({ trial, criteria, feedback }))}>Regenerate from record</button>
          <button type="button" className="secondary" onClick={download}>Download .md</button>
          <button type="button" onClick={() => window.print()}>Print or save as PDF</button>
        </div>
        <pre className="print-only">{summary}</pre>
      </section>
    </div>
  );
}

function Activity({ activity }) {
  const changed = (r) => {
    if (!r.before || !r.after) return '';
    return Object.keys(r.after)
      .filter((k) => JSON.stringify(r.before[k]) !== JSON.stringify(r.after[k]))
      .join(', ');
  };
  return (
    <div className="stack">
      <p className="muted">Every stage change, outcome change and edit is recorded here. Visible to managers only.</p>
      <Table
        columns={[
          { key: 'created_at', label: 'When', render: (r) => new Date(r.created_at).toLocaleString('en-GB') },
          { key: 'action', label: 'Action' },
          { key: 'changed', label: 'Fields changed', render: changed },
        ]}
        rows={activity}
        empty="No activity visible to your role"
      />
    </div>
  );
}
