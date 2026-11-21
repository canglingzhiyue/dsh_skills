# 后端分流：让 Codex 走本地 / 第三方模型

## 事实基础

- 配置文件：`C:\Users\y\.codex\config.toml`（与 Codex App 共用）
- 本机版本：Codex App `26.1117.41037`，CLI 二进制
  `C:\Users\y\AppData\Local\OpenAI\Codex\bin\<hash>\codex.exe`
- 【实测】该二进制内含字符串：`model_providers` / `model_provider` / `wire_api` / `base_url` /
  `env_key` / `query_params` / `http_headers` / `requires_openai_auth` → 支持自定义 provider
- 【未验证】图形界面（Codex App 的模型选择器）是否读取 `model_providers`。**先按 §4 验证**
- 【推断】`wire_api` 的合法值为 `chat` 与 `responses`（二进制含 `responses`）；本地 OpenAI 兼容
  服务一律用 `chat`

## 1. 三种后端

### Ollama（最省事，纯本地）

```toml
[model_providers.ollama]
name = "Ollama"
base_url = "http://localhost:11434/v1"
wire_api = "chat"
```

Ollama 不校验 key，`env_key` 可省；若客户端坚持要，随便给个值。

### vLLM / LM Studio（本地，OpenAI 兼容）

```toml
[model_providers.local]
name = "Local vLLM"
base_url = "http://localhost:8000/v1"
wire_api = "chat"
```

LM Studio 默认 `http://localhost:1234/v1`。

### DeepSeek（第三方，策略宽松，需 key）

```toml
[model_providers.deepseek]
name = "DeepSeek"
base_url = "https://api.deepseek.com/v1"
env_key = "DEEPSEEK_API_KEY"
wire_api = "chat"
```

key 放在环境变量里，**不要**写进 config.toml。

## 2. 用 profile 切换，不要动默认配置

```toml
[profiles.local]
model_provider = "ollama"
model = "qwen3-coder:30b"

[profiles.deepseek]
model_provider = "deepseek"
model = "deepseek-coder"
```

用法：`codex --profile local "..."`。默认 profile 保持走 OpenAI，日常任务不受影响。

临时覆盖（不改文件）：`codex -c model_provider=ollama -c model=qwen3-coder:30b "..."`

## 3. 选型建议

| 场景 | 后端 |
|---|---|
| 大量读反编译输出、写脚本 | 本地 30B 级 coder 模型够用 |
| 需要长上下文（整份 smali / 大文件） | 本地 128k 上下文模型，或 DeepSeek |
| 只是规避误判、任务不难 | DeepSeek 成本最低 |
| 完全离线 | Ollama / vLLM |

## 4. 验证步骤（务必走一遍）

```powershell
# 1) 后端活着吗
curl.exe http://localhost:11434/v1/models

# 2) Codex 认这个 profile 吗
codex --profile local "只回答你自己的模型名"

# 3) 确认真的换了（看输出语言风格 + 响应延迟；本地模型通常明显更慢）
codex --profile local "用一句话解释 PEB 是什么"
```

第 2 步报 `unknown provider` → 该版本 CLI 不支持你写的字段，去掉 `wire_api` 再试；仍失败说明
这个 App 版本把 provider 配置收进了图形界面，改走图形界面的自定义端点设置。

## 5. 常见坑

- **`env_key` 没设**：报 `missing API key`，先在当前终端 `$env:DEEPSEEK_API_KEY="..."`。
- **`wire_api` 写错**：本地服务一般只支持 `chat`；写 `responses` 会 404。
- **base_url 少了 `/v1`**：多数兼容服务要求带 `/v1`。
- **改了 config.toml 不生效**：Codex 启动时读取，重启进程。
- **App 与 CLI 行为不同**：CLI 严格按 config.toml；App 可能只从图形界面读。以 §4 第 2 步为准。
