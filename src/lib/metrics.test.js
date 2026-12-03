import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarise, applyFilters } from './metrics.js';

const trials = [
  { id: 'A', outcome: 'Open', stage: 'checkin_1', acv_usd: 100, applications: ['X'], capabilities: ['Integration'], psc_owner: 'p1', psc: { full_name: 'Ann' }, health: { status: 'Amber', flags: [] }, start_date: '2026-12-01', outcome_recorded_at: null },
  { id: 'B', outcome: 'Success', stage: 'outcome', acv_usd: 50, applications: ['X'], capabilities: ['Reporting'], psc_owner: 'p1', psc: { full_name: 'Ann' }, health: null, start_date: '2026-10-01', outcome_recorded_at: '2026-10-15T00:00:00Z', outcome_reason: 'Price' },
  { id: 'C', outcome: 'Failed', stage: 'outcome', acv_usd: 0, applications: ['Y'], capabilities: ['Reporting'], psc_owner: 'p2', psc: { full_name: 'Bob' }, health: null, start_date: '2026-10-01', outcome_recorded_at: '2026-10-20T00:00:00Z' },
  { id: 'D', outcome: 'Withdrawn', stage: 'outcome', acv_usd: 10, applications: ['X'], capabilities: ['Security'], psc_owner: 'p2', psc: { full_name: 'Bob' }, health: null, start_date: null },
  { id: 'E', outcome: 'Open', stage: 'closedown', acv_usd: 200, applications: ['Y'], capabilities: ['Security'], psc_owner: 'p2', psc: { full_name: 'Bob' }, health: { status: 'Red', flags: [{ code: 'overdue_task' }] }, start_date: '2026-11-25' },
];
const feedback = [{ trial_id: 'A', competitor: 'Acme Rival' }];

test('headline counts', () => {
  const s = summarise(trials, feedback);
  assert.equal(s.counts.live, 2);
  assert.equal(s.counts.pipeline, 0);
  assert.equal(s.counts.completed, 2);
  assert.equal(s.counts.won, 1);
  assert.equal(s.counts.awaiting, 1);
  assert.equal(s.counts.atRisk, 2);
});

test('success rate excludes withdrawn trials from the denominator', () => {
  assert.equal(summarise(trials).successRate, 50);
});

test('ACV totals for live and won', () => {
  const s = summarise(trials);
  assert.equal(s.acv.live, 300);
  assert.equal(s.acv.won, 50);
});

test('outcome breakdown', () => {
  const s = summarise(trials);
  assert.equal(s.outcomes.Open, 2);
  assert.equal(s.outcomes.Success, 1);
  assert.equal(s.outcomes.Failed, 1);
  assert.equal(s.outcomes.Withdrawn, 1);
});

test('application breakdown is sorted by volume and has its own success rate', () => {
  const s = summarise(trials);
  assert.equal(s.byApplication[0].name, 'X');
  assert.equal(s.byApplication[0].total, 3);
  const x = s.byApplication.find((r) => r.name === 'X');
  assert.equal(x.successRate, 100);
  assert.equal(x.avgLength, 14);
});

test('PSC breakdown counts overdue and at-risk trials', () => {
  const s = summarise(trials);
  const bob = s.byPsc.find((r) => r.name === 'Bob');
  assert.equal(bob.total, 3);
  assert.equal(bob.atRisk, 1);
});

test('average actual length across completed trials', () => {
  assert.equal(summarise(trials).avgLength.actual, 16.5);
});

test('competitor and reason counts', () => {
  const s = summarise(trials, feedback);
  assert.deepEqual(s.competitors, [{ name: 'Acme Rival', count: 1 }]);
  assert.deepEqual(s.reasons, [{ name: 'Price', count: 1 }]);
});

test('filters by application and by start date range', () => {
  assert.equal(applyFilters(trials, { application: 'Y' }).length, 2);
  assert.equal(applyFilters(trials, { from: '2026-11-01' }).length, 2);
});
