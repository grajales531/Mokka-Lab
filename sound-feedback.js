(function initializeMokkaSoundFeedback(global) {
  "use strict";

  const STORAGE_KEY = "mokka_sound_enabled";
  const AudioContextClass = global.AudioContext || global.webkitAudioContext;
  let context = null;
  let output = null;
  let enabled = readPreference();
  let toggleButton = null;
  let lastPlayedAt = Number.NEGATIVE_INFINITY;

  const patterns = Object.freeze({
    add: [
      { frequency: 659.25, delay: 0, duration: 0.11, gain: 0.055, type: "sine" },
      { frequency: 783.99, delay: 0.055, duration: 0.14, gain: 0.045, type: "sine" },
    ],
    like: [
      { frequency: 783.99, delay: 0, duration: 0.09, gain: 0.04, type: "triangle" },
      { frequency: 1046.5, delay: 0.045, duration: 0.12, gain: 0.035, type: "sine" },
    ],
    favorite: [
      { frequency: 698.46, delay: 0, duration: 0.1, gain: 0.04, type: "triangle" },
      { frequency: 880, delay: 0.06, duration: 0.13, gain: 0.035, type: "sine" },
    ],
    purchase: [
      { frequency: 523.25, delay: 0, duration: 0.16, gain: 0.05, type: "sine" },
      { frequency: 659.25, delay: 0.075, duration: 0.18, gain: 0.05, type: "sine" },
      { frequency: 783.99, delay: 0.15, duration: 0.2, gain: 0.045, type: "sine" },
      { frequency: 1046.5, delay: 0.25, duration: 0.28, gain: 0.035, type: "triangle" },
    ],
    error: [
      { frequency: 246.94, delay: 0, duration: 0.13, gain: 0.035, type: "sine" },
      { frequency: 196, delay: 0.08, duration: 0.18, gain: 0.03, type: "sine" },
    ],
    toggle: [
      { frequency: 880, delay: 0, duration: 0.1, gain: 0.035, type: "sine" },
    ],
  });

  function readPreference() {
    try {
      return global.localStorage.getItem(STORAGE_KEY) !== "false";
    } catch {
      return true;
    }
  }

  function savePreference() {
    try {
      global.localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // La preferencia es opcional; el sonido sigue funcionando sin almacenamiento.
    }
  }

  function syncToggle() {
    if (!toggleButton) return;
    const action = enabled ? "Desactivar" : "Activar";
    toggleButton.setAttribute("aria-pressed", String(enabled));
    toggleButton.setAttribute("aria-label", `${action} sonidos de interacción`);
    toggleButton.title = `${action} sonidos`;
    toggleButton.classList.toggle("is-muted", !enabled);
  }

  function getContext() {
    if (!AudioContextClass) return null;
    if (!context) {
      context = new AudioContextClass();
      output = context.createGain();
      output.gain.value = 0.7;
      output.connect(context.destination);
    }
    return context;
  }

  function scheduleTone(audioContext, note) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const start = audioContext.currentTime + note.delay;
    const attackEnd = start + 0.012;
    const end = start + note.duration;

    oscillator.type = note.type;
    oscillator.frequency.setValueAtTime(note.frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(note.gain, attackEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain);
    gain.connect(output);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }

  function pulseToggle() {
    if (!toggleButton) return;
    toggleButton.classList.remove("is-playing");
    global.requestAnimationFrame?.(() => {
      toggleButton.classList.add("is-playing");
      global.setTimeout(() => toggleButton?.classList.remove("is-playing"), 420);
    });
  }

  async function play(kind) {
    if (!enabled || global.document?.hidden || !patterns[kind]) return false;
    const now = global.performance?.now?.() ?? Date.now();
    if (kind !== "purchase" && now - lastPlayedAt < 70) return false;
    lastPlayedAt = now;

    const audioContext = getContext();
    if (!audioContext) return false;
    try {
      if (audioContext.state === "suspended") await audioContext.resume();
      patterns[kind].forEach((note) => scheduleTone(audioContext, note));
      pulseToggle();
      return true;
    } catch {
      return false;
    }
  }

  function setEnabled(nextEnabled, { preview = false } = {}) {
    enabled = Boolean(nextEnabled);
    savePreference();
    syncToggle();
    if (enabled && preview) play("toggle");
    return enabled;
  }

  function init(buttonId = "soundToggleBtn") {
    toggleButton = global.document?.getElementById(buttonId) || null;
    syncToggle();
    if (!toggleButton || toggleButton.dataset.soundReady === "true") return;
    toggleButton.dataset.soundReady = "true";
    toggleButton.addEventListener("click", () => setEnabled(!enabled, { preview: true }));
  }

  global.MokkaSounds = Object.freeze({
    init,
    play,
    setEnabled,
    isEnabled: () => enabled,
  });
})(window);
