// Year-10 recap and Concept Report Card. The pedagogical payoff lives here.
// Four charts map the player's choices to the three target concepts, backed by a
// year-by-year data table. A plain-text results summary is ready to copy.

(function (PP) {
  const {
    MIN_FORCE, totalHeadcount, COHORT_KEYS,
    VESTING_TENURE, TURNS,
    YEAR_10, COHORT_LABELS, benefitPackageById,
  } = PP;

  function renderDebrief(root, ctx) {
    const s = ctx.state;
    const recap = YEAR_10[s.mode];
    const final = totalHeadcount(s);

    const wrap = el("div");

    const recapPanel = el("div", { class: "panel" });
    recapPanel.innerHTML = `
      <h2>${s.victory ? recap.victoryTitle : recap.lossTitle}</h2>
      <div class="grid-2">
        <div>
          <h3>Military mission</h3>
          <div class="verdict ${s.victory ? "win" : "loss"}">${s.victory ? "Victory" : "Defeat"}</div>
          <p>You earned ${Math.round(s.loot)} Talents of loot, and the target was ${s.goals.loot}. You finished with ${final} soldiers and needed at least ${MIN_FORCE}.</p>
        </div>
        <div>
          <h3>HR performance</h3>
          <div class="verdict">${s.hr.rating}</div>
          <p>${hrLines(s).join("<br>")}</p>
        </div>
      </div>
      <p class="bottom-line"><strong>Key takeaway</strong> · ${keyTakeaway(s)}</p>
    `;
    wrap.appendChild(recapPanel);

    const scorePanel = el("details", { class: "panel" });
    scorePanel.innerHTML = `
      <summary>Review your benefit decisions</summary>
      <p>${s.victory ? recap.victoryBody : recap.lossBody}</p>
      <p>${s.totalCasualties} casualties · ${s.totalDesertions} desertions</p>
    `;
    const packageHistory = el("div");
    packageHistory.innerHTML = `
      <h3>Your benefit strategy</h3>
      <p>These are the packages you chose, in order:</p>
    `;
    const historyList = el("ol", { class: "package-history" });
    for (const [index, id] of s.packageHistory.entries()) {
      const pkg = benefitPackageById(id);
      historyList.appendChild(el("li", {}, `Year ${index + 1}: ${pkg ? pkg.name : "Unknown package"}`));
    }
    packageHistory.appendChild(historyList);
    scorePanel.appendChild(packageHistory);

    const cliffPanel = el("div", { class: "panel" });
    cliffPanel.innerHTML = `
      <h2>Concept I — The Vesting Cliff</h2>
      <p>Your pension promise kept soldiers from leaving only until their own fifth year of service. Once they were vested, leaving no longer cost them the benefit, so desertions became more common.</p>
      <canvas id="cliffChart" height="120" role="img" aria-label="Line chart of campaign years 5 through 9, when pensions begin to vest. It compares desertions among soldiers who have not yet vested with desertions among soldiers who have, alongside pension spending. The trend is described in the text above and below this chart. Exact values for all nine years are in the year-by-year table below."></canvas>
      <p class="event-line">Workers are less likely to quit while they still have an unvested benefit to lose. In your army that pull was strongest for veterans and conscripts, who value the land grant most. It ended for each soldier once that soldier's own benefit vested, whatever year of the war it was.</p>
    `;

    const sortingPanel = el("div", { class: "panel" });
    sortingPanel.innerHTML = `
      <h2>Concept II — Self-Selection</h2>
      <p>Your benefit menu changed who showed up to enlist each year. The pool below moves with your choices:</p>
      <canvas id="poolChart" height="160" role="img" aria-label="Stacked chart of the recruit-pool composition (${COHORT_KEYS.map(key => COHORT_LABELS[s.mode][key].name).join(", ")}) over the nine decision years, shifting with your benefit choices. The relationship is described in the surrounding text. Exact values are in the year-by-year table below."></canvas>
      <p class="event-line">If you spent heavily on survivor benefits, you drew conscripts. If you spent heavily on health and pensions, you drew veterans. If you spent heavily on spot bonuses, you drew youth, who are cheaper to attract but more fragile in battle.</p>
    `;

    const compensatingPanel = el("div", { class: "panel" });
    compensatingPanel.innerHTML = `
      <h2>Concept III — Compensating Differentials</h2>
      <p>Danger raises the pay workers require to stay on the job. A spot bonus makes up for the danger and keeps them from quitting. Health spending does a different job, because it protects workers from the hazard itself.</p>
      <canvas id="quitChart" height="140" role="img" aria-label="Chart comparing campaign intensity, spot-bonus spending, and desertions by year. It shows the compensation and quitting channels separately from casualties. Exact values are in the year-by-year table below."></canvas>
      <p class="event-line">In the years when danger rose, compare your spot pay with your desertions. Extra pay compensates workers for the risk right away, while an unvested pension gives them a separate reason to stay.</p>
      <canvas id="casualtyChart" height="140" role="img" aria-label="Chart comparing campaign intensity, health spending, and casualties by year. It shows health spending reducing the physical hazard without representing quit compensation. Exact values are in the year-by-year table below."></canvas>
      <p class="event-line">Health spending changes casualty exposure, not the compensation required to accept dangerous work.</p>
    `;

    const economics = el("details", { class: "panel" });
    economics.innerHTML = "<summary>Explore the economics</summary>";
    const items = buildTakeaways(s);
    [cliffPanel, sortingPanel, compensatingPanel].forEach((panel, index) => {
      const item = items[index];
      const note = el("div", { class: "takeaway" });
      note.append(el("div", { class: "takeaway-title" }, item.title),
        el("div", { class: "takeaway-body" }, item.body));
      panel.querySelector("h2").after(note);
      economics.appendChild(panel);
    });

    const sharePanel = el("div");
    sharePanel.innerHTML = `
      <div class="row-actions">
        <button id="copy-summary-btn">Copy results</button>
        <button class="ghost" id="play-again-btn">Play again ↻</button>
      </div>
      <div id="copy-status" aria-live="polite"></div>
    `;
    recapPanel.appendChild(sharePanel);
    const preview = el("details", { class: "panel" });
    preview.innerHTML = `
      <summary>Preview your results</summary>
      <textarea id="results-summary" class="summary-box" readonly rows="8"
        aria-label="Results summary"></textarea>
    `;
    // Each closed section gets a heading, so screen-reader users can jump to it.
    const heading = text => el("h2", { class: "visually-hidden" }, text);
    wrap.append(
      heading("Your benefit decisions"), scorePanel,
      heading("The economics"), economics,
      heading("Year-by-year data"), dataTablePanel(s),
      heading("Results preview"), preview);
    root.appendChild(wrap);

    const summaryBox = preview.querySelector("#results-summary");
    summaryBox.value = buildResultsSummary(s);
    const copyStatus = sharePanel.querySelector("#copy-status");
    sharePanel.querySelector("#copy-summary-btn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(summaryBox.value);
        copyStatus.textContent = "Copied.";
      } catch (e) {
        preview.open = true;
        summaryBox.focus();
        summaryBox.select();
        copyStatus.textContent = "Your browser blocked the copy. Your results are selected below, so press Ctrl+C (or Cmd+C) to copy them.";
      }
    });

    const playAgain = sharePanel.querySelector("#play-again-btn");
    if (playAgain) {
      playAgain.addEventListener("click", () => {
        if (PP.trackEvent) PP.trackEvent("play-again", "Restarted the game");
        economics.querySelectorAll("canvas").forEach(canvas => window.Chart?.getChart?.(canvas)?.destroy());
        ctx.replaySeed = s.seed;
        ctx.state = null;
        ctx.lastTurnSummary = null;
        ctx.goto("intro");
      });
    }

    let drawn = false;
    economics.addEventListener("toggle", () => {
      if (!economics.open || drawn || !economics.isConnected) return;
      drawn = true;
      if (typeof window.Chart === "function") {
        drawCliffChart(window.Chart, s);
        drawPoolChart(window.Chart, s);
        drawQuitChart(window.Chart, s);
        drawCasualtyChart(window.Chart, s);
      } else {
        for (const canvas of economics.querySelectorAll("canvas")) {
          canvas.replaceWith(textFallback());
        }
      }
    });
  }

  // One observation per concept, in the same order as the panels.
  function buildTakeaways(s) {
    const n0 = (v) => Math.round(v).toLocaleString();
    const cl = COHORT_LABELS[s.mode];
    const cashWord = s.mode === "hector" ? "silver" : "gold";

    const casByYear = s.casualtyHistory.map(c => c.youth + c.veterans + c.conscripts);
    const desByYear = s.desertionHistory.map(d => d.youth + d.veterans + d.conscripts);
    const intensityNum = s.intensityHistory.map(i => ({ low: 1, med: 2, high: 3, siege: 4 }[i]));

    const lever = { spot: 0, health: 0, survivor: 0, pension: 0 };
    for (const x of s.spendHistory) {
      lever.spot += x.spot; lever.health += x.health;
      lever.survivor += x.survivor; lever.pension += x.pension;
    }

    const items = [];

    // --- Takeaway 1: the vesting cliff (forfeiture lock-in expiring at each
    // soldier's own Year 5, not a fixed calendar year) ---
    const preCliffTotal = s.vestingHistory.reduce((a, v) => a + v.preCliff, 0);
    const vestedTotal = s.vestingHistory.reduce((a, v) => a + v.vested, 0);
    const vestedPossibleYears = Math.max(1, TURNS - VESTING_TENURE + 1);
    const preAvg = preCliffTotal / TURNS;
    const postAvg = vestedTotal / vestedPossibleYears;
    const jump = postAvg > preAvg * 1.2 + 1;
    if (lever.pension < 720) {
      items.push({
        title: "You never built a vesting cliff",
        body: `Across nine years you committed only ${n0(lever.pension)} Talents to land grants — the one ` +
          `benefit that vests on a ${VESTING_TENURE}-year service requirement. With almost no deferred, forfeitable ` +
          `compensation on the table, nothing locked your soldiers in: retention rode on same-year ` +
          `${cashWord} and the campaign's ordinary quit pressure. That can work, but you left the single most powerful long-term ` +
          `retention lever an employer has — the golden handcuff of an unvested promise — sitting unused.`,
      });
    } else if (jump) {
      items.push({
        title: "You bought lock-in, then watched it vest away",
        body: `You put ${n0(lever.pension)} Talents into land grants, and the forfeiture risk did its job: ` +
          `soldiers still short of their own ${VESTING_TENURE}-year mark deserted at about ${n0(preAvg)} a year. ` +
          `Once individual soldiers crossed that mark, the handcuffs came off for them specifically — desertions ` +
          `among your vested soldiers ran to roughly ${n0(postAvg)} a year. That is the vesting cliff: deferred ` +
          `compensation suppresses quits only while it is still at risk, and it hits veterans and conscripts hardest ` +
          `— they value the land grant most. Real plans smooth this with graded vesting, so retention doesn't fall ` +
          `off a ledge the moment a worker crosses the line.`,
      });
    } else {
      items.push({
        title: "Your vesting cliff held — for now",
        body: `You funded land grants with ${n0(lever.pension)} Talents. Desertions among vested soldiers ` +
          `(about ${n0(postAvg)} a year) stayed close to desertions among soldiers still short of their own ` +
          `${VESTING_TENURE}-year mark (about ${n0(preAvg)} a year). Either strong spot compensation masked the ` +
          `cliff, or the war ended before much of your force fully vested. Try changing the package in Year 5 ` +
          `on a replay and compare departures.`,
      });
    }

    // --- Takeaway 2: self-selection (the menu screens who enlists) ---
    const poolAvg = { youth: 0, veterans: 0, conscripts: 0 };
    for (const p of s.poolHistory) {
      poolAvg.youth += p.youth; poolAvg.veterans += p.veterans; poolAvg.conscripts += p.conscripts;
    }
    const nPool = Math.max(1, s.poolHistory.length);
    for (const k of COHORT_KEYS) poolAvg[k] /= nPool;
    const dom = COHORT_KEYS.reduce((a, b) => (poolAvg[b] > poolAvg[a] ? b : a));
    const domPct = Math.round(poolAvg[dom] * 100);
    const domName = cl[dom].name;
    const T2 = {
      youth: {
        title: `Your menu recruited ${domName} — fast and cheap, but brittle`,
        body: `${domName} made up about ${domPct}% of your recruit pool, the largest share. They are drawn by ` +
          `immediate ${cashWord} — spot bonuses, which took ${n0(lever.spot)} of your Talents — and they come ` +
          `cheap. But that is self-selection at work: the benefit menu doesn't just change incentives, it selects ` +
          `who walks through the door. A spot-heavy menu buys you the youngest, most fragile cohort, who take ` +
          `casualties hardest once the fighting turns serious.`,
      },
      veterans: {
        title: `Your menu recruited ${domName} — durable, but you paid for them`,
        body: `${domName} were your largest cohort at about ${domPct}% of the pool. They sort toward healers and ` +
          `pensions — you spent ${n0(lever.health)} on field hospitals and ${n0(lever.pension)} on land grants — ` +
          `and they repay it with lower frailty and the strongest arms on the field. This is self-selection ` +
          `running in your favor: a health-and-pension menu screens for exactly the experienced workers who value ` +
          `those benefits most, and they are worth the premium.`,
      },
      conscripts: {
        title: `Your menu recruited ${domName} — family-motivated levies`,
        body: `${domName} dominated your pool at about ${domPct}%. They are drawn by survivor stipends — you ` +
          `committed ${n0(lever.survivor)} Talents to widows and families back home — because what they value ` +
          `is security for the people they left behind. The lesson of self-selection is that the benefit you ` +
          `emphasize chooses your workforce for you: lead with family protection and you field citizen-levies, ` +
          `not glory-hunting youth or seasoned veterans.`,
      },
    };
    items.push(T2[dom]);

    // --- Takeaway 3: compensating differentials (danger pulls required pay up) ---
    // Judge every year, not just the first peak: did pay and healers rise with
    // the danger (Ready Force levels at Danger 3–4), and did quiet years avoid
    // cash that only offsets danger?
    const years = list => {
      const n = list.map(i => i + 1);
      return n.length === 1 ? `Year ${n[0]}` : `Years ${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
    };
    const peakIdx = intensityNum.flatMap((n, i) => (n >= 3 ? [i] : []));
    const quietIdx = intensityNum.flatMap((n, i) => (n === 1 ? [i] : []));
    const underPeaks = peakIdx.filter(i => s.spendHistory[i].spot < 400 || s.spendHistory[i].health < 400);
    const cashQuiet = quietIdx.filter(i => s.spendHistory[i].spot >= 400);
    const peakCas = peakIdx.reduce((n, i) => n + casByYear[i], 0);
    const peakDes = peakIdx.reduce((n, i) => n + desByYear[i], 0);
    const peakLevel = Math.max(...intensityNum);
    const peakYear = intensityNum.indexOf(peakLevel) + 1;
    const intensityName = { 1: "skirmishing", 2: "a pitched battle" }[peakLevel];
    if (peakIdx.length && !underPeaks.length && !cashQuiet.length) {
      items.push({
        title: "Your pay rose and fell with the danger",
        body: `In every Danger 3–4 year (${years(peakIdx)}) you spent at least 400 Talents each on spot pay ` +
          `and healers. Those years produced ${n0(peakDes)} desertions and ${n0(peakCas)} casualties. ` +
          `${quietIdx.length ? "In quiet years you skipped heavy cash, which only offsets danger. " : ""}` +
          `That is a compensating differential: risky work commands extra pay, and it's worth paying when the risk is real.`,
      });
    } else if (peakIdx.length) {
      const parts = [];
      if (underPeaks.length) {
        const low = key => underPeaks.some(i => s.spendHistory[i][key] < 400);
        const what = low("spot") && low("health") ? "spot pay or healers" : low("spot") ? "spot pay" : "healers";
        parts.push(`In ${years(underPeaks)}, at Danger 3–4, you spent less than 400 Talents on ${what}.`);
      }
      if (cashQuiet.length) parts.push(`In ${years(cashQuiet)}, at Danger 1, you spent 400 or more on spot pay, which only offsets danger.`);
      items.push({
        title: "Your pay didn't track the danger",
        body: `${parts.join(" ")} Danger 3–4 years produced ${n0(peakDes)} desertions and ${n0(peakCas)} casualties. ` +
          `Labor economics calls the extra pay a dangerous job commands a compensating differential. ` +
          `Pay it when the risk is high, and shift toward land grants and health care in safer years.`,
      });
    } else {
      items.push({
        title: "A quieter campaign still carries risk",
        body: `Fighting first reached its peak in Year ${peakYear} (${intensityName}). ` +
          `You saw ${n0(desByYear[peakYear - 1])} desertions and ${n0(casByYear[peakYear - 1])} casualties that year. If danger rose, ` +
          `how would you divide your budget between extra pay to retain workers and medical care to protect them?`,
      });
    }

    // --- Capstone: the economist's bottom line ---
    return items;
  }

  function keyTakeaway(s) {
    const shortLoot = Math.round(s.loot) < s.goals.loot;
    const shortForce = totalHeadcount(s) < MIN_FORCE;
    const mission = s.victory ? "You won the campaign"
      : shortLoot && shortForce ? "You fell short on both loot and troop strength"
      : shortLoot ? `You kept enough soldiers but fell ${s.goals.loot - Math.round(s.loot)} loot short`
      : "You earned enough loot but finished short of soldiers";
    // The review compares rates, not head counts, and a rate can tie the all-Balanced force's.
    const fewerQuits = s.hr.quits < s.goals.quits, fewerLosses = s.hr.losses < s.goals.losses;
    const smaller = "you lost a smaller share of your soldiers than the all-Balanced force";
    const [better, other, tied] = fewerQuits
      ? ["desertion", "casualty", s.hr.losses === s.goals.losses]
      : ["casualty", "desertion", s.hr.quits === s.goals.quits];
    const review = s.hr.rating === "Mixed"
      ? `you lost a larger share of your soldiers than the all-Balanced force, though your ${better} rate was lower`
      : s.hr.rating === "Needs improvement" ? "you lost a larger share of your soldiers than the all-Balanced force, and neither rate was lower"
      : s.hr.rating === "At benchmark" ? "you lost the same share of soldiers as the all-Balanced force"
      : fewerQuits && fewerLosses ? `${smaller} to both desertion and battle`
      : !fewerQuits && !fewerLosses ? smaller
      : tied ? `${smaller}. Your ${better} rate was lower and your ${other} rate was the same`
      : `${smaller}, though your ${other} rate was higher`;
    const prompt = s.hr.rating === "Mixed"
      ? fewerQuits ? "How could you protect more soldiers in battle?" : "How could you keep more soldiers from leaving?"
      : s.hr.rating === "Needs improvement" ? "Which risk would you tackle first?"
      : s.hr.rating === "At benchmark" ? "Which rate would you try to lower?"
      : s.victory ? "Which package would you keep?" : "How could you meet the mission without losing that advantage?";
    return `${mission}. ${review[0].toUpperCase() + review.slice(1)}. ${prompt}`;
  }

  function hrLines(s) {
    const pct = v => `${v.toFixed(2)}%`;
    return [
      `Soldiers lost ${pct(s.hr.lost)} (all-Balanced force ${pct(s.goals.lost)}, ${s.hr.lost < s.goals.lost ? "lower rate" : s.hr.lost === s.goals.lost ? "same rate" : "higher rate"})`,
      `Desertions ${pct(s.hr.quits)} (${pct(s.goals.quits)}) · Casualties ${pct(s.hr.losses)} (${pct(s.goals.losses)})`,
    ];
  }

  function buildResultsSummary(s) {
    return [
      `Campaign seed: ${s.seed}`,
      `Military mission: ${s.victory ? "Victory" : "Defeat"}`,
      `Loot: ${Math.round(s.loot)} (target ${s.goals.loot}) · Force: ${totalHeadcount(s)} (minimum ${MIN_FORCE})`,
      `HR performance: ${s.hr.rating}`,
      ...hrLines(s),
      `Key takeaway: ${keyTakeaway(s)}`,
    ].join("\n");
  }

  // On a narrow phone the legend needs a taller chart. Elsewhere the canvas's own size decides.
  function chartShape() {
    return window.innerWidth < 480 ? 1.2 : null;
  }

  function drawCliffChart(Chart, s) {
    // Show only the years when soldiers can be vested. The data table keeps all nine.
    const first = VESTING_TENURE - 1;
    const labels = s.desertionHistory.map((_, i) => `Y${i + 1}`).slice(first);
    const preCliffDesertions = s.vestingHistory.map(v => v.preCliff).slice(first);
    const vestedDesertions = s.vestingHistory.map(v => v.vested).slice(first);
    const pensionSpend = s.spendHistory.map(x => x.pension).slice(first);
    new Chart(document.getElementById("cliffChart"), {
      data: {
        labels,
        datasets: [
          { type: "line", label: "Pre-cliff desertions (not yet vested)", data: preCliffDesertions,
            borderColor: "#c98b3b", backgroundColor: "#c98b3b",
            yAxisID: "y", tension: 0.2 },
          { type: "line", label: "Vested desertions", data: vestedDesertions,
            borderColor: "#a8351a", backgroundColor: "#a8351a",
            yAxisID: "y", tension: 0.2 },
          { type: "bar",  label: "Pension spend (Talents)", data: pensionSpend,
            backgroundColor: "rgba(106, 76, 147, 0.6)",
            yAxisID: "y1" },
        ],
      },
      options: {
        responsive: true,
        aspectRatio: chartShape(),
        scales: {
          y:  { position: "left",  title: { display: true, text: "Desertions" } },
          y1: { position: "right", title: { display: true, text: "Pension spend" }, grid: { display: false } },
        },
      },
    });
  }

  function drawPoolChart(Chart, s) {
    const labels = s.poolHistory.map((_, i) => `Y${i + 1}`);
    new Chart(document.getElementById("poolChart"), {
      type: "bar",
      data: {
        labels,
        datasets: COHORT_KEYS.map(key => ({
          label: COHORT_LABELS[s.mode][key].name,
          data: s.poolHistory.map(p => +(p[key] * 100).toFixed(1)),
          backgroundColor: poolColor(key),
          stack: "pool",
        })),
      },
      options: {
        responsive: true,
        aspectRatio: chartShape(),
        scales: {
          x: { stacked: true },
          y: { stacked: true, max: 100, title: { display: true, text: "% of recruit pool" } },
        },
      },
    });
  }

  function drawQuitChart(Chart, s) {
    const labels = s.intensityHistory.map((_, i) => `Y${i + 1}`);
    const intensityNum = s.intensityHistory.map(i => ({ low: 1, med: 2, high: 3, siege: 4 }[i]));
    const spotSpend = s.spendHistory.map(x => x.spot);
    const desertions = s.desertionHistory.map(c => c.youth + c.veterans + c.conscripts);
    new Chart(document.getElementById("quitChart"), {
      data: {
        labels,
        datasets: [
          { type: "line", label: "Intensity (1-4)", data: intensityNum,
            borderColor: "#8a3a1f", backgroundColor: "#8a3a1f",
            yAxisID: "y", tension: 0, stepped: true },
          { type: "bar", label: "Spot compensation", data: spotSpend,
            backgroundColor: "rgba(201,139,59,0.6)", yAxisID: "y1" },
          { type: "line", label: "Desertions", data: desertions,
            borderColor: "#a8351a", backgroundColor: "#a8351a", yAxisID: "y2", tension: 0.2 },
        ],
      },
      options: {
        responsive: true,
        aspectRatio: chartShape(),
        scales: {
          y:  { position: "left",  min: 0, max: 4, title: { display: true, text: "Intensity" } },
          y1: { position: "right", title: { display: true, text: "Spot Talents" }, grid: { display: false } },
          y2: { position: "left", title: { display: true, text: "Desertions" }, grid: { display: false } },
        },
      },
    });
  }

  function drawCasualtyChart(Chart, s) {
    const labels = s.intensityHistory.map((_, i) => `Y${i + 1}`);
    const intensityNum = s.intensityHistory.map(i => ({ low: 1, med: 2, high: 3, siege: 4 }[i]));
    const healthSpend = s.spendHistory.map(x => x.health);
    const casualties = s.casualtyHistory.map(c => c.youth + c.veterans + c.conscripts);
    new Chart(document.getElementById("casualtyChart"), {
      data: {
        labels,
        datasets: [
          { type: "line", label: "Intensity (1-4)", data: intensityNum,
            borderColor: "#8a3a1f", backgroundColor: "#8a3a1f",
            yAxisID: "y", tension: 0, stepped: true },
          { type: "bar", label: "Health spend", data: healthSpend,
            backgroundColor: "rgba(44,110,58,0.6)", yAxisID: "y1" },
          { type: "bar", label: "Casualties", data: casualties,
            backgroundColor: "rgba(168,53,26,0.6)", yAxisID: "y1" },
        ],
      },
      options: {
        responsive: true,
        aspectRatio: chartShape(),
        scales: {
          y:  { position: "left", min: 0, max: 4, title: { display: true, text: "Intensity" } },
          y1: { position: "right", title: { display: true, text: "Talents / Casualties" }, grid: { display: false } },
        },
      },
    });
  }

  function poolColor(key) {
    return { youth: "#c98b3b", veterans: "#8a3a1f", conscripts: "#5e7a3a" }[key];
  }

  function textFallback() {
    const p = el("p", { class: "event-line" },
      "This chart could not load. The same numbers appear in the year-by-year table below.");
    return p;
  }

  // Every value the four charts plot, as a real table. It serves screen-reader
  // users, anyone whose network blocks the chart library, and students taking
  // notes for the discussion post.
  function dataTablePanel(s) {
    const cl = COHORT_LABELS[s.mode];
    const n0 = (v) => Math.round(v).toLocaleString();
    const pct = (v) => `${Math.round(v * 100)}%`;
    const sum = (o) => o.youth + o.veterans + o.conscripts;
    const panel = el("div", { class: "panel" });
    panel.innerHTML = `
      <details>
        <summary>View year-by-year data</summary>
        <p>Spending is in Talents. Recruit pool shows each group's share of next year's applicants. On a narrow screen, scroll the table sideways.</p>
        <div class="table-scroll" role="region" tabindex="0" aria-labelledby="year-data-caption">
          <table class="year-data">
            <caption id="year-data-caption">Your campaign by year</caption>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Campaign</th>
                <th scope="col">Package</th>
                <th scope="col">Spot bonus</th>
                <th scope="col">Healers</th>
                <th scope="col">Survivor stipends</th>
                <th scope="col">Land grants</th>
                <th scope="col">Recruit pool: ${cl.youth.name} / ${cl.veterans.name} / ${cl.conscripts.name}</th>
                <th scope="col">Desertions before vesting</th>
                <th scope="col">Desertions after vesting</th>
                <th scope="col">Desertions, total</th>
                <th scope="col">Casualties</th>
                <th scope="col">Force at year end</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </details>
    `;
    const body = panel.querySelector("tbody");
    for (let i = 0; i < s.spendHistory.length; i += 1) {
      const sp = s.spendHistory[i];
      const pool = s.poolHistory[i];
      const vest = s.vestingHistory[i];
      const pkg = benefitPackageById(s.packageHistory[i]);
      const row = el("tr");
      row.appendChild(el("th", { scope: "row" }, String(i + 1)));
      for (const text of [
        PP.INTENSITY_LABELS[s.intensityHistory[i]],
        pkg ? pkg.name : "Unknown package",
        n0(sp.spot), n0(sp.health), n0(sp.survivor), n0(sp.pension),
        `${pct(pool.youth)} / ${pct(pool.veterans)} / ${pct(pool.conscripts)}`,
        n0(vest.preCliff), n0(vest.vested), n0(sum(s.desertionHistory[i])),
        n0(sum(s.casualtyHistory[i])),
        n0(sum(s.headcountHistory[i])),
      ]) {
        row.appendChild(el("td", {}, text));
      }
      body.appendChild(row);
    }
    return panel;
  }

  function el(tag, attrs = {}, text) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    return e;
  }

  Object.assign(PP, { renderDebrief });
})(window.PP = window.PP || {});
