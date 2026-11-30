'use client'
import { useEffect, useMemo, useState } from 'react'
import { generateJson } from './ai'
import { level, type RankingData } from './Cards'
import { bulletOutline, cleanForAts, countBullets, countWords } from '../../lib/cvText'
import { cvFileName, downloadCv, measureCv } from './cvFile'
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
interface Fit { pages: number; size: number }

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

async function fitOf(text: string): Promise<Fit | null> {
  try { return await measureCv(text) } catch { return null }
}

/** O que a resposta deixou de cumprir: item marcado sem reescrita, bullets diferentes do original ou mais de 2 páginas. */
async function review(result: Optimization, chosen: DiagItem[], originalBullets: number) {
  const issues: string[] = []
  const skipped = chosen.filter(item => !result.itens_reescritos.some(done => done.id === item.id && done.otimizado)).map(item => item.id)
  if (skipped.length) issues.push(`Itens selecionados que ficaram sem trecho otimizado: ${skipped.join(', ')}. Todos os itens selecionados devem ser reescritos.`)
  const bullets = countBullets(result.cv_completo_atualizado)
  if (originalBullets > 0 && bullets !== originalBullets) issues.push(`O currículo devolvido tinha ${bullets} bullets e o original tem ${originalBullets}. A quantidade deve ser igual, em cada bloco.`)
  const fit = await fitOf(result.cv_completo_atualizado)
  if (fit && fit.pages > 2) issues.push(`O currículo devolvido tinha ${countWords(result.cv_completo_atualizado)} palavras e passou de 2 páginas. O limite é de 900 palavras.`)
  return issues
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
  const [result, setResult] = useState<Optimization | null>(null)
  const [asked, setAsked] = useState<DiagItem[]>([])
  const [finalCv, setFinalCv] = useState('')
  const [note, setNote] = useState('')
  const [fit, setFit] = useState<Fit | null>(null)
  const count = selected.length
  const allSelected = items.length > 0 && count === items.length
  const originalBullets = useMemo(() => countBullets(cv), [cv])

  // Páginas do arquivo final, recalculadas quando o texto muda.
  useEffect(() => {
    if (!finalCv.trim()) { setFit(null); return }
    let current = true
    const timer = setTimeout(async () => { const measured = await fitOf(finalCv); if (current) setFit(measured) }, 350)
    return () => { current = false; clearTimeout(timer) }
  }, [finalCv])

  async function run() {
    const chosen = items.filter(item => selected.includes(item.id))
    if (!chosen.length || busy) return
    setBusy(true); setStatus('Reescrevendo os pontos selecionados…'); setResult(null); setNote('')
    try {
      const evidence = {
        score_anterior: ranking.nota,
        metricas_anteriores: ranking.metricas,
        itens_selecionados: chosen.map(item => ({ id: item.id, tipo: item.kind === 'termo' ? 'palavra-chave ausente' : item.kind === 'atencao' ? 'ponto de atenção' : item.label, descricao: item.kind === 'termo' ? item.label : item.detail, trecho_do_curriculo: item.excerpt })),
        bullets_no_original: originalBullets,
        estrutura_de_bullets: bulletOutline(cv),
        vaga: job,
        curriculo: cv,
      }
      let best = normalize(await generateJson<Optimization>(ai, 'otimizacao', evidence), ranking.nota)
      const issues = await review(best, chosen, originalBullets)
      if (issues.length) {
        // Uma segunda rodada, só quando a primeira não cumpriu as regras de estrutura.
        setStatus('Conferindo o resultado: ajustando para cobrir todos os itens marcados, manter os bullets do original e caber em 2 páginas…')
        try {
          const second = normalize(await generateJson<Optimization>(ai, 'otimizacao', { ...evidence, correcao_necessaria: issues.join(' ') }), ranking.nota)
          if ((await review(second, chosen, originalBullets)).length <= issues.length) best = second
        } catch { /* a primeira resposta continua valendo */ }
      }
      setAsked(chosen); setResult(best); setFinalCv(best.cv_completo_atualizado); setStatus('')
    } catch (error) {
      setStatus('Falha ao otimizar. ' + (error as Error).message)
    } finally { setBusy(false) }
  }

  async function copy(text: string, done: string) {
    try { await navigator.clipboard.writeText(text); setNote(done) }
    catch { setNote('O navegador bloqueou a cópia. Selecione o texto e copie manualmente.') }
  }

  async function download(format: 'pdf' | 'docx' | 'txt') {
    try {
      const file = await downloadCv(format, finalCv)
      setNote(`Arquivo ${cvFileName}.${format} baixado${file ? `: ${file.pages} ${file.pages === 1 ? 'página' : 'páginas'}, fonte ${String(file.size).replace('.', ',')}` : ''}.`)
    } catch { setNote('Falha ao gerar o arquivo. O texto continua disponível acima para copiar.') }
  }

  const rewriteOf = (id: string) => result?.itens_reescritos.find(item => item.id === id && item.otimizado)
  const applied = result?.itens_reescritos.filter(item => item.otimizado) ?? []
  const extras = applied.filter(item => !asked.some(source => source.id === item.id))
  const done = asked.filter(item => rewriteOf(item.id)).length
  const pending = (finalCv.match(/\[[^\[\]\n]{1,20}\]/g) || []).length
  const delta = result ? result.novo_score_estimado - ranking.nota : 0
  const bullets = countBullets(finalCv), words = countWords(finalCv)
  const sameBullets = originalBullets === 0 || bullets === originalBullets

  return <div className="vh-rank vh-opt">
    <h4>Otimização seletiva para ATS</h4>
    <p className="vh-opt-hint">Marque acima os termos ausentes, os pontos de atenção e os blocos do currículo que deseja reescrever. Todo item marcado é reescrito; o restante do currículo é mantido. A nova versão conserva a quantidade de bullets do original, cabe em 2 páginas e não usa tabelas, colunas nem linhas.</p>
    <div className="vh-opt-bar">
      <button type="button" className="vh-ghost" disabled={busy || !items.length} onClick={() => setSelected(allSelected ? [] : items.map(item => item.id))}>{allSelected ? 'Desmarcar todos' : 'Selecionar todos'}</button>
      <span className="vh-opt-count" aria-live="polite">{count === 0 ? 'Nenhum item selecionado' : count === 1 ? '1 item selecionado' : count + ' itens selecionados'}</span>
      <button type="button" disabled={!count || busy} aria-busy={busy} onClick={run}>{busy && <span className="vh-spinner" aria-hidden="true"/>}{busy ? 'Otimizando…' : 'Otimizar pontos selecionados para ATS'}</button>
    </div>
    <p role="status">{status}</p>

    {result && <>
      <section><h5>Projeção do novo score ATS</h5>
        <div className="vh-proj">
          <div><small>Score anterior</small><div className={'vh-score vh-score-' + level(ranking.nota).tone}>{ranking.nota}%</div></div>
          <span className="vh-proj-arrow" aria-hidden="true">→</span>
          <div><small>Novo score estimado</small><div className={'vh-score vh-score-' + level(result.novo_score_estimado).tone}>{result.novo_score_estimado}%</div></div>
          <p><strong>{delta > 0 ? `+${delta} pontos` : delta < 0 ? `${delta} pontos` : 'Sem mudança na nota'}</strong>É uma estimativa da IA, não uma medição. Gere o ranking de novo com o currículo atualizado para conferir.</p>
        </div>
        <ul className="vh-stats">
          <li><strong className={'vh-text-' + (done === asked.length ? 'good' : 'mid')}>{done} de {asked.length}</strong>Itens marcados reescritos</li>
          <li><strong className={'vh-text-' + (sameBullets ? 'good' : 'low')}>{originalBullets > 0 ? `${originalBullets} → ${bullets}` : bullets}</strong>{originalBullets > 0 ? 'Bullets: original → nova versão' : 'Bullets na nova versão'}</li>
          <li><strong className={'vh-text-' + (words <= 900 ? 'good' : 'mid')}>{words}</strong>Palavras (ideal: até 900)</li>
          <li><strong className={'vh-text-' + (!fit || fit.pages <= 2 ? 'good' : 'low')}>{fit ? fit.pages : '…'}</strong>{fit ? `${fit.pages === 1 ? 'Página' : 'Páginas'} no arquivo, fonte ${String(fit.size).replace('.', ',')}` : 'Páginas no arquivo'}</li>
        </ul>
        {!sameBullets && <p className="vh-notice">A nova versão tem {bullets} bullets e o seu currículo original tem {originalBullets}. Ajuste o texto abaixo ou clique em otimizar de novo para igualar.</p>}
        {fit && fit.pages > 2 && <p className="vh-notice">Com este texto o arquivo passa de 2 páginas, mesmo na menor fonte. Encurte o texto abaixo; o ideal é ficar em até 900 palavras.</p>}
      </section>

      <section><h5>Antes e depois</h5>
        {asked.map(source => {
          const item = rewriteOf(source.id)
          return <article className="vh-diff" key={source.id}>
            <h6>{source.kind === 'termo' ? 'Termo ausente: ' + source.label : source.label}</h6>
            {item
              ? <div className="vh-diff-cols">
                  <div className="vh-before"><small>Antes</small>{item.original || 'Trecho novo: não existia no currículo.'}</div>
                  <div className="vh-after"><small>Depois</small>{item.otimizado}</div>
                </div>
              : <p className="vh-hint">Este trecho não voltou na resposta desta rodada. Clique em otimizar de novo para repetir a reescrita.</p>}
            {item?.justificativa_ats && <p>{item.justificativa_ats}</p>}
          </article>
        })}
        {extras.map((item, i) => <article className="vh-diff" key={'extra-' + i}>
          <h6>Trecho reescrito</h6>
          <div className="vh-diff-cols">
            <div className="vh-before"><small>Antes</small>{item.original || 'Trecho novo: não existia no currículo.'}</div>
            <div className="vh-after"><small>Depois</small>{item.otimizado}</div>
          </div>
          {item.justificativa_ats && <p>{item.justificativa_ats}</p>}
        </article>)}
      </section>

      <section><h5>CV completo atualizado</h5>
        <label>Texto limpo para ATS. Você pode editar antes de copiar ou baixar.
          <textarea className="vh-opt-cv" value={finalCv} spellCheck={false} onChange={event => setFinalCv(event.target.value)}/></label>
        {pending > 0 && <p className="vh-notice">{pending === 1 ? 'Há 1 campo entre colchetes' : `Há ${pending} campos entre colchetes`} para preencher com os seus números reais, como [X%] ou [N], antes de enviar o currículo.</p>}
        <div className="vh-actions">
          <button type="button" disabled={!finalCv.trim()} onClick={() => download('docx')}>Baixar CV em Word</button>
          <button type="button" disabled={!finalCv.trim()} onClick={() => download('pdf')}>Baixar CV em PDF</button>
          <button type="button" className="vh-ghost" disabled={!finalCv.trim()} onClick={() => download('txt')}>Baixar em texto (.txt)</button>
        </div>
        <p className="vh-hint">Os arquivos saem em uma coluna, fonte padrão, sem tabelas, linhas, ícones, cabeçalho ou rodapé, com a fonte ajustada para caber em 2 páginas. Na maioria dos ATS, envie o Word; use o PDF quando a vaga pedir PDF.</p>
        <div className="vh-actions">
          <button type="button" className="vh-ghost" disabled={!applied.length} onClick={() => copy(applied.map(item => item.otimizado).join('\n\n'), 'Trechos reescritos copiados.')}>Copiar apenas trechos reescritos</button>
          <button type="button" className="vh-ghost" onClick={() => copy(finalCv, 'CV completo copiado.')}>Copiar CV completo atualizado</button>
          <button type="button" className="vh-ghost" onClick={() => onApply(finalCv)}>Usar esta versão no ranking</button>
        </div>
        <p role="status">{note}</p>
      </section>
    </>}
  </div>
}
