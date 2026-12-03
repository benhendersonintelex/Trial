export const STAGES = [
  { key: 'qualify', label: 'Qualify (gate)' },
  { key: 'agree_plan', label: 'Agree the plan' },
  { key: 'setup', label: 'Set up / provision' },
  { key: 'kickoff', label: 'Kick-off' },
  { key: 'checkin_1', label: 'Check-in 1 (Q&A and early feedback)' },
  { key: 'checkin_2', label: 'Check-in 2 (mid-point and value)' },
  { key: 'closedown', label: 'Close-down feedback' },
  { key: 'outcome', label: 'Outcome' },
];

export const STAGE_KEYS = STAGES.map((s) => s.key);
export const PIPELINE_STAGES = ['qualify', 'agree_plan', 'setup'];
export const RUNNING_STAGES = ['kickoff', 'checkin_1', 'checkin_2', 'closedown'];
export const OUTCOMES = ['Open', 'Success', 'Partial success', 'Failed', 'No decision', 'Withdrawn'];
export const COMPLETED_OUTCOMES = ['Success', 'Partial success', 'Failed', 'No decision'];
export const WON_OUTCOMES = ['Success', 'Partial success'];
export const TRIAL_TYPES = ['Standard trial', 'Proof of concept', 'Pilot', 'Proof of value', 'Early Adopter'];
export const SECURITY_STATUSES = ['Not started', 'In progress', 'Complete', 'Not required'];
export const QUALIFY_DECISIONS = [
  { value: 'go', label: 'Go' },
  { value: 'not_ready', label: 'Not ready' },
  { value: 'decline', label: 'Decline' },
];
export const CRITERIA_STATUSES = [
  { value: 'not_started', label: 'Not started' },
  { value: 'on_track', label: 'On track' },
  { value: 'at_risk', label: 'At risk' },
  { value: 'not_met', label: 'Not met' },
  { value: 'met', label: 'Met' },
];
export const CHECKIN_TYPES = [
  { value: 'kickoff', label: 'Kick-off' },
  { value: 'checkin_1', label: 'Check-in 1' },
  { value: 'checkin_2', label: 'Check-in 2' },
  { value: 'closedown', label: 'Close-down' },
];
export const WOULD_BUY = ['Yes', 'Maybe', 'No', 'Unknown'];
export const ASSIGNEES = ['PSC', 'Customer'];

export const stageIndex = (key) => STAGE_KEYS.indexOf(key);
export const stageLabel = (key) => STAGES.find((s) => s.key === key)?.label ?? key ?? '';
export const nextStage = (key) => STAGE_KEYS[stageIndex(key) + 1] ?? null;
export const criteriaLabel = (value) => CRITERIA_STATUSES.find((c) => c.value === value)?.label ?? value ?? '';

/**
 * Mirrors the database stage gate so the UI can explain why advancing is blocked.
 * The database trigger is the real enforcement.
 */
export function gateCheck(checklist = [], stage, qualifyDecision) {
  if (!nextStage(stage)) return { ok: false, reasons: ['Trial is already at the final stage'] };
  const reasons = checklist
    .filter((i) => i.stage === stage && i.required && !i.done)
    .map((i) => `Required: ${i.label}`);
  if (stage === 'qualify' && qualifyDecision !== 'go') reasons.push('Record the qualify decision as Go first');
  return { ok: reasons.length === 0, reasons };
}
