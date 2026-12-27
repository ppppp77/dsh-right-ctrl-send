# dsh-right-ctrl-send

[English](README.md) | 中文

在 DeepSeek Harness 的 Web 输入框中，同时按 **右 Ctrl + 回车**发送，只按
**回车**换行。

- **右 Ctrl + 回车**：走 DSH 的加速提交路径。回合正在运行且使用 DSH 默认的
  忙碌回车设置时，草稿会立即送入当前回合，不会进入排队。
- **只按回车**：走 DSH 原生的 Shift+Enter 换行路径，不再发送或排队草稿。
- **只按右 Ctrl**：不做任何事。左 Ctrl+Enter 和 Meta+Enter 也会换行而不会发送，
  只有物理右 Ctrl 加回车才触发发送。
- Shift+Enter 和 Alt+Enter 保持 DSH 原有行为。输入法正在组合文字，或补全/指令
  菜单有高亮候选项时，回车仍用于确认输入法候选或选中菜单项。

## 兼容性

2.0.0 版面向 DSH 0.3.x（`engines.dsh: ^0.3.0-rc.4`）。插件使用输入框的
`data-composer-card` / `data-composer-input` 标记，识别物理右 Ctrl 键：只让
右 Ctrl+Enter 组合键进入 DSH 自己的提交路径，并把其他回车按键交给 DSH 原生
的 Shift+Enter 换行路径。是否允许发送、忙碌时立即发送还是排队，仍由 DSH 自己
的键盘处理逻辑和当前设置决定。

## 安装

```sh
dsh plugin --profile desktop add link:<本目录绝对路径>
```

然后在「设置 → 插件」中启用并重启 DeepSeek Harness。

## 开发

测试只使用 Node 自带的测试运行器：

```sh
node --test
```

## 许可证

[MIT](LICENSE) © dsh-right-ctrl-send contributors
