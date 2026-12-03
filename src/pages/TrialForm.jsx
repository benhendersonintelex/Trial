import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import * as api from '../lib/api.js';
import { validateSalesforceUrl } from '../lib/format.js';
import { addDays } from '../lib/dates.js';
import { TRIAL_TYPES, SECURITY_STATUSES } from '../lib/stages.js';
import { Field, MultiCheck, Notice } from '../components/ui.jsx';

const EMPTY = {
  sf_account_name: '',
  sf_opportunity_name: '',
  sf_opportunity_url: '',
  sf_opportunity_id: '',
  acv_usd: '',
  customer_contact_name: '',
  customer_contact_email: '',
  customer_decision_maker: '',
  ae_owner: '',
  psc_owner: '',
  applications: [],
  capabilities: [],
  trial_type: 'Standard trial',
  business_problem: '',
  scope_in: '',
  scope_out: '',
  trial_length_days: 14,
  start_date: '',
  expected_decision_date: '',
  environment_details: '',
  integrations_required: '',
  security_legal_status: 'Not started',
  security_legal_notes: '',
};

/** Drops nulls from a DB row so the form's empty defaults apply. */
const fromRow = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null));

const nz = (v) => (v === '' || v === undefined ? null : v);

export default function TrialForm({ profile }) {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const isManager = ['admin', 'manager'].includes(profile.role);

  const [form, setForm] = useState({ ...EMPTY, psc_owner: profile.id });
  const [lookups, setLookups] = useState({ application: [], capability: [] });
  const [profiles, setProfiles] = useState([]);
  const [overrideUrl, setOverrideUrl] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.loadLookups(), isManager ? api.loadProfiles() : Promise.resolve([])])
      .then(([l, p]) => {
        setLookups(l);
        setProfiles(p);
      })
      .catch((e) => setError(e.message));
  }, [isManager]);

  useEffect(() => {
    if (!editing) return;
    api
      .loadTrial(id)
      .then((t) => setForm({ ...EMPTY, ...fromRow(t) }))
      .catch((e) => setError(e.message));
  }, [id, editing]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setValue = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const urlCheck = validateSalesforceUrl(form.sf_opportunity_url);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.sf_account_name.trim() || !form.sf_opportunity_name.trim()) {
      setError('Account name and opportunity name are required.');
      return;
    }
    if (form.sf_opportunity_url && !urlCheck.ok && !overrideUrl) {
      setError(`Salesforce link check: ${urlCheck.message}. Tick "Save anyway" to keep it as it is.`);
      return;
    }

    const length = Number(form.trial_length_days) || 14;
    const row = {
      sf_account_name: form.sf_account_name.trim(),
      sf_opportunity_name: form.sf_opportunity_name.trim(),
      sf_opportunity_url: nz(form.sf_opportunity_url),
      sf_opportunity_id: nz(form.sf_opportunity_id),
      acv_usd: form.acv_usd === '' ? null : Number(form.acv_usd),
      customer_contact_name: nz(form.customer_contact_name),
      customer_contact_email: nz(form.customer_contact_email),
      customer_decision_maker: nz(form.customer_decision_maker),
      ae_owner: nz(form.ae_owner),
      psc_owner: isManager ? form.psc_owner || profile.id : profile.id,
      applications: form.applications,
      capabilities: form.capabilities,
      trial_type: form.trial_type,
      business_problem: nz(form.business_problem),
      scope_in: nz(form.scope_in),
      scope_out: nz(form.scope_out),
      trial_length_days: length,
      start_date: nz(form.start_date),
      end_date: form.start_date ? addDays(form.start_date, length) : null,
      expected_decision_date: nz(form.expected_decision_date),
      environment_details: nz(form.environment_details),
      integrations_required: nz(form.integrations_required),
      security_legal_status: form.security_legal_status,
      security_legal_notes: nz(form.security_legal_notes),
    };

    setSaving(true);
    try {
      if (editing) {
        await api.updateRow('trials', id, row);
        navigate(`/trials/${id}`);
      } else {
        const created = await api.insertRow('trials', { ...row, created_by: profile.id });
        navigate(`/trials/${created.id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="stack" onSubmit={save}>
      <div className="row-wrap">
        <h1 style={{ marginRight: 'auto' }}>{editing ? 'Edit trial' : 'New trial'}</h1>
        <Link to={editing ? `/trials/${id}` : '/trials'}>Cancel</Link>
      </div>
      {error && <Notice>{error}</Notice>}

      <section className="card row-wrap">
        <h2 className="span-2" style={{ width: '100%' }}>Salesforce</h2>
        <Field label="Account name *">
          <input required value={form.sf_account_name} onChange={set('sf_account_name')} />
        </Field>
        <Field label="Opportunity name *">
          <input required value={form.sf_opportunity_name} onChange={set('sf_opportunity_name')} />
        </Field>
        <Field label="Opportunity URL" span hint="Paste the full Salesforce link to the opportunity.">
          <input type="url" value={form.sf_opportunity_url} onChange={set('sf_opportunity_url')} placeholder="https://yourorg.lightning.force.com/..." />
        </Field>
        {form.sf_opportunity_url && !urlCheck.ok && (
          <label className="check">
            <input type="checkbox" checked={overrideUrl} onChange={(e) => setOverrideUrl(e.target.checked)} />
            Save anyway ({urlCheck.message})
          </label>
        )}
        <Field label="Opportunity ID (15 or 18 characters)">
          <input value={form.sf_opportunity_id} onChange={set('sf_opportunity_id')} />
        </Field>
        <Field label="ACV (USD)">
          <input type="number" min="0" step="1" value={form.acv_usd} onChange={set('acv_usd')} />
        </Field>
        <Field label="AE owner">
          <input value={form.ae_owner} onChange={set('ae_owner')} />
        </Field>
        <Field label="PSC owner">
          {isManager ? (
            <select value={form.psc_owner} onChange={set('psc_owner')}>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email}</option>)}
            </select>
          ) : (
            <input value={profile.full_name || profile.email} disabled />
          )}
        </Field>
      </section>

      <section className="card row-wrap">
        <h2 style={{ width: '100%' }}>Customer contacts</h2>
        <Field label="Contact name">
          <input value={form.customer_contact_name} onChange={set('customer_contact_name')} />
        </Field>
        <Field label="Contact email">
          <input type="email" value={form.customer_contact_email} onChange={set('customer_contact_email')} />
        </Field>
        <Field label="Decision maker (name and title)">
          <input value={form.customer_decision_maker} onChange={set('customer_decision_maker')} />
        </Field>
      </section>

      <section className="card row-wrap">
        <h2 style={{ width: '100%' }}>Trial definition</h2>
        <Field label="Trial type">
          <select value={form.trial_type} onChange={set('trial_type')}>
            {TRIAL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Length (days)">
          <input type="number" min="1" max="90" value={form.trial_length_days} onChange={set('trial_length_days')} />
        </Field>
        <Field label="Start date" hint="Set when the trial starts. End date is calculated.">
          <input type="date" value={form.start_date} onChange={set('start_date')} />
        </Field>
        <Field label="Expected decision date">
          <input type="date" value={form.expected_decision_date} onChange={set('expected_decision_date')} />
        </Field>
        <MultiCheck label="Applications" options={lookups.application ?? []} value={form.applications} onChange={(v) => setValue('applications', v)} />
        <MultiCheck label="Capabilities" options={lookups.capability ?? []} value={form.capabilities} onChange={(v) => setValue('capabilities', v)} />
        <Field label="Business problem" span>
          <textarea value={form.business_problem} onChange={set('business_problem')} />
        </Field>
        <Field label="Scope: in" span>
          <textarea value={form.scope_in} onChange={set('scope_in')} />
        </Field>
        <Field label="Scope: out" span>
          <textarea value={form.scope_out} onChange={set('scope_out')} />
        </Field>
      </section>

      <section className="card row-wrap">
        <h2 style={{ width: '100%' }}>Set up</h2>
        <Field label="Environment details" span hint="URL, tenant name and where credentials are kept. Never the password itself.">
          <textarea value={form.environment_details} onChange={set('environment_details')} />
        </Field>
        <Field label="Integrations required" span>
          <textarea value={form.integrations_required} onChange={set('integrations_required')} />
        </Field>
        <Field label="Security and legal status">
          <select value={form.security_legal_status} onChange={set('security_legal_status')}>
            {SECURITY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Security and legal notes" span>
          <textarea value={form.security_legal_notes} onChange={set('security_legal_notes')} />
        </Field>
      </section>

      <div className="row-wrap">
        <button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create trial'}</button>
      </div>
    </form>
  );
}
