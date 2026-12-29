// Recruit screen — shown between turns. Reports last year's resolution
// (intensity, casualties, desertions, loot) and visualizes the labor-pool
// shift driven by the player's benefit menu (self-selection).

(function (PP) {
  const {
    COHORT_KEYS,
    prerollIntensity,
    COHORT_LABELS, INTENSITY_LABELS,
  } = PP;

  function renderRecruit(root, ctx) {
    const s = ctx.state;
    const summary = ctx.lastTurnSummary;
    const labels = COHORT_LABELS[s.mode];

    const wrap = el("div");

    const header = el("div", { class: "panel" });
    const recruitCount = sum(summary.recruits);
    header.innerHTML = `
      <h2>Year ${summary.year} complete</h2>
      <p>${PP.benefitPackageById(s.packageHistory.at(-1)).name} · ${INTENSITY_LABELS[summary.intensity]}</p>
      <div class="metric-grid">
        ${[["Loot gained", "+" + Math.round(summary.lootGained)], ["Casualties", sum(summary.casualties)],
          ["Desertions", sum(summary.desertions)], ["New recruits", "+" + recruitCount]]
          .map(([label, value]) => `<div class="metric"><div class="v">${value}</div><div class="l">${label}</div></div>`).join("")}
      </div>
      <p>${lootObservation(s, summary)}</p>
      <p>${poolObservation(s.poolHistory, labels)}</p>
    `;
    wrap.appendChild(header);
    const detailsHeading = el("h2", { class: "visually-hidden" });
    detailsHeading.textContent = "Detailed breakdown";
    wrap.appendChild(detailsHeading);
    const details = el("details", { class: "panel" });
    details.innerHTML = `
      <summary>View detailed breakdown</summary>
      <p>Loot so far · ${Math.round(s.loot)} of ${s.goals.loot} Talents</p>
      <p class="event-line">Combat risk made soldiers ${Math.round(100 * summary.quitPressure)} percentage points more likely to desert.
        Bonuses, family stipends and unvested pensions offset it differently for each group of soldiers.
        Medical care reduced the risk of casualties.</p>
    `;

    const breakdown = el("div", { class: "panel" });
    breakdown.innerHTML = `<h2>What happened to your army</h2>`;
    const cgrid = el("div", { class: "grid-3" });
    for (const key of COHORT_KEYS) {
      const card = el("div", { class: "cohort" });
      card.innerHTML = `
        <div class="cohort-name">${labels[key].name}</div>
        <div class="cohort-stat"><span>Casualties</span><strong style="color:var(--bad);">${summary.casualties[key]}</strong></div>
        <div class="cohort-stat"><span>Desertions</span><strong style="color:var(--accent);">${summary.desertions[key]}</strong></div>
        <div class="cohort-stat"><span>New recruits</span><strong style="color:var(--good);">+${summary.recruits[key]}</strong></div>
      `;
      cgrid.appendChild(card);
    }
    breakdown.appendChild(cgrid);
    details.appendChild(breakdown);

    const pool = el("div", { class: "panel" });
    pool.innerHTML = `
      <h2>Who's lining up to enlist</h2>
      <p class="lede" style="font-size:13px;">
        Word of your benefit menu has spread. The composition of next year's
        recruit pool depends on what the menu offered <em>this</em> year.
      </p>
    `;
    const bars = el("div", { class: "pool-bars" });
    for (const key of COHORT_KEYS) {
      const share = summary.poolShares[key];
      const bar = el("div", { class: `pool-bar ${key}` });
      bar.style.flex = String(Math.max(0.05, share));
      bar.textContent = `${labels[key].name}: ${(share * 100).toFixed(0)}%`;
      bars.appendChild(bar);
    }
    pool.appendChild(bars);
    pool.appendChild(historyBars(s, labels));
    details.appendChild(pool);

    const actions = el("div", { class: "row-actions" });
    const next = el("button");
    next.textContent = `Begin Year ${s.turn} ▶`;
    actions.appendChild(el("span"));
    actions.appendChild(next);
    header.appendChild(actions);
    wrap.appendChild(details);

    root.appendChild(wrap);

    next.addEventListener("click", () => {
      if (!s.finished) {
        prerollIntensity(s);
      }
      ctx.goto(s.finished ? "debrief" : "turn");
    });
  }

  // Tie loot to its cause (soldiers who fought × danger) and to the target
  // (a lead over the Balanced Compact force in the same campaign).
  function lootObservation(s, summary) {
    // Desertions come before the battle, so everyone who fought either survived or fell.
    const fought = summary.totalForce - sum(summary.recruits) + sum(summary.casualties);
    const rank = ["low", "med", "high", "siege"].indexOf(summary.intensity) + 1;
    const pace = s.goals.balancedPace[summary.year - 1];
    const gap = Math.round(s.loot) - pace;
    const needed = s.goals.loot - s.goals.balancedPace.at(-1);
    const standing = gap === 0 ? "even with" : `${Math.abs(gap)} loot ${gap > 0 ? "ahead of" : "behind"}`;
    return `This year ${fought} soldiers fought at Danger ${rank}. More danger means more loot per soldier. ` +
      `You are ${standing} the all-Balanced force, and to win you need to finish at least ${needed} loot ahead of it.`;
  }

  function poolObservation(history, labels) {
    const previous = history.at(-2);
    const pct = (pool, key) => Math.round(100 * pool[key]);
    const shares = COHORT_KEYS.map(key => {
      const now = pct(history.at(-1), key);
      const then = previous ? pct(previous, key) : 0;
      return { name: labels[key].name, now, then, shift: Math.abs(now - then) };
    }).sort((a, b) => b.shift - a.shift);
    const { name, now, then, shift } = shares[0];
    if (!previous) {
      const leaders = shares.filter(group => group.now === now);
      return leaders.length > 1
        ? `${leaders.map(g => g.name).join(" and ")} tied for the largest share of your recruit pool at ${now}% each.`
        : `${name} were the largest share of your recruit pool at ${now}%.`;
    }
    if (!shift) return "Your recruit pool kept the same mix as last year.";
    return `${name} were ${now}% of your recruit pool, ${now > then ? "up" : "down"} from ${then}% last year.`;
  }

  function historyBars(s, labels) {
    const wrap = el("div", { style: "margin-top:12px;" });
    wrap.innerHTML = `<h3 style="margin-top:8px;">Army composition over time</h3>`;
    for (let i = 0; i < s.poolHistory.length; i++) {
      const row = el("div", { class: "pool-bars", style: "margin:4px 0;" });
      const tag = el("div", { style: "width:60px;font-size:11px;color:var(--muted);" });
      tag.textContent = `Year ${i + 1}`;
      row.appendChild(tag);
      for (const key of COHORT_KEYS) {
        const share = s.poolHistory[i][key];
        const bar = el("div", { class: `pool-bar ${key}` });
        bar.style.flex = String(Math.max(0.05, share));
        bar.style.fontSize = "10px";
        bar.textContent = `${labels[key].name}: ${(share * 100).toFixed(0)}%`;
        row.appendChild(bar);
      }
      wrap.appendChild(row);
    }
    return wrap;
  }

  function sum(o) { return Object.values(o).reduce((a, b) => a + b, 0); }

  function el(tag, attrs = {}) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  Object.assign(PP, { renderRecruit });
})(window.PP = window.PP || {});
