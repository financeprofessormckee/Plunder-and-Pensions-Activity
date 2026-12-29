// Bootstrap + screen routing.
//
// Screens swap by replacing the contents of <main id="screen">. Each screen
// module attaches a renderXxx(container, ctx) function to window.PP that builds
// DOM and wires handlers. Transitions go through goto().

(function (PP) {
  const {
    freshState, totalHeadcount,
    prerollIntensity,
    TREASURY_LABEL,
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
        window.goatcounter.count({ path, title, event: true });
      }
    } catch (e) {
      /* analytics must never break the activity */
    }
  }

  const ctx = {
    state: null,
    goto,
    startGame(opts) {
      ctx.state = freshState(opts);
      prerollIntensity(ctx.state);
      ctx.lastTurnSummary = null;
      trackEvent("start-" + opts.mode, "Took command — " + opts.mode);
      goto("turn");
    },
  };

  function goto(name) {
    screen.innerHTML = "";
    updateStatus();
    if (name === "debrief" && ctx.state) {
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
