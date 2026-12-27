const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const CLIENT_SOURCE = fs.readFileSync(path.join(__dirname, "..", "client.js"), "utf8");

class FakeKeyboardEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.defaultPrevented = false;
    Object.assign(this, init);
  }

  preventDefault() {
    this.defaultPrevented = true;
  }
}

function createHarness({ editable = true, menu = null, target = "editor" } = {}) {
  let now = 10_000;
  let listbox = null;
  const outside = { closest: () => null, tagName: "BODY" };
  const editor = {
    isContentEditable: editable,
    dispatched: [],
    dispatchEvent(event) {
      this.dispatched.push(event);
      fire("keydown", event);
      return true;
    },
    closest(selector) {
      return selector === "[data-composer-card]" ? card : null;
    },
  };
  const card = {
    editor,
    querySelector(selector) {
      return selector === "[data-composer-input]" ? this.editor : null;
    },
  };
  const document = {
    querySelector(selector) {
      return selector === '[data-trigger-menu] [role="listbox"]' ? listbox : null;
    },
  };
  const listeners = new Map();
  const window = {
    addEventListener(type, listener, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(listener);
    },
    removeEventListener(type, listener, capture = false) {
      listeners.get(`${type}:${Boolean(capture)}`)?.delete(listener);
    },
  };

  let registration;
  window.__ModuleLoader__ = {
    load(def) {
      registration = def;
    },
  };

  vm.runInNewContext(CLIENT_SOURCE, {
    window,
    document,
    Date: { now: () => now },
    KeyboardEvent: FakeKeyboardEvent,
  });

  assert.equal(registration.id, "dsh-right-ctrl-send");
  const plugin = registration.factory();
  assert.equal(typeof plugin.apply, "function");
  const disposers = [];
  plugin.apply({
    effect(setup) {
      disposers.push(setup());
    },
  });

  function fire(type, event) {
    for (const key of listeners.keys()) {
      if (!key.startsWith(`${type}:`)) continue;
      for (const listener of listeners.get(key)) listener(event);
    }
  }

  function setMenu(nextMenu) {
    menu = nextMenu;
    listbox = nextMenu === null ? null : {
      getAttribute(name) {
        if (name === "aria-activedescendant") return nextMenu.highlighted ? "suggestion-option-0" : null;
        return null;
      },
    };
  }
  setMenu(menu);

  function makeEvent(overrides = {}) {
    return {
      key: "Enter",
      code: "Enter",
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      shiftKey: false,
      isComposing: false,
      keyCode: 13,
      repeat: false,
      target: target === "editor" ? editor : target === "card" ? card : outside,
      defaultPrevented: false,
      immediatePropagationStopped: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopImmediatePropagation() {
        this.immediatePropagationStopped = true;
      },
      ...overrides,
    };
  }

  return {
    card,
    editor,
    fire,
    setMenu,
    submits() {
      return editor.dispatched;
    },
    advance(ms) {
      now += ms;
    },
    keyDown(overrides = {}) {
      const event = makeEvent(overrides);
      fire("keydown", event);
      return event;
    },
    rightCtrlDown(overrides = {}) {
      return this.keyDown({ key: "Control", code: "ControlRight", keyCode: 17, ...overrides });
    },
    rightCtrlUp() {
      this.fire("keyup", { key: "Control", code: "ControlRight", keyCode: 17 });
    },
    tapRightCtrl() {
      this.rightCtrlDown();
      this.rightCtrlUp();
    },
    compositionStart() {
      this.fire("compositionstart", {});
    },
    compositionEnd() {
      this.fire("compositionend", {});
    },
    dispose() {
      for (const dispose of disposers) dispose();
    },
  };
}

function assertNewlineGesture(actual, expectedCode = "Enter") {
  assert.equal(actual.length, 1);
  const event = actual[0];
  assert.equal(event.type, "keydown");
  assert.equal(event.key, "Enter");
  assert.equal(event.code, expectedCode);
  assert.equal(event.keyCode, 13);
  assert.equal(event.which, 13);
  assert.equal(event.shiftKey, true);
  assert.equal(event.ctrlKey, false);
  assert.equal(event.altKey, false);
  assert.equal(event.metaKey, false);
  assert.equal(event.bubbles, true);
  assert.equal(event.cancelable, true);
  assert.equal(event.composed, true);
  return event;
}

test("plain Enter becomes one native Shift+Enter newline gesture", () => {
  const harness = createHarness();
  const original = harness.keyDown();
  assert.equal(original.defaultPrevented, true);
  assert.equal(original.immediatePropagationStopped, true);
  assertNewlineGesture(harness.submits());
  assert.equal(harness.submits()[0].repeat, false);
});

test("pressing and releasing right Ctrl alone never submits", () => {
  const harness = createHarness();
  const down = harness.rightCtrlDown();
  assert.equal(down.defaultPrevented, false);
  assert.equal(down.immediatePropagationStopped, false);
  assert.equal(harness.submits().length, 0);

  harness.rightCtrlUp();
  assert.equal(harness.submits().length, 0);
});

test("right Ctrl held with Enter reaches the host as a Ctrl+Enter send", () => {
  const harness = createHarness();
  harness.rightCtrlDown();
  const chord = harness.keyDown({ ctrlKey: true });
  assert.equal(chord.key, "Enter");
  assert.equal(chord.ctrlKey, true);
  assert.equal(chord.defaultPrevented, false);
  assert.equal(chord.immediatePropagationStopped, false);
  assert.equal(harness.submits().length, 0, "the original Ctrl+Enter is sent to DSH, not replaced");

  harness.rightCtrlUp();
  assert.equal(harness.submits().length, 0);
});

