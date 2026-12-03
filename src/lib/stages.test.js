import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateCheck, nextStage } from './stages.js';

test('gate blocks when a required item is open', () => {
  const r = gateCheck([{ stage: 'qualify', required: true, done: false, label: 'Problem captured' }], 'qualify', 'go');
  assert.equal(r.ok, false);
  assert.ok(r.reasons.includes('Required: Problem captured'));
});

test('gate blocks at qualify unless decision is Go', () => {
  const items = [{ stage: 'qualify', required: true, done: true, label: 'A' }];
  const r = gateCheck(items, 'qualify', 'not_ready');
  assert.equal(r.ok, false);
  assert.ok(r.reasons.includes('Record the qualify decision as Go first'));
});

test('gate passes when required items are done and decision is Go', () => {
  const items = [
    { stage: 'qualify', required: true, done: true, label: 'A' },
    { stage: 'qualify', required: false, done: false, label: 'Optional' },
  ];
  assert.equal(gateCheck(items, 'qualify', 'go').ok, true);
});

test('optional items never block', () => {
  assert.equal(gateCheck([{ stage: 'setup', required: false, done: false, label: 'x' }], 'setup', 'go').ok, true);
});

test('stage order', () => {
  assert.equal(nextStage('closedown'), 'outcome');
  assert.equal(nextStage('outcome'), null);
  assert.equal(gateCheck([], 'outcome', 'go').ok, false);
});
