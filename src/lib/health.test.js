import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateHealth, qualityWarnings } from './health.js';

const today = new Date('2026-12-07T12:00:00Z'); // Monday

const base = {
  outcome: 'Open',
  stage: 'checkin_1',
  start_date: '2026-12-04',
  last_customer_activity_at: '2026-12-07T09:00:00Z',
  health_override: null,
};

test('green when customer active and nothing overdue', () => {
  const h = evaluateHealth(base, { today });
  assert.equal(h.status, 'Green');
  assert.deepEqual(h.flags, []);
});

test('amber after two working days without customer activity', () => {
  const h = evaluateHealth({ ...base, start_date: '2026-12-01', last_customer_activity_at: null }, { today });
  assert.equal(h.status, 'Amber');
  assert.equal(h.flags[0].code, 'no_activity');
});

test('red when a task is more than one working day overdue', () => {
  const h = evaluateHealth(base, { today, checklist: [{ done: false, due_date: '2026-12-02' }] });
  assert.equal(h.status, 'Red');
  assert.ok(h.flags.some((f) => f.code === 'overdue_task'));
});

test('a task due yesterday is not yet overdue', () => {
  const h = evaluateHealth(base, { today, checklist: [{ done: false, due_date: '2026-12-06' }] });
  assert.equal(h.status, 'Green');
});

test('red from Day 21 while still open', () => {
  const h = evaluateHealth({ ...base, start_date: '2026-11-10' }, { today });
  assert.equal(h.status, 'Red');
  assert.ok(h.flags.some((f) => f.code === 'overrunning'));
});

test('off track at check-in 2 when a criterion is at risk', () => {
  const h = evaluateHealth(
    { ...base, stage: 'checkin_2', start_date: '2026-12-01' },
    { today, criteria: [{ status: 'at_risk' }] }
  );
  assert.equal(h.status, 'Red');
  assert.ok(h.flags.some((f) => f.code === 'off_track'));
});

test('manual override replaces status but keeps computed value', () => {
  const h = evaluateHealth({ ...base, start_date: '2026-12-01', last_customer_activity_at: null, health_override: 'Green' }, { today });
  assert.equal(h.status, 'Green');
  assert.equal(h.computed, 'Amber');
});

test('closed trials have no health', () => {
  const h = evaluateHealth({ ...base, outcome: 'Success' }, { today });
  assert.equal(h.status, null);
});

test('quality warnings for missing business problem and criteria past qualify', () => {
  const w = qualityWarnings({ ...base, business_problem: null, trial_length_days: 14 }, { criteria: [], today });
  assert.ok(w.includes('No business problem documented'));
  assert.ok(w.includes('No success criteria recorded'));
});

test('quality warning when past the planned length', () => {
  const w = qualityWarnings(
    { ...base, start_date: '2026-11-22', business_problem: 'x', trial_length_days: 14, last_customer_activity_at: today.toISOString() },
    { criteria: [{ status: 'on_track' }], today }
  );
  assert.ok(w.includes('Past the planned length: decide to extend or end'));
});
