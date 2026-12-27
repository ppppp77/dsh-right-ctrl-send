# dsh-right-ctrl-send

English | [中文](README.zh.md)

In the DeepSeek Harness Web composer, press **Right Ctrl + Enter** to send and
press **Enter** to insert a newline.

- **Right Ctrl + Enter** sends through DSH's accelerated submit path. While a
  turn is running with DSH's default busy-Enter preference, the draft goes into
  that turn immediately instead of being queued.
- **Enter alone** inserts a newline through DSH's native Shift+Enter line-break
  path; it no longer sends or queues the draft.
- **Right Ctrl alone** does nothing. Left-Ctrl+Enter and Meta+Enter also insert
  a newline instead of sending, so only the physical right-Ctrl chord sends.
- Shift+Enter and Alt+Enter keep DSH's own handling. During IME composition, or
  while a completion/command menu has a highlighted row, Enter keeps its
  original meaning so IME candidates and highlighted suggestions can be chosen.

## Compatibility

Version 2.0.0 targets DSH 0.3.x (`engines.dsh: ^0.3.0-rc.4`). It uses the
composer's `data-composer-card` / `data-composer-input` markers, tracks the
physical right Ctrl key, lets that Ctrl+Enter chord reach DSH's own submit
path, and maps other Enter presses to DSH's native Shift+Enter newline gesture.
DSH still decides whether sending is allowed and whether it queues or steers.

## Install

```sh
dsh plugin --profile desktop add link:<absolute path to this directory>
```

Then enable the plugin in Settings → Plugins and restart DeepSeek Harness.

## Development

The tests use only Node's built-in test runner:

```sh
node --test
```

## License

[MIT](LICENSE) © dsh-right-ctrl-send contributors
