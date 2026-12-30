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

test('recruits spend their first full year in Year 1 and vest in Year 5', () => {
  const { state, decisions } = play('ILIUM-1', ['long-service']);
  const recruits = Object.values(decisions[0].recruits).reduce((sum, n) => sum + n, 0);
  const serving = year => state.cohorts.reduce((sum, c) => sum + c.buckets[year - 1].count, 0);
  assert.equal(serving(1), recruits);
  assert.equal(serving(2), decisions[0].totalForce - recruits);
});

test('the yearly HR benchmark covers the same years as the player', () => {
  const state = PP.freshState({ seed: 'ILIUM-1' });
  for (const pace of state.goals.hrPace) {
    PP.prerollIntensity(state);
    PP.resolveTurn(state, PP.benefitPackageById('balanced-compact').spend);
    assert.deepEqual(PP.workforceRates(state), pace);
  }
  assert.equal(state.finished, true);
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
  const packages = Array(9).fill('veteran-compact');
  packages[6] = 'ready-force';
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
  const { state } = play('ILIUM-1', [
    'families-first', 'balanced-compact', 'veteran-compact', 'families-first', 'balanced-compact',
    'balanced-compact', 'balanced-compact', 'long-service', 'ready-force',
  ]);
  const { goals, hr } = state;
  assert.ok(hr.lost > goals.lost);
  assert.ok(hr.quits > goals.quits);
  assert.equal(hr.losses, goals.losses);
  assert.equal(hr.rating, 'Needs improvement');
});

const total = counts => Object.values(counts).reduce((sum, n) => sum + n, 0);

// One year for a million soldiers of one group, so that rounding to whole soldiers can't hide a small
// change in a rate. Benefits are in Talents per soldier, and the grant is land each was already promised.
const MILLION = 1e6;
function yearFor(group, danger, { bonus = 0, healers = 0, stipend = 0, grant = 0 }) {
  const state = PP.initialState();
  for (const cohort of state.cohorts) {
    Object.assign(cohort.buckets[0], { count: cohort.key === group ? MILLION : 0, accrued: grant });
  }
  state.intensityHistory.push(danger);
  const year = PP.resolveTurn(state, {
    spot: bonus * MILLION, health: healers * MILLION, survivor: stipend * MILLION, pension: 0,
  });
  const stayed = MILLION - year.desertions[group];
  return {
    leftPercent: 100 * year.desertions[group] / MILLION,
    fellPercent: 100 * year.casualties[group] / stayed,
    lootEach: year.lootGained / (stayed - year.casualties[group]),
  };
}

// Each row gives the danger, the benefits, and the result for the young, for veterans and for conscripts.
function checkGroups(result, rows) {
  for (const [danger, benefits, expected] of rows) {
    const actual = PP.COHORT_KEYS.map(group => Number(yearFor(group, danger, benefits)[result].toFixed(4)));
    assert.deepEqual(actual, expected, `${danger} ${JSON.stringify(benefits)}`);
  }
}

test('danger adds to the 10% who leave in peacetime, and bonuses offset it, most of all for the young', () => {
  checkGroups('leftPercent', [
    ['low', {}, [14, 14, 14]],
    ['med', {}, [19, 19, 19]],
    ['high', {}, [26, 26, 26]],
    ['siege', {}, [36, 36, 36]],
    // 0.2 Talents each offsets 20 points of danger for the young, 6 for veterans and 8 for conscripts.
    ['siege', { bonus: 0.2 }, [16, 30, 28]],
  ]);
});

test('extra pay is wasted in a quiet year, because it only offsets danger', () => {
  // 0.04 Talents each covers all 4 points of danger for the young, and 1.2 and 1.6 of them for the others.
  checkGroups('leftPercent', [
    ['low', { bonus: 0.04 }, [10, 12.8, 12.4]],
    ['low', { bonus: 1 }, [10, 10, 10]],
  ]);
});

test('family stipends keep soldiers in any year, most of all conscripts', () => {
  // 0.1 Talents each takes off 4.5 points, times 0.1 for the young, 0.3 for veterans and 1 for conscripts.
  checkGroups('leftPercent', [
    ['med', { stipend: 0.1 }, [18.55, 17.65, 14.5]],
    ['low', { bonus: 1, stipend: 0.1 }, [9.55, 8.65, 5.5]],
  ]);
});

test('an unvested land grant holds veterans and conscripts, and barely holds the young', () => {
  // 0.25 Talents promised to each takes off 10 points, times 0.1 for the young, 0.8 for veterans and 0.6
  // for conscripts. However much is promised, 0.5% still leave.
  checkGroups('leftPercent', [
    ['med', { grant: 0.25 }, [18, 11, 13]],
    ['med', { grant: 1 }, [15, 0.5, 0.5]],
  ]);
});

