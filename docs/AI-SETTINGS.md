# AI Settings & API key management (v0.2)

Route: `#/aisettings` (sidebar → Personal → *Yapay Zekâ Ayarları / AI Settings*; also from Settings → AI,
the AI status pill in the top bar, the AI panel, Mentor, and every AI feature's **Configure AI** button).
Old v0.1 links `#/settings/ai` redirect here.

## Primary flow
PASTE KEY → SAVE → TEST → USE AI. The progress strip at the top reflects the real state of each step.

## Providers (each with its own key, model and endpoint)
| Provider | Endpoint | Model list | Streaming | Usage source |
|---|---|---|---|---|
| Anthropic Claude (default) | `api.anthropic.com/v1/messages` (direct, browser access header) or your proxy | `GET /v1/models` | SSE | `usage.input_tokens/output_tokens` |
| OpenAI | `api.openai.com/v1/chat/completions` (base URL editable) | `GET /v1/models`, filtered to chat models | SSE + `include_usage` | `usage.prompt_tokens/completion_tokens` |
| Google Gemini | `generativelanguage.googleapis.com/v1beta` with `x-goog-api-key` header | `GET /models` (generateContent only, with token limits) | SSE | `usageMetadata` |
| OpenAI-compatible | any base URL (must allow CORS) | `GET {base}/models` | SSE | as OpenAI |

No model IDs are baked into the picker: the list always comes from the provider. The selected model is
never changed automatically; if it is missing from the provider's list a warning is shown instead.
Speed tier (FAST / BALANCED / ADVANCED) is Verbum's estimate from the model name and is labelled as such.

## Connection test
A real, authenticated one-line request to the selected model. Results:
CONNECTED · INVALID API KEY · INSUFFICIENT CREDITS · RATE LIMITED · NETWORK ERROR · MODEL UNAVAILABLE ·
PROVIDER ERROR (plus OFFLINE and NOT CONFIGURED), each with a Turkish and English explanation.
"Connected" is shown only after a successful response. Error details are scrubbed of key material.

## Key storage
* **Android**: the key is encrypted with an AES-GCM key held in the **Android Keystore** (alias
  `verbum_vault`, created by the app's `Vault` class). Only `iv:ciphertext` is stored. The Keystore path is
  used only after a successful encrypt→decrypt round trip on the device; otherwise the WebCrypto path below is used.
* **Windows / web**: AES-GCM with a **non-extractable WebCrypto key** generated on the device (JavaScript can
  use it but can never read its bytes). This is *not* the Windows Credential Manager; the strongest option
  on Windows/web is **proxy mode** (`docs/AI-PROXY.md`), where the key never reaches the device.
* Keys are never written to localStorage, logs, exports, backups or the bundle (tests enforce this).
* v0.1 stored the Anthropic key in plain text; on first start of v0.2 it is encrypted and the plaintext deleted.

## Usage dashboard
Each request logs provider, model, input/output tokens (as reported by the provider), status, latency and
the feature that made it — never prompt text or keys. Costs are **estimates**: token counts × list price.
Anthropic list prices were verified on the official pricing page on 2026-11-21; other providers show a cost
only if you enter a price. Daily/monthly warnings and the optional in-app daily request limit work inside
Verbum only and **do not cap provider billing**.

## Shared AI layer
`src/ai/client.js` exposes `ai()`, `aiJSON()`, `aiReady()`, `testConnection()`, `listModels()`,
`usageSummary()`, `classifyError()`, `estimateCost()`. Every AI feature (Mentor, AI panel, lexicon, atlas,
studio, rhetoric, eloquence, communication lab, persuasion, masterclass, library Q&A, flashcard generation,
reader explain/translate) goes through it, so switching the active provider switches the whole app.

## Consumer subscriptions
Claude Pro/Max, ChatGPT Plus and Gemini Advanced subscriptions do not include API access. The settings
screen, onboarding and the INSUFFICIENT CREDITS message say so explicitly.
