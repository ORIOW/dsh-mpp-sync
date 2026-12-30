# dsh-pm-mpp-sync

极简 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件：每次 DSH 启动（profile 加载）时，
在 `apply(ctx)` 启动钩子里延迟 `delayMs`（默认 3000ms）spawn 项目管理器工作台的 `collector/sync-mpp.mjs`，
把 MS Project 文件（.mpp）**只读**同步为工作台数据 `data/mpp.json`。

适用对象：使用「项目管理器」工作台（含 collector 采集/同步脚本）的用户。插件本身不含同步逻辑，
只负责「DSH 启动 → 触发一次同步」这条定时链；手动同步与登录触发由工作台自带能力完成。

## 行为

- **只读**：同步脚本只读取 .mpp，不保存、不回写。
- **不阻塞**：子进程 `detached` 启动，日志追加到 `<projectRoot>/collector/logs/mpp-sync.log`。
- **幂等**：与页面「同步 mpp」按钮共用 `collector/logs/mpp-sync.lock`，并发时后到者等待或跳过；同步失败不会覆盖上一份成功的 `data/mpp.json`。

## 前置条件

1. 项目管理器工作台目录中存在 `collector/sync-mpp.mjs`（及其配套的 `mpp_read.py`、`config.json`）。
2. 本机已安装 Microsoft Project 与 Python + pywin32（同步脚本经 COM 只读打开 mpp）。

## 安装

### 方式一：从 GitHub 安装插件

```bash
dsh plugin add github:ORIOW/dsh-pm-mpp-sync
```

或在 DSH 桌面端「插件（Plugins）→ Add plugin」填入仓库/npm 包名。

### 方式二：手动在 profile 的 `cordis.patch.yml` 追加

在 `%APPDATA%\\dsh-desktop\\harness\\profiles\\desktop\\cordis.patch.yml` 顶层数组末尾追加：

```yaml
- insert:
    - id: pm-mpp-sync
      name: 'dsh-pm-mpp-sync'
      config:
        projectRoot: 'D:/dsh-projects/project_manager'   # 你的工作台目录（必填，除非插件装在工作台目录内）
        delayMs: 3000
        # nodePath: 可选，node.exe 绝对路径
```

## 配置

| 键 | 必填 | 说明 |
| --- | --- | --- |
| `projectRoot` | 是* | 项目管理器工作台目录。*缺省时依次回退：环境变量 `PM_PROJECT_ROOT` → 插件所在目录的上一级（适用于插件目录直接放在工作台内的场景）。 |
| `delayMs` | 否 | 启动后延迟触发毫秒数，默认 3000。 |
| `nodePath` | 否 | node.exe 绝对路径；缺省回退 `PM_NODE` → 常见安装路径 → `process.execPath`。 |

## 验证

重启 DSH 后查看 `<projectRoot>/collector/logs/mpp-sync.log`，应出现：

```text
[...] [plugin] plugin apply registered root=...
[...] [plugin] startup hook fired at ... trigger=dsh-start
[...] [dsh-start] sync start path=...
[...] [dsh-start] sync ok projects=... tasks=...
```

## License

MIT