test("after right Ctrl is released, Enter is a newline again", () => {
  const harness = createHarness();
  harness.rightCtrlDown();
  harness.rightCtrlUp();
  const enter = harness.keyDown();
  assert.equal(enter.defaultPrevented, true);
  assertNewlineGesture(harness.submits());
});

test("left Ctrl+Enter and Meta+Enter are converted to newlines, not sent", () => {
  for (const modifier of ["ctrlKey", "metaKey"]) {
    const harness = createHarness();
    const enter = harness.keyDown({ [modifier]: true });
    assert.equal(enter.defaultPrevented, true);
    assertNewlineGesture(harness.submits());
  }
});

test("Shift+Enter and Alt+Enter keep their native host behavior", () => {
  const shiftEnter = createHarness();
  const shifted = shiftEnter.keyDown({ shiftKey: true });
  assert.equal(shifted.defaultPrevented, false);
  assert.equal(shiftEnter.submits().length, 0);

  const altEnter = createHarness();
  const alted = altEnter.keyDown({ altKey: true });
  assert.equal(alted.defaultPrevented, false);
  assert.equal(altEnter.submits().length, 0);

  const ctrlShiftEnter = createHarness();
  ctrlShiftEnter.rightCtrlDown();
  const rejected = ctrlShiftEnter.keyDown({ ctrlKey: true, shiftKey: true });
  assert.equal(rejected.defaultPrevented, false);
  assert.equal(ctrlShiftEnter.submits().length, 0);
});

test("Enter outside the composer or in a locked editor is untouched", () => {
  const outside = createHarness({ target: "outside" });
  const outsideEvent = outside.keyDown();
  assert.equal(outsideEvent.defaultPrevented, false);
  assert.equal(outside.submits().length, 0);

  const locked = createHarness({ editable: false });
  const lockedEvent = locked.keyDown();
  assert.equal(lockedEvent.defaultPrevented, false);
  assert.equal(locked.submits().length, 0);
});

test("IME-composed Enter and the short composition grace period are untouched", () => {
  const harness = createHarness();
  harness.compositionStart();
  const composingEvent = harness.keyDown({ isComposing: true });
  assert.equal(composingEvent.defaultPrevented, false);
  assert.equal(harness.submits().length, 0);

  const legacyEvent = harness.keyDown({ isComposing: false, keyCode: 229 });
  assert.equal(legacyEvent.defaultPrevented, false);
  assert.equal(harness.submits().length, 0);

  harness.compositionEnd();
  const immediateEvent = harness.keyDown();
  assert.equal(immediateEvent.defaultPrevented, false, "DSH suppresses this Enter itself");
  assert.equal(harness.submits().length, 0);

  harness.advance(9);
  assert.equal(harness.keyDown().defaultPrevented, false);
  assert.equal(harness.submits().length, 0);

  harness.advance(1);
  const afterGrace = harness.keyDown();
  assert.equal(afterGrace.defaultPrevented, true);
  assertNewlineGesture(harness.submits());
});

test("a highlighted suggestion keeps Enter for selecting the suggestion", () => {
  const harness = createHarness({ menu: { highlighted: true } });
  const enter = harness.keyDown();
  assert.equal(enter.defaultPrevented, false);
  assert.equal(harness.submits().length, 0);

  harness.rightCtrlDown();
  const chord = harness.keyDown({ ctrlKey: true });
  assert.equal(chord.defaultPrevented, false);
  assert.equal(harness.submits().length, 0);
});

test("a suggestion list without a highlight cannot turn plain Enter into a send", () => {
  const harness = createHarness({ menu: { highlighted: false } });
  const enter = harness.keyDown();
  assert.equal(enter.defaultPrevented, true);
  assertNewlineGesture(harness.submits());

  harness.rightCtrlDown();
  const chord = harness.keyDown({ ctrlKey: true });
  assert.equal(chord.defaultPrevented, false, "DSH handles this as the accelerated Ctrl+Enter gesture");
  assert.equal(harness.submits().length, 1);
});

test("closing the suggestion list restores Enter-to-newline", () => {
  const harness = createHarness({ menu: { highlighted: true } });
  assert.equal(harness.keyDown().defaultPrevented, false);
  harness.setMenu(null);
  const enter = harness.keyDown();
  assert.equal(enter.defaultPrevented, true);
  assertNewlineGesture(harness.submits());
});

test("window blur forgets a held right Ctrl and cancels composition state", () => {
  const harness = createHarness();
  harness.rightCtrlDown();
  harness.fire("blur", {});
  const enter = harness.keyDown({ ctrlKey: true });
  assert.equal(enter.defaultPrevented, true);
  assertNewlineGesture(harness.submits());
});

test("NumpadEnter follows the same mapping and preserves its code", () => {
  const plain = createHarness();
  const enter = plain.keyDown({ code: "NumpadEnter" });
  assert.equal(enter.defaultPrevented, true);
  assertNewlineGesture(plain.submits(), "NumpadEnter");

  const chord = createHarness();
  chord.rightCtrlDown();
  const original = chord.keyDown({ code: "NumpadEnter", ctrlKey: true });
  assert.equal(original.defaultPrevented, false);
  assert.equal(chord.submits().length, 0);
});

test("a repeating Enter stays a repeating newline gesture", () => {
  const harness = createHarness();
  harness.keyDown({ repeat: true });
  assert.equal(assertNewlineGesture(harness.submits()).repeat, true);
});

test("disposal removes the keyboard remapping", () => {
  const harness = createHarness();
  harness.dispose();
  const enter = harness.keyDown();
  assert.equal(enter.defaultPrevented, false);
  assert.equal(harness.submits().length, 0);
});