test('healers cut casualties by up to 70%, sharing their care among the soldiers who stay', () => {
  checkGroups('fellPercent', [
    ['low', {}, [4.4, 3.4, 4]],
    ['med', {}, [9.9, 7.65, 9]],
    ['high', {}, [17.6, 13.6, 16]],
    ['siege', {}, [28.6, 22.1, 26]],
    // In a siege 36% leave, so 0.64 Talents a head becomes 1 for each who stays. That halves the risk.
    ['siege', { healers: 0.64 }, [14.3, 11.05, 13]],
    // 1.4 for each who stays cuts the risk by 70%. Ten times as much does no better.
    ['siege', { healers: 0.896 }, [8.58, 6.63, 7.8]],
    ['siege', { healers: 8.96 }, [8.58, 6.63, 7.8]],
  ]);
});

test('each survivor earns more loot as danger rises, and veterans earn the most', () => {
  // Danger x 1.10 x fighting strength: 1 for the young, 1.4 for veterans and 1.05 for conscripts.
  checkGroups('lootEach', [
    ['low', {}, [0.044, 0.0616, 0.0462]],
    ['high', {}, [0.176, 0.2464, 0.1848]],
    ['siege', {}, [0.286, 0.4004, 0.3003]],
  ]);
});

test('each benefit draws the recruits who value it most', () => {
  // With nobody left in camp, a budget of 1 Talent is an offer of 1 Talent each. A group's pull is
  // e^(1.5 x how much it values the benefit). For bonuses that is e^1.5, e^0.45 and e^0.6.
  for (const [benefit, percent, recruits] of [
    ['spot', [56.93, 19.92, 23.15], [114, 40, 46]],
    ['health', [19.2, 54.88, 25.92], [38, 110, 52]],
    ['survivor', [16.11, 21.75, 62.14], [32, 43, 124]],
    ['pension', [16.74, 47.83, 35.43], [33, 96, 71]],
  ]) {
    const state = PP.initialState();
    for (const cohort of state.cohorts) cohort.buckets[0].count = 0;
    state.intensityHistory.push('low');
    const year = PP.resolveTurn(state, { spot: 0, health: 0, survivor: 0, pension: 0, [benefit]: 1 });
    assert.deepEqual(PP.COHORT_KEYS.map(key => Number((100 * year.poolShares[key]).toFixed(2))), percent, benefit);
    assert.deepEqual(PP.COHORT_KEYS.map(key => year.recruits[key]), recruits, benefit);
  }
});

test('each year adds an equal share of the land grants to every soldier, new recruits included', () => {
  // Long Service puts 550 Talents into land grants, and Balanced Compact 250.
  const { state, decisions } = play('ILIUM-1', ['long-service', 'balanced-compact']);
  const [first, second] = [550 / decisions[0].totalForce, 250 / decisions[1].totalForce];
  const held = state.cohorts.flatMap(cohort => cohort.buckets)
    .filter(bucket => bucket.count > 0).map(bucket => bucket.accrued.toFixed(9));
  assert.deepEqual([...new Set(held)].sort(), [second.toFixed(9), (first + second).toFixed(9)]);
});

test('the first year of Long Service matches a year worked by hand', () => {
  // ILIUM-1 opens with Skirmishes, which is 4% danger. Long Service spends 150 Talents on bonuses, 150 on
  // healers, 150 on stipends and 550 on land grants, for 200 young soldiers, 150 veterans and 150 conscripts.
  const { state, decisions: [year] } = play('ILIUM-1', ['long-service']);
  // Bonuses of 150 / 500 = 0.3 each cover the danger, which leaves 10%. Stipends of 0.3 each take off
  // 13.5 points, times 0.1, 0.3 and 1. So 8.65% of 200, 5.95% of 150 and the 0.5% minimum of 150 leave.
  assert.deepEqual(year.desertions, { youth: 17, veterans: 9, conscripts: 1 });
  // Healers come to 150 / 473 = 0.317 for each who stays, which cuts the danger by 15.9%, to 3.366%.
  // Times 1.10, 0.85 and 1, that is 3.70% of 183, 2.86% of 141 and 3.37% of 149.
  assert.deepEqual(year.casualties, { youth: 7, veterans: 4, conscripts: 5 });
  // (176 x 1 + 137 x 1.4 + 144 x 1.05) x 4% x 1.10 = 22.836
  assert.equal(year.lootGained.toFixed(3), '22.836');
  assert.equal(year.loot, 23);
  // Shared among 457 survivors, the package is worth 0.547, 1.455 and 1.313 Talents to each group. The pull
  // is e^(1.5 x worth), or 2.27, 8.87 and 7.17, which splits 200 recruits 12.4%, 48.5% and 39.1%.
  assert.deepEqual(year.recruits, { youth: 25, veterans: 97, conscripts: 78 });
  assert.equal(year.totalForce, 657);
  // So far 43 of 500 are lost: 27 of the 500 left, and 16 of the 473 who stayed fell.
  assert.deepEqual(PP.workforceRates(state), { lost: 8.6, quits: 5.4, losses: 3.38 });
});

