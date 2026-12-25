// Greek/Trojan flavor text. Mechanics are identical between modes;
// only labels and narrative strings change.

(function (PP) {
  const COHORT_LABELS = {
    odysseus: {
      youth:    { name: "Myrmidons",  blurb: "Young Achaean warriors. Hot-blooded; want gold now." },
      veterans: { name: "Veterans",    blurb: "Seasoned campaigners. Want healers and pensions." },
      conscripts:{name: "Conscripts",  blurb: "Levied farmers with families at home. Want survivor stipends." },
    },
    hector: {
      youth:    { name: "Princes",    blurb: "Young Trojan nobles. Want glory and gold now." },
      veterans: { name: "Royal Guards",blurb: "Experienced defenders. Want healers and pensions." },
      conscripts:{name: "Militia",    blurb: "Citizen-levies with families inside the walls. Want survivor stipends." },
    },
  };

  const LEVER_LABELS = {
    odysseus: {
      spot:     "Spot Bonus (gold from the day's plunder)",
      health:   "Field Hospitals & Healers",
      survivor: "Survivor Stipends (to widows and children back home)",
      pension:  "Land Grants on Return (5-year service required)",
    },
    hector: {
      spot:     "Spot Bonus (silver from the city's stores)",
      health:   "Temple Healers & Battle Surgeons",
      survivor: "Widow & Orphan Stipends",
      pension:  "Hereditary Land Grants (5-year service required)",
    },
  };

  const TREASURY_LABEL = {
    odysseus: "Agamemnon's Treasury",
    hector:   "Priam's Treasury",
  };

  const PHASE_LABELS = [
    "Phase I — Landing on the Plains",
    "Phase I — Landing on the Plains",
    "Phase I — Landing on the Plains",
    "Phase II — The Long Siege",
    "Phase II — The Long Siege",
    "Phase II — The Long Siege",
    "Phase III — The Final Push",
    "Phase III — The Final Push",
    "Phase III — The Final Push",
  ];

  const YEAR_10 = {
    odysseus: {
      victoryTitle: "Year 10 — The Walls Have Fallen",
      victoryBody:
        "Troy is taken. Your warriors will be sailing home on a short, easy voyage, " +
        "their ships heavy with loot. Surely nothing will go wrong.",
      lossTitle: "Year 10 — The Fleet Withdraws",
      lossBody:
        "Troy still stands. Agamemnon has failed, and no doubt he'll be looking for someone to blame.",
    },
    hector: {
      victoryTitle: "Year 10 — The Achaeans Have Sailed Away",
      victoryBody:
        "The siege is lifted. The Achaeans have sailed away and left behind a curious " +
        "wooden horse as reparations. The men are dragging it through the gates now.",
      lossTitle: "Year 10 — The City Falls",
      lossBody:
        "The walls are breached. The smoke over Ilium is visible from Tenedos.",
    },
  };

  const INTENSITY_LABELS = {
    low:   "Skirmishes",
    med:   "Pitched Battle",
    high:  "Major Engagement",
    siege: "Siege Assault",
  };

  // Student-facing benefit menus. Every option commits the full annual budget,
  // so students compare strategies instead of doing allocation arithmetic.
  const BENEFIT_PACKAGES = [
    {
      id: "balanced-compact",
      name: "Balanced Compact",
      description: "A steady, even offer across all four benefits.",
      spend: { spot: 250, health: 250, survivor: 250, pension: 250 },
    },
    {
      id: "ready-force",
      name: "Ready Force",
      description: "Emphasizes immediate readiness through pay and healing.",
      spend: { spot: 400, health: 400, survivor: 100, pension: 100 },
    },
    {
      id: "hazard-pay",
      name: "Hazard Pay",
      description: "Makes immediate compensation the central promise.",
      spend: { spot: 700, health: 100, survivor: 100, pension: 100 },
    },
    {
      id: "families-first",
      name: "Families First",
      description: "Makes security for soldiers' families the central promise.",
      spend: { spot: 150, health: 150, survivor: 550, pension: 150 },
    },
    {
      id: "long-service",
      name: "Long Service",
      description: "Makes deferred land grants the central promise.",
      spend: { spot: 150, health: 150, survivor: 150, pension: 550 },
    },
    {
      id: "veteran-compact",
      name: "Veteran Compact",
      description: "Pairs medical care with long-service land grants.",
      spend: { spot: 200, health: 350, survivor: 100, pension: 350 },
    },
  ];

  function benefitTier(amount) {
    if (amount <= 199) return "Low";
    if (amount <= 349) return "Medium";
    return "High";
  }

  function benefitPackageById(id) {
    return BENEFIT_PACKAGES.find(pkg => pkg.id === id);
  }

  Object.assign(PP, {
    COHORT_LABELS, LEVER_LABELS, TREASURY_LABEL, PHASE_LABELS, YEAR_10, INTENSITY_LABELS,
    BENEFIT_PACKAGES, benefitTier, benefitPackageById,
  });
})(window.PP = window.PP || {});
