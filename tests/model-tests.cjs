'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');

// Load the model in the same order as index.html; no DOM or dependencies.
globalThis.window = {};
for (const name of ['rng', 'events', 'content', 'state', 'model']) {
  require(`../src/${name}.js`);
}
const PP = window.PP;
delete globalThis.window;

function play(seed, packages, mode = 'odysseus') {
  const state = PP.freshState({ seed, mode });
  const decisions = packages.map(id => {
    PP.prerollIntensity(state);
    PP.recordPackageChoice(state, id);
    const turn = PP.resolveTurn(state, PP.activeBenefitPackage(state).spend);
    return { ...turn, loot: Math.round(state.loot) };
  });
  return { state, decisions };
}

const balanced = Array(9).fill('balanced-compact');
const mixed = [
  'long-service', 'families-first', 'long-service',
  'ready-force', 'veteran-compact', 'hazard-pay',
  'long-service', 'ready-force', 'hazard-pay',
];

test('same seed and decisions reproduce the full campaign', () => {
  const summarize = (seed, mode) => {
    const { state, decisions } = play(seed, mixed, mode);
    return { decisions, goals: state.goals, victory: state.victory, hr: state.hr };
  };
  const first = summarize('ILIUM-1', 'odysseus');
  assert.deepEqual(summarize('ILIUM-1', 'odysseus'), first);
  assert.deepEqual(summarize('ILIUM-1', 'hector'), first);
  assert.notDeepEqual(
    summarize('TEST-2', 'odysseus').decisions.map(year => year.intensity),
    first.decisions.map(year => year.intensity),
  );
});

function veteranDesertions(tenure, accrued) {
  const state = PP.initialState();
  for (const cohort of state.cohorts) {
    for (const bucket of cohort.buckets) bucket.count = 0;
  }
  Object.assign(state.cohorts.find(c => c.key === 'veterans').buckets[tenure - 1],
    { count: 100, accrued });
  // Hold fighting and current spending constant to isolate years of service.
  state.intensityHistory.push('med');
  return PP.resolveTurn(state, { spot: 0, survivor: 0, health: 0, pension: 0 }).vestingSplit;
}

test('accrued land grants discourage desertion until the five-year vesting cliff', () => {
  const noGrant = veteranDesertions(4, 0).preCliff;
  assert.ok(noGrant > 0, 'fixture must face desertion pressure');
  assert.ok(veteranDesertions(4, 1).preCliff < noGrant);
  for (const tenure of [5, 6]) {
    assert.deepEqual(veteranDesertions(tenure, 1), { preCliff: 0, vested: noGrant });
  }
});

test('nine Balanced Compact years match HR but fall short of the military target', () => {
  for (const seed of ['ILIUM-1', 'TEST-2']) {
    const { state, decisions } = play(seed, balanced);
    assert.equal(state.finished, true);
    assert.equal(state.turn, 10);
    assert.deepEqual(decisions.map(year => year.loot), state.goals.balancedPace);
    assert.ok(Math.round(state.loot) < state.goals.loot);
    assert.ok(PP.totalHeadcount(state) >= 100, 'failure must be loot, not headcount');
    assert.equal(state.victory, false);
    assert.deepEqual(state.hr, {
      lost: state.goals.lost,
      quits: state.goals.quits,
      losses: state.goals.losses,
      rating: 'At benchmark',
    });
  }
});

test('every year ends with the soldiers who stayed, survived or enlisted', () => {
  const total = counts => Object.values(counts).reduce((sum, n) => sum + n, 0);
  for (const packages of [balanced, mixed]) {
    const { state, decisions } = play('ILIUM-1', packages);
    let force = 500;
    decisions.forEach((year, i) => {
      force += total(year.recruits) - total(year.desertions) - total(year.casualties);
      assert.equal(year.totalForce, force, `year ${i + 1}`);
    });
    assert.equal(PP.totalHeadcount(state), force);
  }
});

test('winning the HR comparison does not imply a military win', () => {
  const { state } = play('ILIUM-1', Array(9).fill('families-first'));
  assert.ok(state.hr.lost < state.goals.lost);
  assert.equal(state.hr.rating, 'Strong');
  assert.equal(state.victory, false);
});

test('reaching the loot target exactly wins the mission even with a Mixed HR review', () => {
  const packages = ['long-service', ...Array(8).fill('veteran-compact')];
  const { state } = play('ILIUM-1', packages);
  const { goals, hr } = state;
  assert.equal(Math.round(state.loot), goals.loot);
  assert.ok(PP.totalHeadcount(state) >= 100);
  assert.equal(state.victory, true);

  assert.ok(hr.lost > goals.lost);
  assert.ok(hr.quits > goals.quits);
  assert.ok(hr.losses < goals.losses);
  assert.equal(hr.rating, 'Mixed');
});

test('matching the casualty rate does not earn Mixed when desertions and total losses are worse', () => {
  const { state } = play('ILIUM-1', mixed);
  const { goals, hr } = state;
  assert.ok(hr.lost > goals.lost);
  assert.ok(hr.quits > goals.quits);
  assert.equal(hr.losses, goals.losses);
  assert.equal(hr.rating, 'Needs improvement');
});
