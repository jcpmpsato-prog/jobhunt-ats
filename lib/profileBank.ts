// Banco de perfil: os currículos, as anotações e os fatos confirmados de um profissional.
// Fica só no navegador de quem usa; segue para a IA apenas como contexto das análises que a pessoa pedir.

export type Answer = 'sim' | 'parte' | 'nao'
export interface BankDoc { id: string; name: string; text: string; addedAt: string }
/** Uma atribuição de vaga que o profissional confirmou (ou negou) ter desempenhado. */
export interface BankFact { id: string; atribuicao: string; resposta: Answer; detalhes: string; vaga: string; at: string }
export interface BankData { docs: BankDoc[]; facts: BankFact[]; notes: string; enabled: boolean }

export const emptyBank: BankData = { docs: [], facts: [], notes: '', enabled: true }
export const MAX_DOCS = 40
export const MAX_DOC_CHARS = 60_000
export const MAX_NOTES_CHARS = 20_000
export const MAX_FACTS = 300
export const answerLabel: Record<Answer, string> = { sim: 'sim', parte: 'em parte', nao: 'não' }

const text = (value: unknown, limit: number) => String(value ?? '').slice(0, limit)
const diacritics = new RegExp('\\p{Diacritic}', 'gu')
/** Minúsculas, sem acentos e sem pontuação: a mesma atribuição escrita de formas próximas conta como uma só. */
const key = (value: string) => value.normalize('NFD').replace(diacritics, '').replace(/[^a-zA-Z0-9]+/g, ' ').trim().toLowerCase()
export const sameDuty = (a: string, b: string) => key(a) === key(b)
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

/** Lê um banco salvo ou importado, descartando o que não tiver o formato esperado. */
export function sanitizeBank(raw: unknown): BankData {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = (value: unknown) => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') as Record<string, unknown>[] : [])
  return {
    docs: list(source.docs).filter(doc => String(doc.text ?? '').trim() !== '').slice(0, MAX_DOCS).map(doc => ({
      id: text(doc.id, 40) || newId(), name: text(doc.name, 120).trim() || 'Currículo', text: text(doc.text, MAX_DOC_CHARS), addedAt: text(doc.addedAt, 40),
    })),
    facts: list(source.facts).filter(fact => text(fact.atribuicao, 300).trim()).slice(0, MAX_FACTS).map(fact => ({
      id: text(fact.id, 40) || newId(), atribuicao: text(fact.atribuicao, 300).trim(),
      resposta: (['sim', 'parte', 'nao'] as Answer[]).includes(fact.resposta as Answer) ? fact.resposta as Answer : 'sim',
      detalhes: text(fact.detalhes, 600).trim(), vaga: text(fact.vaga, 160).trim(), at: text(fact.at, 40),
    })),
    notes: text(source.notes, MAX_NOTES_CHARS),
    enabled: source.enabled !== false,
  }
}

/** Guarda a resposta; uma resposta nova para a mesma atribuição substitui a anterior. */
export function upsertFact(facts: BankFact[], fact: Omit<BankFact, 'id' | 'at'>, now = new Date().toISOString()): BankFact[] {
  const same = key(fact.atribuicao)
  const kept = facts.filter(existing => key(existing.atribuicao) !== same)
  return [{ ...fact, id: newId(), at: now }, ...kept].slice(0, MAX_FACTS)
}

export const removeFactFor = (facts: BankFact[], atribuicao: string) => facts.filter(existing => key(existing.atribuicao) !== key(atribuicao))

export function addDoc(docs: BankDoc[], name: string, body: string, now = new Date().toISOString()): BankDoc[] {
  const clean = body.trim().slice(0, MAX_DOC_CHARS)
  if (!clean) return docs
  // O mesmo texto enviado de novo só atualiza o nome e a data.
  const kept = docs.filter(doc => doc.text.trim() !== clean)
  return [{ id: newId(), name: name.trim().slice(0, 120) || 'Currículo', text: clean, addedAt: now }, ...kept].slice(0, MAX_DOCS)
}

export const bankIsEmpty = (bank: BankData) => !bank.docs.length && !bank.facts.length && !bank.notes.trim()

/**
 * O que segue para a IA: anotações, fatos confirmados e os currículos mais recentes, até o limite de tamanho.
 * Devolve null quando o banco está vazio ou desligado. "skip" deixa de fora o currículo que já está sendo analisado.
 */
export function bankEvidence(bank: BankData, skip = '', budget = 45_000) {
  if (!bank.enabled || bankIsEmpty(bank)) return null
  let left = budget
  const take = (value: string, limit: number) => { const part = value.slice(0, Math.max(0, Math.min(limit, left))); left -= part.length; return part }
  const anotacoes = take(bank.notes.trim(), 8_000)
  const fatos_confirmados = bank.facts.slice(0, 80).map(fact => ({ atribuicao: fact.atribuicao, resposta: answerLabel[fact.resposta], detalhes: fact.detalhes }))
  left -= JSON.stringify(fatos_confirmados).length
  const current = skip.trim()
  const curriculos_anteriores: { nome: string; texto: string }[] = []
  bank.docs.forEach(doc => {
    if (left < 400 || doc.text.trim() === current) return
    curriculos_anteriores.push({ nome: doc.name, texto: take(doc.text.trim(), 14_000) })
  })
  if (!anotacoes && !fatos_confirmados.length && !curriculos_anteriores.length) return null
  return { anotacoes, fatos_confirmados, curriculos_anteriores }
}
