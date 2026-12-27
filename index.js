/**
 * Host half of `dsh-right-ctrl-send`.
 *
 * The behavior is browser-only: the client half listens for the right Ctrl key
 * and submits the composer draft. This half exists so the package is a valid
 * cordis bundle entry and so its `dsh.client` declaration is scanned.
 */

/** Cordis plugin name. */
export const name = 'dsh-right-ctrl-send'

/** No host services are injected. */
export const inject = []

/** Mount point for the package; the host contributes no runtime behavior. */
export function apply() {}
