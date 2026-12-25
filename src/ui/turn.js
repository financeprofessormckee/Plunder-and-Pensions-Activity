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
      <p class="event-line">${intensityFlavor(intensity, s.mode)}</p>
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
    trigger.addEventListener("blur", dismiss);
    function escapeHelp(e) {
      if (e.key === "Escape") dismiss();
    }
    wrap.appendChild(head);

    const leversPanel = el("div", { class: "panel" });
    leversPanel.innerHTML = `
      <h2>Benefit Menu — Year ${s.turn}</h2>
      <p class="event-line">Choose one complete ${ANNUAL_BUDGET.toLocaleString("en-US")}-Talent benefit package. You can change plans as the campaign changes.</p>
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
        selectionStatus.textContent = `${pkg.name} selected: all ${ANNUAL_BUDGET} Talents are committed.`;
        endBtn.disabled = false;
      });
      choices.appendChild(choice);
    }
    leversPanel.appendChild(choices);
    const selectionStatus = el("p", { class: "package-selection", "aria-live": "polite" },
      `${selectedPackage.name} selected: all ${ANNUAL_BUDGET} Talents are committed.`);
    leversPanel.appendChild(selectionStatus);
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
    // Budget over/under is a status message — announce changes politely (WCAG 4.1.3).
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

  function intensityFlavor(intensity, mode) {
    const ody = {
      low:   "A quiet year of patrols and chariot drill. The Trojans stay behind their walls.",
      med:   "The armies clash along the river. Patroclus is restless.",
      high:  "Open battle on the plain. Achilles has stopped sulking, mostly.",
      siege: "An assault on the walls. The gods themselves are taking sides.",
    };
    const hec = {
      low:   "The Achaeans skulk by their ships. Trade caravans still reach the gates.",
      med:   "Achaean raiding parties strike the outlying farms. Sorties are called.",
      high:  "Heavy fighting in front of the Scaean Gate. Hector leads from the front.",
      siege: "The Achaeans have brought engines. Every priest in Ilium is busy.",
    };
    return (mode === "odysseus" ? ody : hec)[intensity];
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
    if (plus > 0) parts.push(`Year 5+: ${plus}`);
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
