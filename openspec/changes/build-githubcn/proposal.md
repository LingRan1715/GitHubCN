# Proposal

## Why

现用 2.0.5 完整版在议题视图、智能体、工作流和依赖关系图中遗漏多段界面文字。用户需要可回退、能持续修正的独立汉化版。

## What Changes

- 继承 FVsonar 完整版，保留原版安装和许可，单独管理脚本版本与词库优先级。
- 改进动态界面、分段提示和输入框提示，提供本地漏翻检查和自定义翻译。
- 用模拟页面和 Codex 内置浏览器实页验证。

## Capabilities

### New Capabilities

- `github-localization` 在 GitHub 页面翻译界面、保护用户内容并维护本地词条。

### Modified Capabilities

无。

## Impact

只更改本地项目和 Codex 浏览器油猴中的相关脚本。无远程写入，不改仓库数据。
