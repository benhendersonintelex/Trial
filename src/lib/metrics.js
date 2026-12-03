import { COMPLETED_OUTCOMES, WON_OUTCOMES, RUNNING_STAGES, PIPELINE_STAGES, STAGES, OUTCOMES } from './stages.js';
import { daysBetween } from './dates.js';
import { OVERDUE_CODES } from './health.js';

/** Filters on psc, application, capability and start date range. */
export function applyFilters(trials, f = {}) {
  return trials.filter((t) => {
    if (f.pscId && t.psc_owner !== f.pscId) return false;
    if (f.application && !(t.applications ?? []).includes(f.application)) return false;
    if (f.capability && !(t.capabilities ?? []).includes(f.capability)) return false;
    if ((f.from || f.to) && !t.start_date) return false;
    if (f.from && t.start_date < f.from) return false;
    if (f.to && t.start_date > f.to) return false;
    return true;
  });
}

const isOpen = (t) => t.outcome === 'Open';
const isLive = (t) => isOpen(t) && RUNNING_STAGES.includes(t.stage);
const isPipeline = (t) => isOpen(t) && PIPELINE_STAGES.includes(t.stage);
const isCompleted = (t) => COMPLETED_OUTCOMES.includes(t.outcome);
const isWon = (t) => WON_OUTCOMES.includes(t.outcome);
const isAtRisk = (t) => isOpen(t) && ['Amber', 'Red'].includes(t.health?.status);
const hasOverdue = (t) => isOpen(t) && (t.health?.flags ?? []).some((f) => OVERDUE_CODES.includes(f.code));
const sumAcv = (trials) => trials.reduce((total, t) => total + (Number(t.acv_usd) || 0), 0);

/** Actual trial length in days (start to outcome recorded). Null if not finished. */
export function actualLength(t) {
  return t.start_date && t.outcome_recorded_at ? daysBetween(t.start_date, t.outcome_recorded_at) : null;
}

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);
const avg = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

function countBy(values) {
  return values.reduce((acc, v) => {
    acc[v] = (acc[v] ?? 0) + 1;
    return acc;
  }, {});
}

function toRows(counts) {
  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function groupRows(trials, keysFor) {
  const map = new Map();
  for (const t of trials) {
    for (const key of keysFor(t)) {
      if (!map.has(key)) map.set(key, { name: key, total: 0, live: 0, completed: 0, won: 0, atRisk: 0, lengths: [] });
      const row = map.get(key);
      row.total += 1;
      if (isLive(t)) row.live += 1;
      if (isCompleted(t)) row.completed += 1;
      if (isCompleted(t) && isWon(t)) row.won += 1;
      if (isAtRisk(t) || hasOverdue(t)) row.atRisk += 1;
      const len = actualLength(t);
      if (len !== null) row.lengths.push(len);
    }
  }
  return [...map.values()]
    .map(({ lengths, ...r }) => ({ ...r, successRate: pct(r.won, r.completed), avgLength: avg(lengths) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/** Headline numbers and breakdowns for the management dashboard. */
export function summarise(trials, feedback = []) {
  const live = trials.filter(isLive);
  const pipeline = trials.filter(isPipeline);
  const completed = trials.filter(isCompleted);
  const won = completed.filter(isWon);
  const awaiting = trials.filter((t) => isOpen(t) && ['closedown', 'outcome'].includes(t.stage));
  const atRiskList = trials.filter((t) => isAtRisk(t) || hasOverdue(t));
  const lengths = completed.map(actualLength).filter((x) => x !== null);

  return {
    counts: {
      total: trials.length,
      live: live.length,
      pipeline: pipeline.length,
      completed: completed.length,
      won: won.length,
      awaiting: awaiting.length,
      atRisk: atRiskList.length,
    },
    successRate: pct(won.length, completed.length),
    outcomes: Object.fromEntries(OUTCOMES.map((o) => [o, trials.filter((t) => t.outcome === o).length])),
    acv: { live: sumAcv(live), won: sumAcv(won) },
    avgLength: { actual: avg(lengths) },
    atRiskList,
    awaitingList: awaiting,
    funnel: STAGES.map((s) => ({ key: s.key, label: s.label, count: trials.filter((t) => isOpen(t) && t.stage === s.key).length })),
    byApplication: groupRows(trials, (t) => (t.applications?.length ? t.applications : ['Unspecified'])),
    byCapability: groupRows(trials, (t) => (t.capabilities?.length ? t.capabilities : ['Unspecified'])),
    byPsc: groupRows(trials, (t) => [t.psc?.full_name ?? 'Unassigned']),
    reasons: toRows(countBy(completed.map((t) => t.outcome_reason).filter(Boolean))),
    competitors: toRows(countBy(feedback.map((f) => f.competitor).filter(Boolean))),
    byMonth: toRows(countBy(trials.filter((t) => t.start_date).map((t) => t.start_date.slice(0, 7)))),
  };
}
