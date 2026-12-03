import { supabase } from './supabase.js';
import { evaluateTrial } from './health.js';

const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};

const groupById = (rows, key) =>
  rows.reduce((acc, r) => {
    (acc[r[key]] ??= []).push(r);
    return acc;
  }, {});

export async function loadProfiles() {
  return unwrap(await supabase.from('profiles').select('id, full_name, email, role').order('full_name'));
}

export async function loadLookups() {
  const rows = unwrap(await supabase.from('lookups').select('type, value, sort_order').eq('active', true).order('sort_order'));
  return rows.reduce((acc, r) => {
    (acc[r.type] ??= []).push(r.value);
    return acc;
  }, {});
}

export async function loadTemplates() {
  return unwrap(await supabase.from('templates').select('*').eq('active', true).order('sort_order'));
}

export async function loadTrial(id) {
  return unwrap(await supabase.from('trials').select('*').eq('id', id).single());
}

/** All trials with health attached, for the dashboard and list. */
export async function loadDashboardData() {
  const [trials, checklist, criteria, feedback] = await Promise.all([
    supabase.from('trials').select('*, psc:profiles!psc_owner(id, full_name)').order('created_at', { ascending: false }),
    supabase.from('trial_checklist_items').select('trial_id, stage, done, due_date'),
    supabase.from('trial_success_criteria').select('trial_id, status'),
    supabase.from('trial_feedback').select('trial_id, competitor, created_at'),
  ]);
  const checklistByTrial = groupById(unwrap(checklist), 'trial_id');
  const criteriaByTrial = groupById(unwrap(criteria), 'trial_id');

  return {
    trials: unwrap(trials).map((t) => ({
      ...t,
      health: evaluateTrial(t, { checklist: checklistByTrial[t.id] ?? [], criteria: criteriaByTrial[t.id] ?? [] }),
    })),
    feedback: unwrap(feedback),
  };
}

/** Everything the trial detail page needs, in one round trip. */
export async function loadTrialBundle(id) {
  const [trial, checklist, criteria, checkins, feedback, attachments, activity] = await Promise.all([
    supabase.from('trials').select('*, psc:profiles!psc_owner(id, full_name, email)').eq('id', id).single(),
    supabase.from('trial_checklist_items').select('*').eq('trial_id', id).order('sort_order'),
    supabase.from('trial_success_criteria').select('*').eq('trial_id', id).order('position'),
    supabase.from('trial_checkins').select('*').eq('trial_id', id).order('created_at'),
    supabase.from('trial_feedback').select('*').eq('trial_id', id).order('created_at'),
    supabase.from('trial_attachments').select('*').eq('trial_id', id).order('created_at'),
    supabase.from('trial_activity_log').select('*').eq('trial_id', id).order('created_at', { ascending: false }).limit(200),
  ]);
  const [lookups, templates] = await Promise.all([loadLookups(), loadTemplates()]);

  return {
    trial: unwrap(trial),
    checklist: unwrap(checklist),
    criteria: unwrap(criteria),
    checkins: unwrap(checkins),
    feedback: unwrap(feedback),
    attachments: unwrap(attachments),
    // The activity log is manager-only under RLS. PSCs get an empty list instead of an error.
    activity: activity.error ? [] : activity.data ?? [],
    lookups,
    templates,
  };
}

export const insertRow = async (table, row) => unwrap(await supabase.from(table).insert(row).select().single());
export const updateRow = async (table, id, patch) =>
  unwrap(await supabase.from(table).update(patch).eq('id', id).select().single());
export const deleteRow = async (table, id) => unwrap(await supabase.from(table).delete().eq('id', id));

export async function uploadAttachment(trial, file, userId) {
  const safeName = file.name.replace(/[^\w.-]+/g, '_');
  const path = `${trial.id}/${crypto.randomUUID()}-${safeName}`;
  const { error } = await supabase.storage.from('trial-files').upload(path, file, {
    contentType: file.type || undefined,
  });
  if (error) throw error;
  try {
    return await insertRow('trial_attachments', {
      trial_id: trial.id,
      storage_path: path,
      file_name: file.name,
      content_type: file.type || null,
      size_bytes: file.size,
      uploaded_by: userId,
    });
  } catch (e) {
    await supabase.storage.from('trial-files').remove([path]);
    throw e;
  }
}

export async function openAttachment(attachment) {
  const { data, error } = await supabase.storage.from('trial-files').createSignedUrl(attachment.storage_path, 300);
  if (error) throw error;
  window.open(data.signedUrl, '_blank', 'noopener');
}

export async function removeAttachment(attachment) {
  await supabase.storage.from('trial-files').remove([attachment.storage_path]);
  await deleteRow('trial_attachments', attachment.id);
}
