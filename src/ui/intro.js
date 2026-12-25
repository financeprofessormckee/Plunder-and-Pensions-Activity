// Intro / tutorial screen. The student picks a side and reads a brief primer
// on the three economic concepts the game will illustrate. Wording deliberately
// avoids prescribing a winning strategy — students need room to discover.

(function (PP) {
  const { COHORT_LABELS, TREASURY_LABEL } = PP;

  function renderIntro(root, ctx) {
    const wrap = el("div");

    const lede = el("div", { class: "panel" });
    lede.innerHTML = `
      <h2>Welcome, Compensation Officer</h2>
      <p class="lede">
        The Trojan War will last ten years. For nine of them, you decide how the
        treasury pays the soldiers under your command. The choices you make will
        shape <em>who shows up to fight</em>, <em>who stays</em>, and <em>who
        goes home rich</em> — or doesn't go home at all.
      </p>
      <p>
        Each year you'll choose a <strong>1,000-Talent package</strong> covering
        four benefits. Read the forecast before choosing. The soldiers who stay
        and survive earn loot, and experienced veterans earn the most per person.
        In Year 10, the council will deliver two separate verdicts.
      </p>
      <h3>Two ways to succeed</h3>
      <p><strong>Military mission.</strong> Reach the loot target shown in Year 1
        and finish with at least ${PP.MIN_FORCE} soldiers. To reach it, you need to beat a
        force that chose Balanced Compact every year in the same campaign. After each year,
        you'll see how far ahead or behind that force you are.</p>
      <p><strong>HR review.</strong> Compare your desertion and casualty rates with
        a force that chose Balanced Compact every year in the same campaign.
        Lose fewer soldiers, to desertion and battle combined, for a Strong review.
        Losing the same share earns At benchmark. Losing more but beating one of the two rates earns Mixed,
        and beating neither earns Needs improvement. You can lose the war and still earn a Strong review.</p>
      <h3>What you're learning</h3>
      <ul>
        <li><strong>Self-selection.</strong> Different soldiers want different
          things, and everyone can see who wants what. The benefit menu you
          offer determines <em>who enlists in the first place</em> — generous
          medical care attracts the cautious; generous bonuses attract the
          young and reckless. Survivor stipends attract and help retain soldiers
          with families.</li>
        <li><strong>Vesting cliffs.</strong> Land grants act as pensions. A promise that requires five
          years of service before it pays out is a powerful retention tool —
          until the moment it vests, at which point retention can collapse. That
          pull is strongest for the soldiers who value the promise most; younger
          recruits chasing quick pay barely notice it.</li>
        <li><strong>Compensating differentials.</strong> Soldiers facing a major
          engagement demand more immediate pay than soldiers on garrison duty.
          Spot bonuses offset that quit pressure; medical care separately reduces
          battlefield casualties.</li>
      </ul>
    `;
    wrap.appendChild(lede);

    const choose = el("div", { class: "panel" });
    choose.innerHTML = `<h2>Choose your side</h2>`;
    const grid = el("div", { class: "grid-2" });

    const odyCard = sideCard("odysseus",
      "Odysseus / The Achaeans",
      "You are a compensation officer in Agamemnon's invading host. Your warriors are far from home, hungry for plunder, and short on patience.");
    const hecCard = sideCard("hector",
      "Hector / Troy",
      "You manage benefits for the defenders of Ilium. Your soldiers fight beneath the eyes of their families, but the city's coffers are not bottomless.");

    grid.appendChild(odyCard);
    grid.appendChild(hecCard);

    const seedRow = el("div", { class: "row-actions" });
    const seedInput = el("input", { type: "text", value: ctx.replaySeed || "ILIUM-1", style: "padding:6px;font-family:inherit;" });
    const seedLabel = el("label");
    seedLabel.append("Game seed: ", seedInput);
    seedRow.appendChild(seedLabel);
    choose.appendChild(el("p", { class: "event-line" },
      "The seed sets the campaign conditions for both sides. Keep it unchanged to compare strategies."));
    choose.appendChild(seedRow);
    choose.appendChild(grid);

    wrap.appendChild(choose);
    root.appendChild(wrap);

    for (const card of [odyCard, hecCard]) {
      card.querySelector("button").addEventListener("click", () => {
        ctx.startGame({ mode: card.dataset.mode, seed: seedInput.value || "ILIUM-1" });
      });
    }
  }

  function sideCard(mode, title, desc) {
    const card = el("div", { class: "lever" });
    card.dataset.mode = mode;
    const labels = COHORT_LABELS[mode];
    card.innerHTML = `
      <div class="cohort-name">${title}</div>
      <p>${desc}</p>
      <p class="lede" style="font-size:13px;">
        <strong>${labels.youth.name}</strong> — ${labels.youth.blurb}<br/>
        <strong>${labels.veterans.name}</strong> — ${labels.veterans.blurb}<br/>
        <strong>${labels.conscripts.name}</strong> — ${labels.conscripts.blurb}
      </p>
      <button>Take command (${TREASURY_LABEL[mode]})</button>
    `;
    return card;
  }

  function el(tag, attrs = {}, text) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    return e;
  }

  Object.assign(PP, { renderIntro });
})(window.PP = window.PP || {});
