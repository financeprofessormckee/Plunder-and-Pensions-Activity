// Turn screen — the main play surface. Top: phase + intensity warning.
// Middle: benefit-package chooser. Bottom: 3 cohort dashboards.
// "End Turn" resolves and routes to recruit.

(function (PP) {
  const {
    ANNUAL_BUDGET, COHORT_KEYS, cohortHeadcount, totalHeadcount,
    resolveTurn,
    COHORT_LABELS, LEVER_LABELS, PHASE_LABELS, INTENSITY_LABELS,
    BENEFIT_PACKAGES, benefitTier, activeBenefitPackage, recordPackageChoice,
  } = PP;

  function renderTurn(root, ctx) {
    const s = ctx.state;
    const labels = COHORT_LABELS[s.mode];
    const levers = LEVER_LABELS[s.mode];
    const intensity = s.intensityHistory[s.turn - 1];
    const rates = PP.workforceRates(s);
    const rank = ["low", "med", "high", "siege"].indexOf(intensity) + 1;
    // After Year 1, set both forces side by side over the same years.
    const balancedForce = s.turn > 1 ? s.goals.hrPace[s.turn - 2] : s.goals;
    const goalRow = (label, key) => `
      <tr><th scope="row">${label}</th>
      ${s.turn > 1 ? `<td>${rates[key].toFixed(2)}%</td>` : ""}
      <td>${balancedForce[key].toFixed(2)}%</td></tr>`;

    const wrap = el("div");

    const head = el("div", { class: "panel" });
    const seer = s.mode === "odysseus" ? "Calchas" : "Cassandra";
    head.innerHTML = `
      <h2>${PHASE_LABELS[s.turn - 1]} — Year ${s.turn}</h2>
      <div class="forecast">
        <span>${seer} foresees</span>
        <button type="button" class="intensity ${intensity}" aria-expanded="false"
          aria-controls="danger-help" aria-describedby="danger-help">${INTENSITY_LABELS[intensity]} · Danger ${rank} of 4 ⓘ</button>
        <div id="danger-help" hidden>
          1 Skirmishes · 2 Pitched Battle · 3 Major Engagement · 4 Siege Assault.
          Higher danger means more loot per soldier, but more casualties and more pressure to quit.
          At Danger 3–4 you need both extra pay, so soldiers stay, and healers, so they live.
          In a quiet year extra pay is wasted, because there's little danger to pay for.
          Land grants keep soldiers from quitting until their fifth year of service, so fund them in quiet years.
        </div>
      </div>
      <p class="event-line">${intensityFlavor(s, intensity)}</p>
      <div class="grid-2 goals">
        <div>
          <h3>Military mission</h3>
          <p>Earn at least ${s.goals.loot} loot and finish with ${PP.MIN_FORCE} or more soldiers.</p>
          <strong>Now · ${Math.round(s.loot)} loot · ${totalHeadcount(s)} soldiers</strong>
        </div>
        <div>
          <h3>HR goals</h3>
          <p>For a <strong>Strong</strong> review, lose fewer soldiers than the all-Balanced force. Lower is better.</p>
          <table><thead><tr><th scope="col">Annual rate</th>${s.turn > 1 ? '<th scope="col">So far</th>' : ""}
          <th scope="col">All-Balanced force${s.turn > 1 ? " so far" : ", all 9 years"}</th></tr></thead><tbody>
          ${goalRow("Soldiers lost", "lost")}${goalRow("Desertions", "quits")}${goalRow("Casualties", "losses")}</tbody></table>
          <details><summary>How HR scores your campaign</summary>
            The comparison force chose Balanced Compact every year in this same campaign.
            Soldiers lost counts desertions and casualties together, against each year's starting force.
            Desertions and casualties show where the losses came from, since most packages cut one and raise the other.
            Rates so far cover the same years for both forces and can change as fighting intensifies.
            The review compares the two forces after Year 9.
            Lose the same share for At benchmark. Lose more but beat one of the two rates for Mixed, or neither for Needs improvement.
          </details>
        </div>
      </div>
    `;
    const forecast = head.querySelector(".forecast");
    const trigger = forecast.querySelector("button");
    const help = forecast.querySelector("#danger-help");
    let pinned = false;
    function showHelp(open) {
      help.hidden = !open;
      if (open) document.addEventListener("keydown", escapeHelp);
      else document.removeEventListener("keydown", escapeHelp);
      trigger.setAttribute("aria-expanded", String(open));
    }
    trigger.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse") showHelp(true);
    });
    forecast.addEventListener("pointerleave", () => { if (!pinned) showHelp(false); });
    trigger.addEventListener("click", () => {
      pinned = !pinned;
      showHelp(pinned);
    });
    function dismiss() {
      pinned = false;
      showHelp(false);
    }
    // Help opened by a click stays until a second click or Escape. Closing it on blur would
    // move the page under the pointer, and the click that took the focus would miss.
    trigger.addEventListener("blur", () => { if (!pinned) dismiss(); });
    function escapeHelp(e) {
      if (e.key === "Escape") dismiss();
    }
    wrap.appendChild(head);

    const leversPanel = el("div", { class: "panel" });
    leversPanel.innerHTML = `
      <h2>Benefit Menu — Year ${s.turn}</h2>
      <p class="event-line">Choose one complete ${ANNUAL_BUDGET.toLocaleString("en-US")}-Talent benefit package. You can change plans each year.</p>
    `;
    const choices = el("fieldset", { class: "package-choices" });
    choices.innerHTML = `<legend>Choose this year's benefit package</legend>`;
    let selectedPackage = activeBenefitPackage(s);
    for (const pkg of BENEFIT_PACKAGES) {
      const choice = el("label", { class: "package-choice" });
      const rows = ["spot", "health", "survivor", "pension"].map(key => {
        const amount = pkg.spend[key];
        return `<span><strong>${shortLeverName(key, s.mode)}</strong><em class="tier tier-${benefitTier(amount).toLowerCase()}">${benefitTier(amount)}</em> ${amount} Talents</span>`;
      }).join("");
      choice.innerHTML = `
        <input type="radio" name="benefit-package" value="${pkg.id}"
               ${pkg.id === selectedPackage.id ? "checked" : ""} />
        <span class="package-choice__body">
          <span class="package-choice__name">${pkg.name}</span>
          <span class="package-choice__description">${pkg.description}</span>
          <span class="package-choice__allocations">${rows}</span>
        </span>
      `;
      const input = choice.querySelector("input");
      input.addEventListener("change", () => {
        selectedPackage = pkg;
        endBtn.disabled = false;
      });
      choices.appendChild(choice);
    }
    leversPanel.appendChild(choices);
    wrap.appendChild(leversPanel);

    const cohortPanel = el("div", { class: "panel" });
    cohortPanel.innerHTML = `<h2>Your Force</h2>`;
    const cgrid = el("div", { class: "grid-3" });
    for (const key of COHORT_KEYS) {
      const cohort = s.cohorts.find(c => c.key === key);
      const head = cohortHeadcount(cohort);
      const avgAccrued = head > 0
        ? cohort.buckets.reduce((a, b) => a + b.count * b.accrued, 0) / head
        : 0;
      const tenureMix = bucketSummary(cohort);
      const card = el("div", { class: "cohort" });
      card.innerHTML = `
        <div class="cohort-name">${labels[key].name}</div>
        <div class="cohort-blurb">${labels[key].blurb}</div>
        <div class="cohort-stat"><span>Headcount</span><strong>${head}</strong></div>
        <div class="cohort-bar"><span style="width:${pct(head, 400)}%"></span></div>
        <div class="cohort-stat"><span>Avg accrued pension</span><strong>${avgAccrued.toFixed(1)} T</strong></div>
        <div class="cohort-bar pension"><span style="width:${pct(avgAccrued, 30)}%"></span></div>
        <div class="cohort-stat" style="font-size:11px;color:var(--muted);"><span>Soldiers by year of service</span><span>${tenureMix}</span></div>
      `;
      cgrid.appendChild(card);
    }
    cohortPanel.appendChild(cgrid);
    wrap.appendChild(cohortPanel);

    const actions = el("div", { class: "row-actions" });
    const endBtn = el("button");
    endBtn.textContent = "End Turn ▶";
    endBtn.disabled = !selectedPackage;
    actions.appendChild(endBtn);
    wrap.appendChild(actions);

    root.appendChild(wrap);

    endBtn.addEventListener("click", () => {
      dismiss();
      recordPackageChoice(s, selectedPackage.id);
      const summary = resolveTurn(s, selectedPackage.spend);
      ctx.lastTurnSummary = { ...summary, year: s.turn - 1 };
      if (s.finished) {
        ctx.goto("debrief");
      } else {
        ctx.goto("recruit");
      }
    });

  }

  // Each danger level has up to three lines. A line repeats only after the
  // others at that level have shown in this campaign.
  function intensityFlavor(s, intensity) {
    const ody = {
      low: [
        "A quiet year of patrols and chariot drill. The Trojans stay behind their walls.",
        "Raiding parties forage the countryside. Most of the fighting is over cattle.",
        "A truce to bury the dead. The camp mends its armor and its grudges.",
      ],
      med: [
        "The armies clash along the river. Patroclus is restless.",
        "Skirmishes along the Scamander. Diomedes would fight the gods themselves if they got in his way.",
        "Trojan allies arrive from Lycia. The lines push back and forth across the plain.",
      ],
      high: [
        "Open battle on the plain. Achilles has stopped sulking, mostly.",
        "Hector drives the Achaeans back to their ships. Ajax holds the line with his great shield.",
        "Fire reaches the beached ships. Every hand is needed to save them.",
      ],
      siege: [
        "An assault on the walls. The gods themselves are taking sides.",
        "Ladders against the Scaean Gate. The archers on the walls take a heavy toll.",
        "A night attack on the walls. Odysseus has a plan, but it is risky.",
      ],
    };
    const hec = {
      low: [
        "The Achaeans skulk by their ships. Trade caravans still reach the gates.",
        "The Achaean kings quarrel among themselves. The markets of Ilium stay open.",
        "A truce to bury the dead. Priam walks the walls and counts his sons.",
      ],
      med: [
        "Achaean raiding parties strike the outlying farms. Hector leads sorties in response.",
        "Achilles sacks the allied towns along the coast. Refugees crowd the gates.",
        "Skirmishes by the fig tree below the walls. Paris fights from a safe distance.",
      ],
      high: [
        "Heavy fighting in front of the Scaean Gate. Hector leads from the front.",
        "The Trojans push the Achaeans back to their ships. Sarpedon's Lycians lead the charge.",
        "Battle rages across the Scamander. The river runs red.",
      ],
      siege: [
        "The Achaeans have brought engines. Every soldier in Ilium is on the walls.",
        "Ladders against the walls at dawn. Old men and boys carry stones to the parapets.",
        "The Achaeans storm the weakest stretch of wall. Andromache watches from the tower.",
      ],
    };
    const lines = (s.mode === "odysseus" ? ody : hec)[intensity];
    const seen = s.intensityHistory.slice(0, s.turn - 1).filter(i => i === intensity).length;
    return lines[seen % lines.length];
  }

  function shortLeverName(key, mode) {
    const labels = LEVER_LABELS[mode][key];
    return labels.split(" (")[0];
  }

  function bucketSummary(cohort) {
    const parts = [];
    let plus = 0;
    for (const b of cohort.buckets) {
      if (b.count <= 0) continue;
      if (b.tenure < 5) parts.push(`Year ${b.tenure}: ${b.count}`);
      else plus += b.count;
    }
    if (plus > 0) parts.push(`Year 5+ (vested): ${plus}`);
    return parts.join(" · ") || "—";
  }

  function pct(v, max) {
    return Math.max(0, Math.min(100, (v / max) * 100)).toFixed(0);
  }

  function el(tag, attrs = {}) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  Object.assign(PP, { renderTurn });
})(window.PP = window.PP || {});
