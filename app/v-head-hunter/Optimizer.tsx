'use client'
import { useState } from 'react'
import { generateJson, KeyRejectedError } from './ai'
import { level, type RankingData } from './Cards'
import type { AiAccess } from './useAiAccess'

/** Um ponto diagnosticado no ranking que o usuário pode mandar reescrever. */
export interface DiagItem { id: string; kind: 'termo' | 'atencao' | 'bloco'; label: string; detail: string; excerpt: string }

export function diagnosedItems(data: RankingData): DiagItem[] {
  return [
    ...data.ausentes.map((term, i) => ({ id: 'termo-' + i, kind: 'termo' as const, label: term, detail: 'Palavra-chave da vaga ausente no currículo.', excerpt: '' })),
    ...data.atencao.map((point, i) => ({ id: 'atencao-' + i, kind: 'atencao' as const, label: point.rotulo, detail: point.texto, excerpt: '' })),
    ...data.blocos.map((block, i) => ({ id: 'bloco-' + i, kind: 'bloco' as const, label: block.tipo, detail: block.diagnostico, excerpt: block.trecho })),
  ]
}

interface Rewrite { id: string; original: string; otimizado: string; justificativa_ats: string }
interface Optimization { novo_score_estimado: number; itens_reescritos: Rewrite[]; cv_completo_atualizado: string }

const pictographs = new RegExp('\\p{Extended_Pictographic}|\\uFE0F', 'gu')

/** Deixa o texto no formato que os parsers de ATS leem sem erro: sem ícones, marcadores especiais ou espaços exóticos. */
export function cleanForAts(text: string) {
  return text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '') // caracteres invisíveis
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000\t]/g, ' ') // espaços exóticos e tabulações
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'") // aspas simples tipográficas
    .replace(/[\u201C\u201D\u201E\u2033\u00AB\u00BB]/g, '"') // aspas duplas tipográficas
    .replace(/[\u2010-\u2015\u2212]/g, '-') // travessões e hifens especiais
    .replace(/\u2026/g, '...') // reticências em um só caractere
    .replace(/\*\*/g, '') // negrito em markdown
    .replace(/^ *[\u2022\u25CF\u25CB\u25E6\u25AA\u25AB\u25A0\u25A1\u25C6\u25C7\u25BA\u25B6\u27A4\u2794\u2192\u2713\u2714\u2605\u2606\u00B7\u2219\u2023\u2043*] */gm, '- ') // marcadores no início da linha
    .replace(/ *[\u2022\u00B7\u2219] */g, ', ') // separadores no meio da linha
    .replace(/[\u2500-\u259F]/g, '') // linhas e caixas
    .replace(pictographs, '') // ícones e emojis
    .replace(/ +$/gm, '')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function normalize(raw: Optimization, previous: number): Optimization {
  const score = Math.round(Number(raw?.novo_score_estimado))
  const updated = cleanForAts(String(raw?.cv_completo_atualizado ?? ''))
  if (!updated) throw new Error('A resposta veio sem o currículo atualizado. Tente de novo.')
  return {
    novo_score_estimado: Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : previous,
    itens_reescritos: (Array.isArray(raw.itens_reescritos) ? raw.itens_reescritos : []).map(item => ({
      id: String(item?.id ?? ''),
      original: String(item?.original ?? '').trim(),
      otimizado: cleanForAts(String(item?.otimizado ?? '')),
      justificativa_ats: String(item?.justificativa_ats ?? '').trim(),
    })),
    cv_completo_atualizado: updated,
  }
}

interface OptimizerProps {
  items: DiagItem[]
  selected: string[]
  setSelected: (ids: string[]) => void
  busy: boolean
  setBusy: (busy: boolean) => void
  ranking: RankingData
  cv: string
  job: string
  ai: AiAccess
  onApply: (cv: string) => void
}