test('a seed always brings the forecasts it brought before', () => {
  // Worked out separately from the published FNV-1a and mulberry32 algorithms and the odds below. If these
  // change, a class can no longer compare its campaigns with earlier ones played on the same seed.
  const forecasts = seed => play(seed, balanced).decisions.map(year => year.intensity).join(' ');
  assert.equal(PP.initialState({ seed: 'ILIUM-1' }).rand().toFixed(6), '0.067691');
  assert.equal(forecasts('ILIUM-1'), 'low high med high med med med high med');
  assert.equal(forecasts('HECTOR'), 'med low low high high low med high siege');
});

test('the odds of each danger level follow the phase of the war', () => {
  // How 1,000 evenly spaced draws divide among the four danger levels.
  const odds = {
    'Phase I': [450, 400, 150, 0], 'Phase II': [150, 450, 300, 100], 'Phase III': [50, 250, 400, 300],
  };
  for (let year = 1; year <= 9; year++) {
    const drawn = { low: 0, med: 0, high: 0, siege: 0 };
    for (let i = 0; i < 1000; i++) drawn[PP.rollIntensity(year, () => (i + 0.5) / 1000)]++;
    assert.deepEqual(Object.values(drawn), odds[PP.PHASE_LABELS[year - 1].split(' — ')[0]], `Year ${year}`);
  }
});

test('every package spends exactly 1,000 Talents', () => {
  for (const { name, spend } of PP.BENEFIT_PACKAGES) assert.equal(total(spend), 1000, name);
  assert.deepEqual([199, 200, 349, 350].map(PP.benefitTier), ['Low', 'Medium', 'Medium', 'High']);
});

test('the HR rates count each soldier once a year, over the whole campaign', () => {
  // Everyone in camp when a year starts can leave. Only those who stay can fall.
  const { state, decisions } = play('TEST-2', mixed);
  const served = [500, ...decisions.map(year => year.totalForce)].slice(0, 9).reduce((sum, force) => sum + force);
  const left = decisions.reduce((sum, year) => sum + total(year.desertions), 0);
  const fell = decisions.reduce((sum, year) => sum + total(year.casualties), 0);
  const percent = (count, of) => Number((100 * count / of).toFixed(2));
  assert.equal(state.hr.lost, percent(left + fell, served));
  assert.equal(state.hr.quits, percent(left, served));
  assert.equal(state.hr.losses, percent(fell, served - left));
});

// The last year of a campaign, with 999.2 loot so far, 500 soldiers and Balanced Compact.
function finish(goals) {
  const state = Object.assign(PP.initialState(), { turn: 9, loot: 999.2, goals });
  state.intensityHistory = Array(9).fill('med');
  PP.resolveTurn(state, PP.benefitPackageById('balanced-compact').spend);
  return state;
}

test('the HR rating compares the rates as shown, and a tie does not count as better', () => {
  const { lost, quits, losses } = PP.workforceRates(finish());
  // How far the all-Balanced force's rates are above these, in hundredths of a percent.
  for (const [moreLost, moreQuits, moreLosses, rating] of [
    [1, -1, -1, 'Strong'],
    [0, 1, -1, 'At benchmark'],
    [-1, 1, 0, 'Mixed'],
    [-1, 0, 1, 'Mixed'],
    [-1, 0, 0, 'Needs improvement'],
  ]) {
    const { hr } = finish({
      loot: 0, lost: lost + moreLost / 100, quits: quits + moreQuits / 100, losses: losses + moreLosses / 100,
    });
    assert.deepEqual(hr, { lost, quits, losses, rating });
  }
});

test('the loot target is 1.15 percent above the all-Balanced force, and reaching it exactly is enough', () => {
  const { state } = play('HECTOR', balanced);
  assert.equal(state.goals.loot, Math.round(state.loot * 1.0115));
  const shown = Math.round(finish().loot);
  assert.equal(finish({ loot: shown }).victory, true);
  assert.equal(finish({ loot: shown + 1 }).victory, false);
});

