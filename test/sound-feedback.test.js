import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(path.resolve(import.meta.dirname, "..", "sound-feedback.js"), "utf8");

function createBrowser({ storedPreference = null, withAudio = true } = {}) {
  const store = new Map(storedPreference == null ? [] : [["mokka_sound_enabled", storedPreference]]);
  const attributes = new Map();
  const classes = new Set();
  const listeners = new Map();
  const oscillators = [];
  let clock = 100;

  const button = {
    dataset: {},
    title: "",
    setAttribute: (name, value) => attributes.set(name, value),
    addEventListener: (name, handler) => listeners.set(name, handler),
    classList: {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      toggle: (name, force) => force ? classes.add(name) : classes.delete(name),
    },
  };

  class FakeAudioParam {
    setValueAtTime() {}
    exponentialRampToValueAtTime() {}
  }
  class FakeGain {
    gain = new FakeAudioParam();
    connect() {}
  }
  class FakeOscillator {
    frequency = new FakeAudioParam();
    connect() {}
    start() {}
    stop() {}
  }
  class FakeAudioContext {
    state = "running";
    currentTime = 1;
    destination = {};
    createGain() { return new FakeGain(); }
    createOscillator() {
      const oscillator = new FakeOscillator();
      oscillators.push(oscillator);
      return oscillator;
    }
    async resume() { this.state = "running"; }
  }

  const window = {
    AudioContext: withAudio ? FakeAudioContext : undefined,
    document: { hidden: false, getElementById: (id) => id === "soundToggleBtn" ? button : null },
    localStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    },
    performance: { now: () => { clock += 100; return clock; } },
    requestAnimationFrame: (callback) => callback(),
    setTimeout: (callback) => callback(),
  };
  window.window = window;
  vm.runInNewContext(source, { window });
  return { window, button, attributes, classes, listeners, oscillators, store };
}

test("reproduce patrones discretos y respeta el control persistente de silencio", async () => {
  const browser = createBrowser();
  browser.window.MokkaSounds.init();
  assert.equal(browser.attributes.get("aria-pressed"), "true");
  assert.equal(await browser.window.MokkaSounds.play("add"), true);
  assert.equal(browser.oscillators.length, 2);

  browser.listeners.get("click")();
  assert.equal(browser.window.MokkaSounds.isEnabled(), false);
  assert.equal(browser.store.get("mokka_sound_enabled"), "false");
  assert.equal(browser.attributes.get("aria-pressed"), "false");
  assert.equal(await browser.window.MokkaSounds.play("purchase"), false);
  assert.equal(browser.oscillators.length, 2);
});

test("mantiene la interfaz operativa cuando Web Audio no está disponible", async () => {
  const browser = createBrowser({ storedPreference: "false", withAudio: false });
  browser.window.MokkaSounds.init();
  assert.equal(browser.window.MokkaSounds.isEnabled(), false);
  assert.equal(browser.classes.has("is-muted"), true);
  browser.window.MokkaSounds.setEnabled(true);
  assert.equal(await browser.window.MokkaSounds.play("purchase"), false);
  assert.equal(browser.store.get("mokka_sound_enabled"), "true");
});
