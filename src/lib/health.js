import { trialDay, workingDaysBetween, toUtcDay } from './dates.js';
import { RUNNING_STAGES } from './stages.js';

export const THRESHOLDS = {
  noActivityWorkingDays: 2, // Amber after this many working days with no customer activity
  overdueWorkingDays: 1, // Red when a task is more than this many working days past due
  overrunDay: 21, // Red from this trial day if still open
  firstLoginCheckDay: 3, // From this day, warn if no customer activity since Day 2
  closedownByDay: 10, // Warn if no close-down session is booked by this day
};

export const OVERDUE_CODES = ['overdue_task', 'overrunning'];

/**
 * Health for an open trial. Closed trials return status null.
 * Red beats Amber beats Green. A manual override replaces the computed status but keeps the flags.
 */
export function evaluateHealth(trial, { checklist = [], criteria = [], today = new Date() } = {}) {
  if (trial.outcome !== 'Open') return { status: null, computed: null, flags: [] };

  const flags = [];
  const day = trialDay(trial.start_date, today);
  const started = day !== null && day >= 1;

  if (started && RUNNING_STAGES.includes(trial.stage)) {
    const reference = trial.last_customer_activity_at ?? trial.start_date;
    const idle = workingDaysBetween(reference, today);
    if (idle >= THRESHOLDS.noActivityWorkingDays) {
      flags.push({ level: 'Amber', code: 'no_activity', message: `No customer activity for ${idle} working days` });
    }
  }

  const overdue = checklist.filter(
    (i) => !i.done && i.due_date && workingDaysBetween(i.due_date, today) > THRESHOLDS.overdueWorkingDays
  );
  if (overdue.length) {
    flags.push({ level: 'Red', code: 'overdue_task', message: `${overdue.length} overdue task(s)` });
  }

  if (started && day >= THRESHOLDS.overrunDay) {
    flags.push({ level: 'Red', code: 'overrunning', message: `Day ${day}: past the usual length. Extend or end?` });
  }

  if (['checkin_2', 'closedown'].includes(trial.stage) && criteria.some((c) => ['at_risk', 'not_met'].includes(c.status))) {
    flags.push({ level: 'Red', code: 'off_track', message: 'Success criteria are off track' });
  }

  const computed = flags.some((f) => f.level === 'Red') ? 'Red' : flags.some((f) => f.level === 'Amber') ? 'Amber' : 'Green';
  return { status: trial.health_override || computed, computed, flags };
}

/** Quality prompts. These do not change health. They are advice to the PSC. */
export function qualityWarnings(trial, { criteria = [], today = new Date() } = {}) {
  if (trial.outcome !== 'Open') return [];
  const warnings = [];
  const day = trialDay(trial.start_date, today);
  const pastQualify = !['qualify', 'agree_plan'].includes(trial.stage);

  if (pastQualify && !trial.business_problem) warnings.push('No business problem documented');
  if (pastQualify && criteria.length === 0) warnings.push('No success criteria recorded');

  if (day !== null && day >= 1) {
    const noLoginSinceDay2 =
      !trial.last_customer_activity_at || toUtcDay(trial.last_customer_activity_at) < toUtcDay(trial.start_date) + 1;
    if (day >= THRESHOLDS.firstLoginCheckDay && noLoginSinceDay2) {
      warnings.push('No customer login recorded since Day 2');
    }
    if (day >= THRESHOLDS.closedownByDay && !trial.closedown_session_at && !['closedown', 'outcome'].includes(trial.stage)) {
      warnings.push(`Close-down session not booked by Day ${THRESHOLDS.closedownByDay}`);
    }
    if (day > trial.trial_length_days) warnings.push('Past the planned length: decide to extend or end');
  }
  return warnings;
}

export function evaluateTrial(trial, { checklist = [], criteria = [], today = new Date() } = {}) {
  return {
    ...evaluateHealth(trial, { checklist, criteria, today }),
    warnings: qualityWarnings(trial, { criteria, today }),
  };
}