// The screens run on stand-ins for page elements. Each keeps its contents and its event handlers, so
// a test can press a button and read what a student would see.
function element(tag) {
  const handlers = {};
  let markup = '';
  let parts = {};
  return {
    tag, children: [], dataset: {}, style: {}, textContent: '',
    get innerHTML() { return markup; },
    set innerHTML(html) { markup = html; parts = {}; this.children = []; },
    setAttribute(name, value) { this[name] = value; },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.append(node); },
    after(node) { this.append(node); },
    querySelector(selector) { return parts[selector] ??= element(selector); },
    querySelectorAll: () => [],
    addEventListener(type, handler) { handlers[type] = handler; },
    fire(type) { return handlers[type](); },
    focus() {}, select() {},
    get inside() { return [...Object.values(parts), ...this.children]; },
    get text() {
      return [markup.replace(/<[^>]*>/g, ' '), this.textContent, ...this.inside.map(node => node.text ?? node)]
        .join(' ').replace(/\s+/g, ' ').trim();
    },
    // The first element of this kind whose text starts with these words.
    find(kind, words = '') {
      for (const node of this.inside) {
        const found = node.tag === kind && node.text.startsWith(words) ? node : node.find?.(kind, words);
        if (found) return found;
      }
    },
  };
}
const screen = element('main');
const status = element('div');
globalThis.window = { PP, scrollTo() {} };
globalThis.document = {
  createElement: element,
  getElementById: id => ({ screen, 'topbar-status': status })[id],
  removeEventListener() {},
};
for (const name of ['ui/intro', 'ui/turn', 'ui/recruit', 'ui/debrief', 'main']) {
  require(`../src/${name}.js`);
}

// Draws one screen for a campaign, after replacing some of its results with made-up ones.
function show(render, state, results, more) {
  const page = element('main');
  render(page, { state: Object.assign(state, results), ...more });
  return page;
}
function reads({ text }, ...phrases) {
  for (const phrase of phrases) assert.ok(text.includes(phrase), `Expected "${phrase}" in:\n${text}`);
}
const dangers = {
  low: 'Skirmishes · Danger 1', med: 'Pitched Battle · Danger 2',
  high: 'Major Engagement · Danger 3', siege: 'Siege Assault · Danger 4',
};
const nameOf = id => PP.benefitPackageById(id).name;

test('nine years played with the buttons match the model, and a replay starts afresh', () => {
  const packages = ['long-service', 'long-service', 'ready-force', 'veteran-compact', 'ready-force',
    'families-first', 'hazard-pay', 'ready-force', 'balanced-compact'];
  const { state, decisions } = play('HECTOR', packages, 'hector');
  const takeCommand = side => screen.find('div', side).find('button').fire('click');
  const press = label => screen.find('button', label).fire('click');

  screen.find('input').value = 'HECTOR';
  takeCommand('Hector / Troy');
  packages.forEach((id, i) => {
    const force = i ? decisions[i - 1].totalForce : 500;
    assert.equal(status.text, `Priam's Treasury — Year ${i + 1} of 9 — Army: ${force}`);
    const forecast = `Year ${i + 1} Cassandra foresees ${dangers[decisions[i].intensity]} of 4`;
    assert.ok(screen.text.startsWith(`${PP.PHASE_LABELS[i]} — ${forecast}`), screen.text);
    if (i === 0) assert.doesNotMatch(screen.text, /So far|0\.00%/, 'there are no results before Year 1');
    // Year 2 keeps the package from Year 1 without choosing it again.
    if (id !== packages[i - 1]) {
      screen.find('label', nameOf(id)).find('input').fire('change');
      reads(screen, nameOf(id));
    }
    press('End Turn');
    if (i === 8) return;
    assert.ok(screen.text.startsWith(`Year ${i + 1} complete ${nameOf(id)}`), screen.text);
    press(`Begin Year ${i + 2}`);
  });
  assert.equal(status.text, "Priam's Treasury — Year 10 (recap)");
  reads(screen, packages.map((id, i) => `Year ${i + 1}: ${nameOf(id)}`).join(' '));
  assert.equal(screen.find('#results-summary').value, show(PP.renderDebrief, state).find('#results-summary').value);

  screen.find('#play-again-btn').fire('click');
  assert.equal(status.text, '');
  assert.equal(screen.find('input').value, 'HECTOR');
  screen.find('input').value = ''; // a blank seed means ILIUM-1
  takeCommand('Odysseus / The Achaeans');
  assert.equal(status.text, "Agamemnon's Treasury — Year 1 of 9 — Army: 500");
  assert.equal(window.__iliad.state.seed, 'ILIUM-1');
  press('End Turn');
  assert.ok(screen.text.startsWith('Year 1 complete Balanced Compact'), screen.text);
});

