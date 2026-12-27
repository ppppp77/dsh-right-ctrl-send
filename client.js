/**
 * Client half of `dsh-right-ctrl-send`.
 *
 * Composer key gesture for DSH 0.3.x:
 * - Hold the **right** Ctrl key and press Enter: send through the same
 *   accelerated path as Ctrl+Enter, including while a turn is running.
 * - Press Enter alone: insert a newline instead of submitting.
 * - Press and release right Ctrl alone: do nothing.
 *
 * DSH treats either Ctrl key as Ctrl+Enter and plain Enter as submit. This
 * plugin tracks the physical right-Ctrl key, lets only that Ctrl+Enter chord
 * reach the host's send path, and turns the other unmodified Enter gestures
 * into DSH's native Shift+Enter newline gesture. IME composition and an open
 * suggestion list with a highlighted choice keep their normal Enter handling.
 */

window.__ModuleLoader__.load({
  id: "dsh-right-ctrl-send",
  factory() {
    /** Let the host's own IME grace period finish before remapping Enter. */
    const COMPOSITION_GRACE_MS = 10;
    /** Composer card marker rendered by dsh-client-ui-conversation. */
    const CARD = "[data-composer-card]";
    /** Composer editor marker rendered by dsh-client-ui-conversation. */
    const INPUT = "[data-composer-input]";
    /** Open input-trigger suggestions; Enter selects only a highlighted row. */
    const SUGGESTIONS = '[data-trigger-menu] [role="listbox"]';

    let rightCtrlDown = false;
    let composing = false;
    let composingUntil = 0;

    /** The composer card containing `el`, if any. */
    function cardOf(el) {
      return el && typeof el.closest === "function" ? el.closest(CARD) : null;
    }

    function isEnter(event) {
      return event.key === "Enter" || event.code === "Enter" || event.code === "NumpadEnter";
    }

    /** Whether Enter currently belongs to a completion menu with a selection. */
    function hasHighlightedSuggestion() {
      const listbox = document.querySelector(SUGGESTIONS);
      return listbox !== null && Boolean(listbox.getAttribute("aria-activedescendant"));
    }

    /** Ask DSH to insert a line break through its native Shift+Enter path. */
    function insertNewline(editor, event) {
      editor.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter",
        code: event.code === "NumpadEnter" ? "NumpadEnter" : "Enter",
        keyCode: 13,
        which: 13,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        shiftKey: true,
        repeat: event.repeat === true,
        bubbles: true,
        cancelable: true,
        composed: true,
      }));
    }

    function onKeyDown(event) {
      if (event.code === "ControlRight") {
        rightCtrlDown = true;
        return;
      }
      if (!isEnter(event)) return;

      // Never steal an IME's candidate-confirming Enter or the host's short
      // post-composition grace period.
      if (event.isComposing === true || event.keyCode === 229
        || composing || Date.now() < composingUntil) return;

      if (event.shiftKey || event.altKey) return;

      const card = cardOf(event.target);
      if (card === null) return;
      const editor = card.querySelector(INPUT);
      if (editor === null || editor.isContentEditable !== true) return;

      // Enter chooses the highlighted suggestion, exactly as it does before
      // this plugin was loaded.
      if (hasHighlightedSuggestion()) return;

      const isRightCtrlEnter = rightCtrlDown && event.ctrlKey === true && !event.metaKey;
      if (isRightCtrlEnter) {
        // Keep the original event. DSH sees Ctrl+Enter and runs its own
        // permission, upload, busy and steering checks before submitting.
        return;
      }

      // Plain Enter, left-Ctrl+Enter and Meta+Enter must not send. Re-enter
      // through the unmodified Shift+Enter gesture the composer already maps
      // to a line break, and stop the original submit gesture from reaching it.
      event.preventDefault();
      event.stopImmediatePropagation();
      insertNewline(editor, event);
    }

    function onKeyUp(event) {
      if (event.code === "ControlRight") rightCtrlDown = false;
    }

    function onBlur() {
      rightCtrlDown = false;
      composing = false;
      composingUntil = 0;
    }

    function onCompositionStart() {
      composing = true;
      composingUntil = 0;
    }

    function onCompositionEnd() {
      composing = false;
      composingUntil = Date.now() + COMPOSITION_GRACE_MS;
    }

    return {
      apply(ctx) {
        ctx.effect(() => {
          window.addEventListener("keydown", onKeyDown, true);
          window.addEventListener("keyup", onKeyUp, true);
          window.addEventListener("blur", onBlur);
          window.addEventListener("compositionstart", onCompositionStart, true);
          window.addEventListener("compositionend", onCompositionEnd, true);
          return () => {
            window.removeEventListener("keydown", onKeyDown, true);
            window.removeEventListener("keyup", onKeyUp, true);
            window.removeEventListener("blur", onBlur);
            window.removeEventListener("compositionstart", onCompositionStart, true);
            window.removeEventListener("compositionend", onCompositionEnd, true);
          };
        }, "right-ctrl-send: keyboard");
      }
    };
  }
});
