// Bootstrap + screen routing.
//
// Screens swap by replacing the contents of <main id="screen">. Each screen
// module attaches a renderXxx(container, ctx) function to window.PP that builds
// DOM and wires handlers. Transitions go through goto().

(function (PP) {
  const {
    freshState, totalHeadcount,
    prerollIntensity, resolveTurn, recordPackageChoice, benefitPackageById,
    TURNS, TREASURY_LABEL,
    renderIntro, renderTurn, renderRecruit, renderDebrief,
  } = PP;

  const screen = document.getElementById("screen");
  const status = document.getElementById("topbar-status");

  // Fire an anonymous, aggregate GoatCounter event. Never throws — analytics
  // must not break the activity, and it silently no-ops if the script is
  // blocked/absent.
  function trackEvent(path, title) {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === "function") {
        // Every activity shares one GoatCounter site, so name this one.
        window.goatcounter.count({ path: "plunder/" + path, title, event: true });
      }
    } catch (e) {
      /* analytics must never break the activity */
    }
  }

  // Keep the campaign in this tab's sessionStorage so a refresh doesn't lose it.
  // A seed always produces the same war, so the side, the seed and the packages
  // chosen are enough to rebuild it. Closing the tab clears it.
  const SAVE_KEY = "plunder-campaign-v1";

  function saveCampaign(name) {
    const { mode, seed, packageHistory } = ctx.state;
    try {
      sessionStorage.setItem(SAVE_KEY, JSON.stringify({ mode, seed, packages: packageHistory, screen: name }));
    } catch (e) {
      /* storage blocked: the game still works, but a refresh starts over */
    }
  }

  function clearCampaign() {
    ctx.saved = null;
    try { sessionStorage.removeItem(SAVE_KEY); } catch (e) { /* storage blocked */ }
  }

  // The saved campaign, or null when there is no finished year to return to.
  function loadCampaign() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY));
      const { mode, seed, packages } = saved;
      const usable = Object.hasOwn(TREASURY_LABEL, mode) && typeof seed === "string" &&
        packages.length > 0 && packages.length <= TURNS && packages.every(benefitPackageById);
      return usable ? saved : null;
    } catch (e) {
      return null;
    }
  }

  const ctx = {
    state: null,
    saved: loadCampaign(),
    goto,
    clearCampaign,
    resumeGame() {
      const { mode, seed, packages, screen: name } = ctx.saved;
      const s = ctx.state = freshState({ mode, seed });
      for (const id of packages) {
        prerollIntensity(s);
        recordPackageChoice(s, id);
        ctx.lastTurnSummary = { ...resolveTurn(s, benefitPackageById(id).spend), year: s.turn - 1 };
      }
      trackEvent("resume", "Resumed a campaign after a refresh");
      if (s.finished) return goto("debrief", { resumed: true });
      if (name === "recruit") return goto("recruit");
      prerollIntensity(s);
      goto("turn");
    },
    startGame(opts) {
      ctx.state = freshState(opts);
      prerollIntensity(ctx.state);
      ctx.lastTurnSummary = null;
      trackEvent("start-" + opts.mode, "Took command — " + opts.mode);
      goto("turn");
    },
  };

  function goto(name, { resumed = false } = {}) {
    screen.innerHTML = "";
    updateStatus();
    if (name !== "intro") saveCampaign(name);
    if (name === "debrief" && ctx.state && !resumed) {
      trackEvent(ctx.state.victory ? "complete-win" : "complete-loss",
        "Reached Year 10 recap");
    }
    switch (name) {
      case "intro":    renderIntro(screen, ctx); break;
      case "turn":     renderTurn(screen, ctx); break;
      case "recruit":  renderRecruit(screen, ctx); break;
      case "debrief":  renderDebrief(screen, ctx); break;
      default: throw new Error("unknown screen " + name);
    }
    // Move focus to the freshly rendered screen so keyboard and screen-reader
    // users follow the transition instead of being stranded (WCAG 2.4.3).
    screen.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function updateStatus() {
    const s = ctx.state;
    if (!s) { status.textContent = ""; return; }
    const treasury = TREASURY_LABEL[s.mode];
    status.textContent = s.finished
      ? `${treasury} — Year 10 (recap)`
      : `${treasury} — Year ${s.turn} of 9 — Army: ${totalHeadcount(s)}`;
  }

  // Expose for debugging / instructor tooling.
  window.__iliad = ctx;
  PP.trackEvent = trackEvent;

  goto("intro");
})(window.PP = window.PP || {});