// The remaining tests use campaigns with made-up results, so retuning the model does not affect them.
const goals = {
  loot: 1000, balancedPace: [100, 200, 300, 400, 500, 600, 700, 800, 990], lost: 12, quits: 4, losses: 9,
  hrPace: [{ lost: 7, quits: 2, losses: 5 }],
};

test('the yearly screen shows the forecast, the results so far and what each group holds', () => {
  const state = PP.initialState();
  state.cohorts[1].buckets = [
    { tenure: 1, count: 10, accrued: 0 }, { tenure: 2, count: 0, accrued: 0 }, { tenure: 4, count: 6, accrued: 2 },
    { tenure: 5, count: 3, accrued: 4 }, { tenure: 6, count: 1, accrued: 6 },
  ];
  const page = show(PP.renderTurn, state, {
    turn: 2, loot: 99.6, exposure: 1157, totalDesertions: 40, totalCasualties: 105, goals,
    intensityHistory: ['low', 'high'], packageHistory: ['veteran-compact'],
  });
  reads(page, 'Year 2 Calchas foresees Major Engagement · Danger 3 of 4',
    'Earn at least 1000 loot and finish with 100 or more soldiers. Now · 100 loot · 370 soldiers',
    // 145 and 40 of the 1,157 who started a year, and 105 of the 1,117 who stayed
    'So far All-Balanced force so far Soldiers lost 12.53% 7.00% Desertions 3.46% 2.00% Casualties 9.40% 5.00%',
    'want gold now. Headcount 200 Avg accrued pension 0.0 T Soldiers by year of service Year 1: 200 Veterans',
    // (10 x 0 + 6 x 2 + 3 x 4 + 1 x 6) / 20
    'Want healers and pensions. Headcount 20 Avg accrued pension 1.5 T Soldiers by year of service Year 1: 10 · Year 4: 6 · Year 5+ (vested): 4 Conscripts');
  const card = page.find('label', 'Veteran Compact');
  assert.match(card.text, /Bonus Medium 200 Talents .* High 350 Talents .* Low 100 Talents .* High 350 Talents$/);
  assert.match(card.innerHTML, /\schecked\s/);
  assert.doesNotMatch(page.find('label', 'Ready Force').innerHTML, /\schecked\s/);
});

test('the year-end screen adds up the year and sets loot against the all-Balanced force', () => {
  const lastTurnSummary = {
    year: 1, intensity: 'high', quitPressure: 0.16, lootGained: 40.6, totalForce: 634,
    desertions: { youth: 30, veterans: 20, conscripts: 10 }, casualties: { youth: 3, veterans: 2, conscripts: 1 },
    recruits: { youth: 40, veterans: 60, conscripts: 100 }, poolShares: { youth: 0.2, veterans: 0.3, conscripts: 0.5 },
  };
  for (const [loot, standing] of [[100.8, '1 loot ahead of'], [99.6, 'even with'], [93, '7 loot behind']]) {
    const page = show(PP.renderRecruit, PP.initialState(), {
      turn: 2, loot, goals, packageHistory: ['ready-force'], poolHistory: [lastTurnSummary.poolShares],
    }, { lastTurnSummary });
    reads(page, 'Major Engagement +41 Loot gained 6 Casualties 60 Desertions +200 New recruits',
      `You are ${standing} the all-Balanced force, and to win you need to finish at least 10 loot ahead of it.`,
      `Loot so far · ${Math.round(loot)} of 1000 Talents`, 'Combat risk made soldiers 16 percentage points more likely to desert.',
      'Myrmidons Casualties 3 Desertions 30 New recruits +40', 'Veterans Casualties 2 Desertions 20 New recruits +60',
      'Conscripts Casualties 1 Desertions 10 New recruits +100', 'Myrmidons: 20% Veterans: 30% Conscripts: 50%');
    assert.match(page.text, /440 soldiers fought at Danger 3\./); // the force of 634 less 200 recruits, plus the 6 who fell
  }
});

