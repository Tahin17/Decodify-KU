/**
 * Production AI proxy for the optional AI track (docs/AI.md section 8, "Best" option).
 *
 * The browser calls `/llm/v1/chat/completions` exactly like in `npm run dev`; `vercel.json`
 * rewrites that path here. This function forwards the request to Vercel AI Gateway
 * (OpenAI-compatible `/v1`) and authenticates server-side with the project's OIDC token
 * or an `AI_GATEWAY_API_KEY` env var. No key ever reaches the client bundle or git.
 *
 * Any failure answers `200 { offline: true, choices: [] }`, so `src/ai/client.ts` resolves
 * `null` and the game uses its deterministic offline fallbacks without console noise.
 */

interface ApiRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
}

const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const UPSTREAM_TIMEOUT_MS = 9_000;

function header(req: ApiRequest, name: string): string | undefined {
  const value = req.headers?.[name];
  return Array.isArray(value) ? value[0] : value;
}

function offline(res: ApiResponse): void {
  res.status(200).json({ offline: true, choices: [] });
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    offline(res);
    return;
  }

  const token =
    process.env.AI_GATEWAY_API_KEY ??
    process.env.VERCEL_OIDC_TOKEN ??
    header(req, 'x-vercel-oidc-token');
  if (!token) {
    offline(res);
    return;
  }

  try {
    const body = (
      typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {})
    ) as Record<string, unknown>;
    const requested = typeof body.model === 'string' ? body.model : '';
    const model =
      process.env.AI_MODEL ?? (requested && requested !== 'auto' ? requested : DEFAULT_MODEL);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    const upstream = await fetch(GATEWAY_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: body.messages,
        temperature: typeof body.temperature === 'number' ? body.temperature : 0.7,
        max_tokens: 400,
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!upstream.ok) {
      offline(res);
      return;
    }
    res.status(200).json(await upstream.json());
  } catch {
    offline(res);
  }
}
