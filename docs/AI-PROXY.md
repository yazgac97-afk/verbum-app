# AI proxy (recommended for multi-device use)

Verbum can call Anthropic’s Messages API in two ways (Settings → AI):

1. **Key on this device** — simplest; the key lives only in the app’s local database.
2. **My server-side proxy** — the app sends requests to your proxy; the proxy adds the key. No key on any device.

## Minimal Cloudflare Worker

```js
// wrangler secret put ANTHROPIC_API_KEY
// wrangler secret put VERBUM_TOKEN   (optional shared secret)
export default {
  async fetch(req, env) {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, anthropic-version, x-verbum-token', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const url = new URL(req.url);
    if (req.method !== 'POST' || url.pathname !== '/v1/messages') return new Response('Not found', { status: 404, headers: cors });
    if (env.VERBUM_TOKEN && req.headers.get('x-verbum-token') !== env.VERBUM_TOKEN) return new Response('Forbidden', { status: 403, headers: cors });
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'anthropic-version': '2023-06-01', 'x-api-key': env.ANTHROPIC_API_KEY },
      body: await req.text(),
    });
    return new Response(upstream.body, { status: upstream.status, headers: { ...cors, 'content-type': upstream.headers.get('content-type') || 'application/json' } });
  },
};
```

Set Settings → AI → *My server-side proxy* → `https://<your-worker>.workers.dev`.
(If you use `VERBUM_TOKEN`, add the header in `src/ai/client.js` → `request()`.)

Models offered in Settings: `claude-sonnet-5-5` (default), `claude-opus-5-5`, `claude-haiku-5-5`.