test('the year-end screen names the group whose share of recruits moved most', () => {
  for (const [shares, message] of [
    [[[0.2, 0.5, 0.3]], 'Veterans were the largest share of your recruit pool at 50%.'],
    [[[0.4, 0.4, 0.2]], 'Myrmidons and Veterans tied for the largest share of your recruit pool at 40% each.'],
    [[[0.2, 0.5, 0.3], [0.45, 0.35, 0.2]], 'Myrmidons were 45% of your recruit pool, up from 20% last year.'],
    [[[0.2, 0.5, 0.3], [0.3, 0.2, 0.5]], 'Veterans were 20% of your recruit pool, down from 50% last year.'],
    [[[0.2, 0.5, 0.3], [0.204, 0.499, 0.297]], 'Your recruit pool kept the same mix as last year'],
  ]) {
    const { state, decisions: [year] } = play('ILIUM-1', ['long-service']);
    const poolHistory = shares.map(([youth, veterans, conscripts]) => ({ youth, veterans, conscripts }));
    reads(show(PP.renderRecruit, state, { poolHistory }, { lastTurnSummary: { ...year, year: 1 } }), message);
  }
});

function recap(results, packages = balanced) {
  return show(PP.renderDebrief, play('ILIUM-1', packages).state, { goals, ...results });
}
const yearly = pick => Array.from({ length: 9 }, (_, i) => pick(i + 1));

test('the results summary gives both verdicts, the figures behind them and a takeaway', () => {
  const page = recap({
    victory: true, loot: 1029.6, cohorts: [{ buckets: [{ count: 400 }, { count: 250 }] }],
    hr: { lost: 13.1, quits: 3.5, losses: 10.25, rating: 'Mixed' }, totalDesertions: 95, totalCasualties: 310,
  });
  assert.equal(page.find('#results-summary').value, `Campaign seed: ILIUM-1
Military mission: Victory
Loot: 1030 (target 1000) · Army: 650 (minimum 100)
HR performance: Mixed
Soldiers lost 13.10% (all-Balanced force 12.00%, higher rate)
Desertions 3.50% (4.00%) · Casualties 10.25% (9.00%)
Key takeaway: You won the campaign. You lost a larger share of your soldiers than the all-Balanced force, though your desertion rate was lower. How could you protect more soldiers in battle?`);
  reads(page, 'You earned 1030 Talents of loot, and the target was 1000. You finished with 650 soldiers and needed at least 100.',
    'HR performance Mixed Soldiers lost 13.10%', '310 casualties · 95 desertions');
});

test('the ending and the key takeaway fit both verdicts', () => {
  // The all-Balanced force lost 12% of its soldiers, with 4% deserting and 9% falling.
  for (const [victory, lost, quits, losses, rating, share, ...phrases] of [
    [true, 11, 3, 8, 'Strong', 'lower rate', 'smaller share', 'to both desertion and battle', 'Which package would you keep'],
    [false, 11, 3, 10, 'Strong', 'lower rate', 'smaller share', 'though your casualty rate was higher', 'without losing that advantage'],
    [false, 11, 5, 8, 'Strong', 'lower rate', 'smaller share', 'though your desertion rate was higher', 'without losing that advantage'],
    [false, 11, 3, 9, 'Strong', 'lower rate', 'Your desertion rate was lower and your casualty rate was the same.'],
    [false, 11, 4, 8, 'Strong', 'lower rate', 'Your casualty rate was lower and your desertion rate was the same.'],
    [false, 11, 4, 9, 'Strong', 'lower rate', 'smaller share of your soldiers than the all-Balanced force. How could'],
    [false, 12, 3, 10, 'At benchmark', 'same rate', 'the same share', 'Which rate would you try to lower'],
    [false, 13, 5, 8, 'Mixed', 'higher rate', 'larger share', 'your casualty rate was lower', 'keep more soldiers from leaving'],
    [false, 13, 5, 10, 'Needs improvement', 'higher rate', 'larger share', 'both your desertion and casualty rates were higher', 'Which risk would you tackle first'],
    [false, 13, 4, 10, 'Needs improvement', 'higher rate', 'larger share', 'Your casualty rate was higher and your desertion rate was the same.'],
    [false, 13, 5, 9, 'Needs improvement', 'higher rate', 'larger share', 'Your desertion rate was higher and your casualty rate was the same.'],
  ]) {
    const page = recap({ victory, loot: victory ? 1000 : 989.6, hr: { lost, quits, losses, rating } });
    const takeaway = page.find('#results-summary').value.split('Key takeaway: ')[1];
    reads({ text: takeaway }, victory ? 'You won the campaign.' : 'fell 10 loot short.', ...phrases);
    reads(page, `Key takeaway · ${takeaway}`, `(all-Balanced force 12.00%, ${share})`, ...victory
      ? ['Year 10 — The Walls Have Fallen Military mission Victory', 'Troy is taken.']
      : ['Year 10 — The Fleet Withdraws Military mission Defeat', 'Troy still stands.']);
  }
});

