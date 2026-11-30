// IA do V-Head Hunter para todos os visitantes.
// A chave Anthropic do site fica na variável VWORK_ANTHROPIC_KEY da Netlify e nunca chega ao navegador.
// Esta função só executa as tarefas listadas em lib/aiTasks.ts e repassa a resposta em streaming.
//
// GET  /api/ai  -> { available, needsCode }: se a IA do servidor está ativa e se pede código de acesso.
// POST /api/ai  -> { task, evidence } => eventos da API de mensagens da Anthropic (text/event-stream).

import Anthropic from '@anthropic-ai/sdk'
import { buildRequest, isTaskId } from '../../lib/aiTasks.ts'

declare const Netlify: { env: { get(name: string): string | undefined } }

const MAX_BODY = 400_000 // caracteres; currículo, vaga e transcrição cabem com folga

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

/** Compara o código informado com o esperado sem revelar, pelo tempo de resposta, onde diferem. */
async function sameCode(given: string, expected: string) {
  const encoder = new TextEncoder()
  const [a, b] = await Promise.all([given, expected].map(value => crypto.subtle.digest('SHA-256', encoder.encode(value))))
  const x = new Uint8Array(a), y = new Uint8Array(b)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

export default async (request: Request) => {
  const key = Netlify.env.get('VWORK_ANTHROPIC_KEY')?.trim()
  const code = Netlify.env.get('VWORK_ACCESS_CODE')?.trim()

  if (request.method === 'GET') return json({ available: Boolean(key), needsCode: Boolean(key && code) })
  if (request.method !== 'POST') return json({ error: 'method' }, 405)
  if (!key) return json({ error: 'not_configured' }, 503)

  // Só a própria página do site pode chamar; outros sites não usam a chave pelos navegadores dos visitantes.
  const origin = request.headers.get('origin')
  let sameSite = false
  try { sameSite = Boolean(origin) && new URL(origin!).host === new URL(request.url).host } catch { /* origem malformada */ }
  if (!sameSite) return json({ error: 'origin' }, 403)

  if (code && !(await sameCode(request.headers.get('x-access-code') ?? '', code))) return json({ error: 'code' }, 401)

  const raw = await request.text()
  if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413)
  let body: { task?: unknown; evidence?: unknown }
  try { body = JSON.parse(raw) } catch { return json({ error: 'body' }, 400) }
  const { task, evidence } = body ?? {}
  if (!isTaskId(task) || !evidence || typeof evidence !== 'object' || Array.isArray(evidence)) return json({ error: 'body' }, 400)

  // baseURL explícita: a chave do site vai sempre direto para a Anthropic, que é quem cobra o uso.
  const client = new Anthropic({ apiKey: key, baseURL: 'https://api.anthropic.com' })
  const params = buildRequest(task, evidence as Record<string, unknown>)
  try {
    let upstream: Response
    try {
      // Fallback do servidor da Anthropic em caso de recusa; se a conta não aceitar o parâmetro, repete sem ele.
      upstream = await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } as never).asResponse()
    } catch (error) {
      if (!(error instanceof Anthropic.BadRequestError)) throw error
      upstream = await client.messages.create(params as never).asResponse()
    }
    return new Response(upstream.body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } })
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return json({ error: 'key_rejected' }, 502)
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'upstream_rate_limit' }, 429)
    if (error instanceof Anthropic.APIError && typeof error.status === 'number') return json({ error: 'upstream', status: error.status }, error.status >= 500 ? 503 : 502)
    return json({ error: 'upstream' }, 502)
  }
}

// Até 20 análises por minuto por visitante, para ninguém esgotar o crédito da chave do site.
export const config = {
  path: '/api/ai',
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
