(() => {
  "use strict";

  const STORAGE_PLANNER = "cypher2027_planner_v1";
  const STORAGE_MOVES = "cypher2027_moves_v1";

  /* ------------------------------------------------------------------------
     Toast Feedback (Polite Screen-Reader Live Region)
     ------------------------------------------------------------------------ */
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 3200);
  }

  /* ------------------------------------------------------------------------
     Clipboard Helper with Fallback
     ------------------------------------------------------------------------ */
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return true;
      }
    } catch (_) {
      // Fall through to legacy textarea copy fallback
    }

    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) {
        showToast(successMsg);
        return true;
      }
    } catch (_) {
      // Ignore
    }

    showToast("Copy unavailable — please select and copy manually.");
    return false;
  }

  /* ------------------------------------------------------------------------
     1. Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  const navToggle = document.getElementById("nav-toggle");
  const primaryNav = document.getElementById("primary-nav");

  function closeNav() {
    if (!navToggle || !primaryNav) return;
    primaryNav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
  }

  if (navToggle && primaryNav) {
    navToggle.addEventListener("click", () => {
      const open = primaryNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });

    primaryNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeNav);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && primaryNav.classList.contains("is-open")) {
        closeNav();
        navToggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Crew Planner + Theme Card Sync + Print Mirror
     ------------------------------------------------------------------------ */
  const teamInput = document.getElementById("planner-team");
  const themeSelect = document.getElementById("planner-theme");
  const notesInput = document.getElementById("planner-notes");
  const topRockInputs = Array.from(document.querySelectorAll('input[name="toprock"]'));
  const saveStatus = document.getElementById("planner-save-status");
  const themeCards = Array.from(document.querySelectorAll("[data-theme-card]"));
  const themeSelectButtons = Array.from(document.querySelectorAll("[data-select-theme]"));

  const printTeam = document.getElementById("print-team");
  const printTheme = document.getElementById("print-theme");
  const printTopRock = document.getElementById("print-toprock");
  const printNotes = document.getElementById("print-notes");

  function syncThemeCards(selectedTheme) {
    themeCards.forEach((card) => {
      const cardTheme = card.getAttribute("data-theme-card");
      const isSelected = Boolean(selectedTheme && cardTheme === selectedTheme);
      card.classList.toggle("is-selected", isSelected);
      const btn = card.querySelector("[data-select-theme]");
      if (btn) {
        btn.setAttribute("aria-pressed", String(isSelected));
        btn.textContent = isSelected ? "✓ Selected for My Crew" : "Select for My Crew";
      }
    });
  }

  function getPlannerData() {
    return {
      team: teamInput ? teamInput.value.trim() : "",
      theme: themeSelect ? themeSelect.value : "",
      toprock: topRockInputs.filter((el) => el.checked).map((el) => el.value),
      notes: notesInput ? notesInput.value.trim() : "",
    };
  }

  function updatePrintSheet() {
    const data = getPlannerData();
    if (printTeam) printTeam.textContent = data.team || "(Not entered yet)";
    if (printTheme) printTheme.textContent = data.theme || "(Not chosen yet)";
    if (printTopRock) printTopRock.textContent = data.toprock.length ? data.toprock.join(", ") : "(Select Basic Top Rock / Cross Step, Salsa Step, or Salsa Rock)";
    if (printNotes) printNotes.textContent = data.notes || "(No notes added yet)";
  }

  function savePlanner() {
    const data = getPlannerData();
    try {
      localStorage.setItem(STORAGE_PLANNER, JSON.stringify(data));
      if (saveStatus) saveStatus.textContent = "Saved on this device";
    } catch (_) {
      // Ignore storage quota errors
    }
    syncThemeCards(data.theme);
    updatePrintSheet();
  }

  function loadPlanner() {
    try {
      const raw = localStorage.getItem(STORAGE_PLANNER);
      if (raw) {
        const data = JSON.parse(raw);
        if (teamInput && typeof data.team === "string") teamInput.value = data.team;
        if (themeSelect && typeof data.theme === "string") {
          const migrated =
            data.theme === "Northern Touch (Canadian Content Only)"
              ? "Northern Touch (Canadian Vibes & Culture)"
              : data.theme;
          themeSelect.value = migrated;
        }
        if (notesInput && typeof data.notes === "string") notesInput.value = data.notes;
        if (Array.isArray(data.toprock)) {
          topRockInputs.forEach((el) => {
            el.checked = data.toprock.includes(el.value);
          });
        }
      }
    } catch (_) {
      // Ignore malformed storage
    }
    syncThemeCards(themeSelect ? themeSelect.value : "");
    updatePrintSheet();
  }

  [teamInput, themeSelect, notesInput].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", savePlanner);
    el.addEventListener("change", savePlanner);
  });

  topRockInputs.forEach((el) => {
    el.addEventListener("change", savePlanner);
  });

  themeSelectButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = btn.getAttribute("data-select-theme");
      if (themeSelect && chosen) {
        themeSelect.value = chosen;
        savePlanner();
        showToast(`Theme selected: ${chosen.split(" (")[0]} — added to Crew Planner.`);
      }
    });
  });

  const copyPlannerBtn = document.getElementById("copy-planner-btn");
  if (copyPlannerBtn) {
    copyPlannerBtn.addEventListener("click", () => {
      const data = getPlannerData();
      const lines = [
        "=== 2027 CYPHER PROGRAM — CREW PLAN ===",
        `School / Team: ${data.team || "(Not entered)"}`,
        `2027 Direction / Theme: ${data.theme || "(Not selected)"}`,
        `Required Top Rock Routine (Min. 2x8): ${data.toprock.length ? data.toprock.join(", ") : "(Not selected)"}`,
        "",
        "Music, Timing, Costumes & Media Team Notes:",
        data.notes || "(No notes added yet)",
        "",
        "Slides Upload: Share Google Slides with H4VOLUNTEER@GMAIL.COM",
        "Hub: https://cypher.howhiphophelps.org/",
      ];
      copyText(lines.join("\n"), "Crew plan copied for your media team!");
    });
  }

  const clearPlannerBtn = document.getElementById("clear-planner-btn");
  if (clearPlannerBtn) {
    clearPlannerBtn.addEventListener("click", () => {
      if (teamInput) teamInput.value = "";
      if (themeSelect) themeSelect.value = "";
      if (notesInput) notesInput.value = "";
      topRockInputs.forEach((el) => {
        el.checked = false;
      });
      try {
        localStorage.removeItem(STORAGE_PLANNER);
      } catch (_) {}
      syncThemeCards("");
      updatePrintSheet();
      if (saveStatus) saveStatus.textContent = "Draft cleared";
      showToast("Crew Planner draft cleared.");
    });
  }

  document.querySelectorAll('[data-action="print"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      updatePrintSheet();
      closeNav();
      window.print();
    });
  });

  window.addEventListener("beforeprint", updatePrintSheet);

  /* ------------------------------------------------------------------------
     3. One-Click Copy H4VOLUNTEER@GMAIL.COM
     ------------------------------------------------------------------------ */
  const copyVolunteerBtn = document.getElementById("copy-volunteer-email");
  if (copyVolunteerBtn) {
    copyVolunteerBtn.addEventListener("click", () => {
      const email = copyVolunteerBtn.getAttribute("data-copy-text") || "H4VOLUNTEER@GMAIL.COM";
      copyText(email, `Copied ${email} to clipboard!`);
    });
  }

  /* ------------------------------------------------------------------------
     4. Interactive 10-Move Practice Checklist
     ------------------------------------------------------------------------ */
  const moveCheckboxes = Array.from(document.querySelectorAll("#moves-checklist input[type='checkbox']"));
  const validMoveNames = new Set(moveCheckboxes.map((cb) => cb.getAttribute("data-move")));
  const progressText = document.getElementById("moves-progress-text");
  const progressBar = document.getElementById("moves-progress-bar");
  const movesResetBtn = document.getElementById("moves-reset");

  function updateMovesProgress() {
    const total = moveCheckboxes.length;
    const checked = moveCheckboxes.filter((cb) => cb.checked).length;
    if (progressText) progressText.textContent = `${checked} / ${total} checked`;
    if (progressBar) progressBar.style.inlineSize = total ? `${Math.round((checked / total) * 100)}%` : "0%";
  }

  function saveMoves() {
    const checkedMoves = moveCheckboxes
      .filter((cb) => cb.checked)
      .map((cb) => cb.getAttribute("data-move"))
      .filter((name) => validMoveNames.has(name));
    try {
      localStorage.setItem(STORAGE_MOVES, JSON.stringify(checkedMoves));
    } catch (_) {}
    updateMovesProgress();
  }

  function loadMoves() {
    try {
      const raw = localStorage.getItem(STORAGE_MOVES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          // Filter out any legacy/stale move names from previous lists
          const filtered = parsed.filter((name) => typeof name === "string" && validMoveNames.has(name));
          moveCheckboxes.forEach((cb) => {
            cb.checked = filtered.includes(cb.getAttribute("data-move"));
          });
          if (filtered.length !== parsed.length) {
            localStorage.setItem(STORAGE_MOVES, JSON.stringify(filtered));
          }
        }
      }
    } catch (_) {}
    updateMovesProgress();
  }

  moveCheckboxes.forEach((cb) => cb.addEventListener("change", saveMoves));

  if (movesResetBtn) {
    movesResetBtn.addEventListener("click", () => {
      moveCheckboxes.forEach((cb) => {
        cb.checked = false;
      });
      try {
        localStorage.removeItem(STORAGE_MOVES);
      } catch (_) {}
      updateMovesProgress();
      showToast("Moves practice checklist reset.");
    });
  }

  /* ------------------------------------------------------------------------
     5. 2x8 Top Rock Visual Beat Trainer (Optional Web Audio Click, Muted Default)
     ------------------------------------------------------------------------ */
  const trainerToggle = document.getElementById("trainer-toggle");
  const trainerStatus = document.getElementById("trainer-status");
  const trainerSoundBtn = document.getElementById("trainer-sound");
  const bpmButtons = Array.from(document.querySelectorAll(".bpm-btn"));
  const beatCells = Array.from(document.querySelectorAll(".beat-cell"));

  let bpm = 100;
  let isRunning = false;
  let soundOn = false;
  let currentStep = -1;
  let intervalId = null;
  let audioCtx = null;

  function playClick(isDownbeat) {
    if (!soundOn) return;
    try {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(isDownbeat ? 980 : 620, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.065);
    } catch (_) {
      // Ignore audio errors on restricted devices
    }
  }

  function highlightStep(stepIndex) {
    beatCells.forEach((cell, idx) => {
      const active = idx === stepIndex;
      const downbeat = idx === 0 || idx === 8;
      cell.classList.toggle("is-active", active);
      cell.classList.toggle("is-downbeat", downbeat);
    });
    if (trainerStatus) {
      if (stepIndex < 0) {
        trainerStatus.textContent = "Ready";
      } else {
        const setNum = stepIndex < 8 ? 1 : 2;
        const beatNum = (stepIndex % 8) + 1;
        trainerStatus.textContent = `Set ${setNum} · Beat ${beatNum}`;
      }
    }
  }

  function tick() {
    currentStep = (currentStep + 1) % 16;
    highlightStep(currentStep);
    playClick(currentStep === 0 || currentStep === 8);
  }

  function startTrainer() {
    isRunning = true;
    currentStep = -1;
    if (trainerToggle) trainerToggle.textContent = "Stop 2×8 Count";
    tick();
    window.clearInterval(intervalId);
    intervalId = window.setInterval(tick, Math.round(60000 / bpm));
  }

  function stopTrainer() {
    isRunning = false;
    window.clearInterval(intervalId);
    intervalId = null;
    currentStep = -1;
    highlightStep(-1);
    if (trainerToggle) trainerToggle.textContent = "Start 2×8 Count";
  }

  if (trainerToggle) {
    trainerToggle.addEventListener("click", () => {
      if (isRunning) {
        stopTrainer();
      } else {
        startTrainer();
      }
    });
  }

  bpmButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextBpm = Number(btn.getAttribute("data-bpm"));
      if (!nextBpm) return;
      bpm = nextBpm;
      bpmButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (isRunning) {
        window.clearInterval(intervalId);
        intervalId = window.setInterval(tick, Math.round(60000 / bpm));
      }
    });
  });

  if (trainerSoundBtn) {
    trainerSoundBtn.addEventListener("click", () => {
      soundOn = !soundOn;
      trainerSoundBtn.setAttribute("aria-pressed", String(soundOn));
      const label = trainerSoundBtn.querySelector("span");
      if (label) label.textContent = soundOn ? "Click: On" : "Click: Off";
      if (soundOn) playClick(true);
    });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  loadPlanner();
  loadMoves();
})();