test('the vesting note compares yearly desertions before and after vesting', () => {
  // Soldiers can leave before vesting in all nine years, and after it only from Year 5. The cliff shows when
  // the second figure beats 1.2 times the first plus one. 94 / 9 = 10.4 and 69 / 5 = 13.8 do that, against
  // 13.5. 90 / 9 = 10 and 65 / 5 = 13 only tie.
  const note = (before, after) => recap({
    vestingHistory: yearly(year => ({ preCliff: year === 1 ? before : 0, vested: year === 9 ? after : 0 })),
  }, yearly(() => 'veteran-compact')).text;
  assert.match(note(94, 69), /kept soldiers until they vested Every package .* about 10 a year\. .* about 14 a year deserted\./);
  assert.match(note(90, 65), /didn't jump when soldiers vested .* 3.?150 Talents\. .* \(about 13 a year\) .* \(about 10 a year\)\./);
});

test('the recruiting note names the group drawn most over all nine years', () => {
  // 61% for five years and 15% for four averages 40.6%. 62% makes it 41.1%. Another group leads at the end.
  for (const [[most, second, last], share, id, message] of [
    [['youth', 'veterans', 'conscripts'], 0.61, 'hazard-pay',
      /recruited Myrmidons, .* 41% .* You chose Hazard Pay \(9 years\)\. .* immediate gold/],
    [['veterans', 'conscripts', 'youth'], 0.62, 'veteran-compact',
      /recruited Veterans, .* 41% .* You chose Veteran Compact \(9 years\)\. /],
    [['conscripts', 'youth', 'veterans'], 0.62, 'families-first',
      /recruited Conscripts, .* 41% .* You chose Families First \(9 years\)\. /],
  ]) {
    const poolHistory = yearly(year => year <= 5
      ? { [most]: share, [second]: 0.9 - share, [last]: 0.1 } : { [most]: 0.15, [second]: 0.25, [last]: 0.6 });
    assert.match(recap({ poolHistory }, yearly(() => id)).text, message);
  }
});

test('the recruiting note lists each package with its years, most used first', () => {
  const mix = pick => recap({}, yearly(pick)).text;
  assert.match(mix(year => year <= 4 ? 'families-first' : 'hazard-pay'),
    /You chose Hazard Pay \(5 years\) and Families First \(4 years\)\. /);
  assert.match(mix(year => year === 1 ? 'hazard-pay' : year <= 3 ? 'families-first' : 'ready-force'),
    /You chose Ready Force \(6 years\), Families First \(2 years\) and Hazard Pay \(1 year\)\. /);
});

test('the pay note checks bonuses and healers against the danger of each year', () => {
  // In year y, 6y soldiers desert and 15y fall. Years 2, 4 and 8 are dangerous, which adds up to 84 and 210.
  const war = 'low high med siege med med med high low';
  const note = (changes, forecasts = war) => recap({
    intensityHistory: forecasts.split(' '),
    desertionHistory: yearly(year => ({ youth: year, veterans: 2 * year, conscripts: 3 * year })),
    casualtyHistory: yearly(year => ({ youth: 4 * year, veterans: 5 * year, conscripts: 6 * year })),
  }, yearly(year => changes[year] ?? 'veteran-compact')).text;
  assert.match(note({ 2: 'ready-force', 4: 'ready-force', 8: 'ready-force' }),
    /rose and fell with the danger You chose Ready Force in every .*\(Years 2, 4 and 8\).* produced 84 desertions and 210 casualties\. In quiet /);
  assert.match(note({}),
    /In Years 2, 4 and 8, at Danger 3–4, you chose Veteran Compact\. Ready Force puts more into both spot pay and healers\. Danger/);
  assert.match(note({ 1: 'hazard-pay', 2: 'ready-force', 4: 'hazard-pay', 8: 'ready-force', 9: 'ready-force' }),
    /In Year 4, .* you chose Hazard Pay\. Ready Force puts more into healers\. In Years 1 and 9, at Danger 1, you chose Hazard Pay and Ready Force\. Heavy spot pay.* 84 desertions and 210 casualties/);
  assert.match(note({}, 'low low med low med low low med low'),
    /never reached Danger 3 .* peak in Year 3 \(a pitched battle\)\. You saw 18 desertions and 45 casualties that year/);
});

test('the year-by-year table and the four charts show the campaign that was played', () => {
  const { state, decisions } = play('TEST-2', mixed);
  const page = show(PP.renderDebrief, state);
  const each = pick => decisions.map(pick);
  const spent = benefit => mixed.map(id => PP.benefitPackageById(id).spend[benefit]);
  const plain = text => text.replace(/\D(?=\d{3}$)/, ''); // 1,042 becomes 1042
  const rows = page.find('tbody').children.map(row => row.children.map(cell => plain(cell.text)));
  assert.deepEqual(rows, each((year, i) => [
    i + 1, dangers[year.intensity].split(' · ')[0], nameOf(mixed[i]),
    ...['spot', 'health', 'survivor', 'pension'].map(benefit => spent(benefit)[i]),
    PP.COHORT_KEYS.map(key => `${Math.round(100 * year.poolShares[key])}%`).join(' / '),
    year.vestingSplit.preCliff, year.vestingSplit.vested, total(year.desertions), total(year.casualties), year.totalForce,
  ].map(String)));
  reads(page, 'Recruit pool: Myrmidons / Veterans / Conscripts');

  const charts = [];
  window.Chart = class { constructor(_, { data }) { charts.push(data.datasets.map(set => set.data)); } };
  const economics = Object.assign(page.find('details', 'Explore the economics'), { open: true, isConnected: true });
  economics.fire('toggle');
  economics.fire('toggle'); // opening it again must not draw them twice
  const danger = each(year => Number(dangers[year.intensity].at(-1)));
  assert.deepEqual(charts, [
    // The vesting chart starts in Year 5, when the first soldiers can be vested.
    [each(year => year.vestingSplit.preCliff), each(year => year.vestingSplit.vested), spent('pension')].map(set => set.slice(4)),
    PP.COHORT_KEYS.map(key => each(year => Number((100 * year.poolShares[key]).toFixed(1)))),
    [danger, spent('spot'), each(year => total(year.desertions))],
    [danger, spent('health'), each(year => total(year.casualties))],
  ]);
});

test('every closed section has a heading, and the pool chart names the groups on this side', () => {
  const page = show(PP.renderDebrief, play('HECTOR', balanced).state, { mode: 'hector' });
  const parts = page.children[0].children;
  const closed = parts.flatMap((part, i) => (part.tag === 'details' || /<details>/.test(part.innerHTML) ? [parts[i - 1]] : []));
  assert.equal(closed.length, 4);
  for (const before of closed) assert.deepEqual([before.tag, before.class], ['h2', 'visually-hidden']);
  assert.equal(new Set(closed.map(before => before.text)).size, 4);
  const pool = page.find('details', 'Explore the economics').children.find(panel => /poolChart/.test(panel.innerHTML));
  assert.match(pool.innerHTML, /aria-label="[^"]*\(Princes, Royal Guards, Militia\)/);

  const { state, decisions: [year] } = play('ILIUM-1', ['long-service']);
  const yearEnd = show(PP.renderRecruit, state, {}, { lastTurnSummary: { ...year, year: 1 } }).children[0].children;
  const at = yearEnd.findIndex(part => part.tag === 'details');
  assert.deepEqual([yearEnd[at - 1].tag, yearEnd[at - 1].text], ['h2', 'Detailed breakdown']);
});