export default function Optimizer({ items, selected, setSelected, busy, setBusy, ranking, cv, job, ai, onApply }: OptimizerProps) {
  const [status, setStatus] = useState('')
  const [keyRejected, setKeyRejected] = useState(false)
  const [result, setResult] = useState<Optimization | null>(null)
  const [finalCv, setFinalCv] = useState('')
  const [note, setNote] = useState('')
  const count = selected.length
  const allSelected = items.length > 0 && count === items.length

  async function run() {
    const chosen = items.filter(item => selected.includes(item.id))
    if (!chosen.length || busy) return
    setBusy(true); setStatus('Reescrevendo os pontos selecionados…'); setKeyRejected(false); setResult(null); setNote('')
    try {
      const raw = await generateJson<Optimization>(ai, 'otimizacao', {
          score_anterior: ranking.nota,
          metricas_anteriores: ranking.metricas,
          itens_selecionados: chosen.map(item => ({ id: item.id, tipo: item.kind === 'termo' ? 'palavra-chave ausente' : item.kind === 'atencao' ? 'ponto de atenção' : item.label, descricao: item.kind === 'termo' ? item.label : item.detail, trecho_do_curriculo: item.excerpt })),
          vaga: job,
          curriculo: cv,
        })
      const clean = normalize(raw, ranking.nota)
      setResult(clean); setFinalCv(clean.cv_completo_atualizado); setStatus('')
    } catch (error) {
      if (error instanceof KeyRejectedError) setKeyRejected(true)
      setStatus('Falha ao otimizar. ' + (error as Error).message)
    } finally { setBusy(false) }
  }

  async function copy(text: string, done: string) {
    try { await navigator.clipboard.writeText(text); setNote(done) }
    catch { setNote('O navegador bloqueou a cópia. Selecione o texto e copie manualmente.') }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([finalCv], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'CV-otimizado-ATS.txt'; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    setNote('Arquivo CV-otimizado-ATS.txt baixado.')
  }

  const applied = result?.itens_reescritos.filter(item => item.otimizado) ?? []
  const pending = (finalCv.match(/\[[^\[\]\n]{1,20}\]/g) || []).length
  const delta = result ? result.novo_score_estimado - ranking.nota : 0

  return <div className="vh-rank vh-opt">
    <h4>Otimização seletiva para ATS</h4>
    <p className="vh-opt-hint">Marque acima os termos ausentes, os pontos de atenção e os blocos do currículo que deseja reescrever. Só os itens marcados são alterados; o restante do currículo é mantido.</p>
    <div className="vh-opt-bar">
      <button type="button" className="vh-ghost" disabled={busy || !items.length} onClick={() => setSelected(allSelected ? [] : items.map(item => item.id))}>{allSelected ? 'Desmarcar todos' : 'Selecionar todos'}</button>
      <span className="vh-opt-count" aria-live="polite">{count === 0 ? 'Nenhum item selecionado' : count === 1 ? '1 item selecionado' : count + ' itens selecionados'}</span>
      <button type="button" disabled={!count || busy} aria-busy={busy} onClick={run}>{busy && <span className="vh-spinner" aria-hidden="true"/>}{busy ? 'Otimizando…' : 'Otimizar pontos selecionados para ATS'}</button>
    </div>
    <p role="status">{status}{keyRejected && <> <a href="#configuracoes">Abrir a área do responsável</a></>}</p>

    {result && <>
      <section><h5>Projeção do novo score ATS</h5>
        <div className="vh-proj">
          <div><small>Score anterior</small><div className={'vh-score vh-score-' + level(ranking.nota).tone}>{ranking.nota}%</div></div>
          <span className="vh-proj-arrow" aria-hidden="true">→</span>
          <div><small>Novo score estimado</small><div className={'vh-score vh-score-' + level(result.novo_score_estimado).tone}>{result.novo_score_estimado}%</div></div>
          <p><strong>{delta > 0 ? `+${delta} pontos` : delta < 0 ? `${delta} pontos` : 'Sem mudança na nota'}</strong>É uma estimativa da IA, não uma medição. Gere o ranking de novo com o currículo atualizado para conferir.</p>
        </div>
      </section>

      <section><h5>Antes e depois</h5>
        {result.itens_reescritos.length === 0 && <p className="vh-hint">A IA não devolveu trechos reescritos.</p>}
        {result.itens_reescritos.map((item, i) => {
          const source = items.find(candidate => candidate.id === item.id)
          return <article className="vh-diff" key={i}>
            <h6>{source ? (source.kind === 'termo' ? 'Termo ausente: ' + source.label : source.label) : 'Trecho reescrito'}</h6>
            {item.otimizado
              ? <div className="vh-diff-cols">
                  <div className="vh-before"><small>Antes</small>{item.original || 'Trecho novo: não existia no currículo.'}</div>
                  <div className="vh-after"><small>Depois</small>{item.otimizado}</div>
                </div>
              : <p className="vh-notice">Não incorporado ao currículo, para não inventar fatos.</p>}
            {item.justificativa_ats && <p>{item.justificativa_ats}</p>}
          </article>
        })}
      </section>

      <section><h5>CV completo atualizado</h5>
        <label>Texto limpo para ATS. Você pode editar antes de copiar ou baixar.
          <textarea className="vh-opt-cv" value={finalCv} spellCheck={false} onChange={event => setFinalCv(event.target.value)}/></label>
        {pending > 0 && <p className="vh-notice">{pending === 1 ? 'Há 1 campo entre colchetes' : `Há ${pending} campos entre colchetes`} para preencher com os seus números reais, como [X%] ou [N], antes de enviar o currículo.</p>}
        <div className="vh-actions">
          <button type="button" className="vh-ghost" disabled={!applied.length} onClick={() => copy(applied.map(item => item.otimizado).join('\n\n'), 'Trechos reescritos copiados.')}>Copiar apenas trechos reescritos</button>
          <button type="button" onClick={() => copy(finalCv, 'CV completo copiado.')}>Copiar CV completo atualizado</button>
          <button type="button" onClick={download}>Baixar CV otimizado (.txt)</button>
          <button type="button" className="vh-ghost" onClick={() => onApply(finalCv)}>Usar esta versão no ranking</button>
        </div>
        <p role="status">{note}</p>
      </section>
    </>}
  </div>
}
