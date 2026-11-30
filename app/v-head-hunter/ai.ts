// Chamada de IA do V-Head Hunter. O pedido sai por um de dois caminhos, com o mesmo conteúdo:
// - pelo servidor do site (/api/ai), que guarda a chave válida para todos os visitantes;
// - direto do navegador para a Anthropic, quando há uma chave salva neste navegador.
// A resposta chega em streaming e é montada aqui até virar o JSON que as telas desenham.

import { buildRequest, type TaskId } from '../../lib/aiTasks'
import { AI_ENDPOINT, type AiAccess } from './useAiAccess'

export class KeyRejectedError extends Error {}

const unreachable = 'Não foi possível conectar ao serviço de IA. Verifique sua conexão e tente de novo.'

async function send(url: string, headers: Record<string, string>, body: unknown) {
  try {
    return await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
  } catch {
    throw new Error(unreachable)
  }
}

function describeStatus(status: number, detail = '') {
  if (status === 429) return 'Limite de uso da IA atingido (429). Aguarde alguns minutos e tente de novo.'
  if (status === 413) return 'O texto enviado é grande demais (413). Reduza o currículo, a vaga ou a transcrição.'
  if (status >= 500) return `O serviço de IA está sobrecarregado ou indisponível (${status}). Tente de novo em instantes.`
  return `O serviço de IA respondeu com erro ${status}${detail ? ': ' + detail : '.'}`
}

async function errorDetail(res: Response) {
  try { const body = await res.json(); return { code: String(body?.error?.type || body?.error || ''), message: String(body?.error?.message || '').slice(0, 160) } }
  catch { return { code: '', message: '' } }
}

async function viaBrowser(key: string, body: Record<string, unknown>) {
  const headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
  // Fallback do servidor da Anthropic em caso de recusa; se a conta não aceitar o parâmetro, repete sem ele.
  let res = await send('https://api.anthropic.com/v1/messages', { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' }, { ...body, fallbacks: 'default' })
  if (res.status === 400) res = await send('https://api.anthropic.com/v1/messages', headers, body)
  if (res.status === 401) throw new KeyRejectedError('A Anthropic recusou a chave salva neste navegador (401). Troque a chave na área do responsável.')
  if (!res.ok) throw new Error(describeStatus(res.status, (await errorDetail(res)).message))
  return res
}

async function viaServer(access: AiAccess, task: TaskId, evidence: Record<string, unknown>) {
  const res = await send(AI_ENDPOINT, access.code.value ? { 'x-access-code': access.code.value } : {}, { task, evidence })
  if (res.ok) return res
  const { code } = await errorDetail(res)
  if (res.status === 401) { access.code.remove(); throw new Error('Código de acesso incorreto. Informe o código de novo.') }
  if (code === 'key_rejected') throw new Error('A Anthropic recusou a chave configurada no servidor. Avise o responsável pelo site.')
  if (code === 'not_configured') throw new Error('A IA ainda não foi ativada no servidor deste site.')
  throw new Error(describeStatus(res.status))
}

/** Lê o streaming de eventos da Anthropic e devolve o texto completo da resposta. */
async function readStream(res: Response) {
  if (!res.body) throw new Error('O serviço de IA respondeu sem conteúdo.')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = '', text = '', stop = ''

  const handle = (block: string) => {
    const data = block.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n')
    if (!data) return
    let event: { type?: string; delta?: { type?: string; text?: string; stop_reason?: string }; content_block?: { type?: string }; error?: { type?: string } }
    try { event = JSON.parse(data) } catch { return }
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') text += event.delta.text ?? ''
    // Se outro modelo assumiu a resposta após uma recusa, vale só o que ele escreveu.
    else if (event.type === 'content_block_start' && event.content_block?.type === 'fallback') text = ''
    else if (event.type === 'message_delta' && event.delta?.stop_reason) stop = event.delta.stop_reason
    else if (event.type === 'error') throw new Error(event.error?.type === 'overloaded_error' ? describeStatus(529) : 'O serviço de IA interrompeu a resposta. Tente de novo.')
  }

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      // Normaliza no acumulado: um \r\n pode chegar partido entre dois pedaços.
      buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n')
      for (let cut = buffer.indexOf('\n\n'); cut >= 0; cut = buffer.indexOf('\n\n')) { handle(buffer.slice(0, cut)); buffer = buffer.slice(cut + 2) }
    }
  } catch (error) {
    if (error instanceof TypeError) throw new Error('A conexão caiu durante a resposta. Tente de novo.')
    throw error
  }
  if (buffer.trim()) handle(buffer)

  if (stop === 'refusal') throw new Error('A IA recusou gerar esta análise.')
  if (stop === 'max_tokens') throw new Error('A resposta ficou longa demais e foi interrompida. Tente de novo com textos mais curtos.')
  if (!stop) throw new Error('A resposta foi interrompida antes do fim. Tente de novo.')
  return text
}

export async function generateJson<T>(access: AiAccess, task: TaskId, evidence: Record<string, unknown>): Promise<T> {
  if (access.mode === 'none') throw new Error('A IA não está disponível neste navegador.')
  const res = access.mode === 'browser'
    ? await viaBrowser(access.key.value, buildRequest(task, evidence))
    : await viaServer(access, task, evidence)
  const text = await readStream(res)
  try { return JSON.parse(text) as T } catch { throw new Error('A resposta da IA veio em formato inesperado. Tente de novo.') }
}