test('the danger help stays open when a click pinned it and focus moves on', () => {
  document.addEventListener = () => {};
  const page = show(PP.renderTurn, PP.initialState(), { goals, intensityHistory: ['low'] });
  const forecast = page.children[0].children[0].querySelector('.forecast');
  const [trigger, help] = [forecast.querySelector('button'), forecast.querySelector('#danger-help')];
  trigger.fire('click');
  trigger.fire('blur');
  assert.equal(help.hidden, false);
  trigger.fire('click');
  assert.equal(help.hidden, true);
});

test('copying takes the whole summary, and a blocked copy opens and selects it instead', async () => {
  const page = recap();
  const summary = page.find('#results-summary');
  const copy = () => page.find('#copy-summary-btn').fire('click');
  let copied;
  let selected = false;
  summary.select = () => { selected = true; };
  const clipboard = { async writeText(text) { copied = text; } };
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard }, configurable: true });
  await copy();
  assert.equal(copied, summary.value);
  assert.match(page.find('#copy-status').text, /^Copied\./);

  clipboard.writeText = async () => { throw new Error('blocked'); };
  await copy();
  assert.match(page.find('#copy-status').text, /^Your browser blocked the copy\. .*press Ctrl\+C/);
  assert.equal(page.find('details', 'Preview your results').open, true);
  assert.equal(selected, true);
});
