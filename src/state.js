// Game state + reducers. Pure: no DOM, no side effects.
// One cohort = one of {youth, veterans, conscripts}, partitioned into tenure
// buckets. Each bucket tracks headcount and the AVERAGE accrued pension balance
// per soldier in that bucket. (Average is fine: we apply uniform per-soldier
// accrual and uniform-rate desertion within a bucket.)

(function (PP) {
  const { mulberry32, hashSeedToInt, BENEFIT_PACKAGES, benefitPackageById } = PP;

  const COHORT_KEYS = ["youth", "veterans", "conscripts"];

  const COHORT_PARAMS = {
    youth:      { w: { spot: 1.0, health: 0.2, survivor: 0.1, pension: 0.1 },
                  frailty: 1.10, combat: 1.00 },
    veterans:   { w: { spot: 0.3, health: 0.9, survivor: 0.3, pension: 0.8 },
                  frailty: 0.85, combat: 1.40 },
    conscripts: { w: { spot: 0.4, health: 0.4, survivor: 1.0, pension: 0.6 },
                  frailty: 1.00, combat: 1.05 },
  };

  const VESTING_TENURE = 5;
  const TURNS = 9;
  const ANNUAL_BUDGET = 1000;
  const RECRUITS_PER_YEAR = 200;
  const MIN_FORCE = 100;

  function initialState({ mode = "odysseus", seed = "ILIUM-1" } = {}) {
    const seedInt = hashSeedToInt(seed);
    const rand = mulberry32(seedInt);
    return {
      mode,
      seed,
      seedInt,
      rand,
      turn: 1,
      loot: 0,
      totalDesertions: 0,
      totalCasualties: 0,
      cohorts: COHORT_KEYS.map(key => ({
        key,
        buckets: makeInitialBuckets(key),
      })),
      spendHistory: [],
      packageHistory: [],
      intensityHistory: [],
      desertionHistory: [],
      casualtyHistory: [],
      poolHistory: [],
      headcountHistory: [],
      vestingHistory: [],
      finished: false,
      victory: false,
      exposure: 0,
      hr: null,
    };
  }

  function makeInitialBuckets(cohortKey) {
    const start = { youth: 200, veterans: 150, conscripts: 150 }[cohortKey];
    const buckets = [];
    // One bucket past the last turn, so aging after year nine keeps the original force.
    for (let t = 1; t <= TURNS + 1; t++) {
      buckets.push({ tenure: t, count: t === 1 ? start : 0, accrued: 0 });
    }
    return buckets;
  }

  function totalHeadcount(state) {
    return state.cohorts.reduce(
      (s, c) => s + c.buckets.reduce((a, b) => a + b.count, 0), 0);
  }

  function cohortHeadcount(cohort) {
    return cohort.buckets.reduce((a, b) => a + b.count, 0);
  }

  function recordPackageChoice(state, packageId) {
    if (!benefitPackageById(packageId)) {
      throw new Error(`unknown benefit package: ${packageId}`);
    }
    state.packageHistory.push(packageId);
  }

  function activeBenefitPackage(state) {
    const previousId = state.packageHistory[state.packageHistory.length - 1];
    return benefitPackageById(previousId) || BENEFIT_PACKAGES[0];
  }

  Object.assign(PP, {
    COHORT_KEYS, COHORT_PARAMS, VESTING_TENURE, TURNS, ANNUAL_BUDGET,
    RECRUITS_PER_YEAR, MIN_FORCE,
    initialState, totalHeadcount, cohortHeadcount,
    recordPackageChoice, activeBenefitPackage,
  });
})(window.PP = window.PP || {});
