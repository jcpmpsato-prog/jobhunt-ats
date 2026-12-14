'use client'
import { useEffect, useMemo, useState } from 'react'
import { generateJson } from './ai'
import { level, type RankingData } from './Cards'
import { applyEdits, cleanForAts, countBullets, countWords, numberedCv, type EditResult, type LineEdit } from '../../lib/cvText'
import { answerLabel, bankEvidence, sameDuty, type Answer } from '../../lib/profileBank'
import { downloadCv, measureCv } from './cvFile'
import type { AiAccess } from './useAiAccess'
import type { ProfileBank } from './useProfileBank'

/** Um ponto diagnosticado no ranking que o usuário pode mandar reescrever. */
export interface DiagItem { id: string; kind: 'termo' | 'atencao' | 'bloco' | 'pergunta'; label: string; detail: string; excerpt: string }

export function diagnosedItems(data: RankingData): DiagItem[] {
  return [
    ...data.ausentes.map((term, i) => ({ id: 'termo-' + i, kind: 'termo' as const, label: term, detail: 'Palavra-chave da vaga ausente no currículo.', excerpt: '' })),
    ...data.atencao.map((point, i) => ({ id: 'atencao-' + i, kind: 'atencao' as const, label: point.rotulo, detail: point.texto, excerpt: '' })),
    ...data.blocos.map((block, i) => ({ id: 'bloco-' + i, kind: 'bloco' as const, label: block.tipo, detail: block.diagnostico, excerpt: block.trecho })),
  ]
}

const itemTitle = (item: DiagItem) => (item.kind === 'termo' ? 'Termo ausente: ' + item.label : item.kind === 'pergunta' ? 'Atribuição confirmada: ' + item.label : item.label)
const itemType = (item: DiagItem) => (item.kind === 'termo' ? 'palavra-chave ausente' : item.kind === 'atencao' ? 'ponto de atenção' : item.kind === 'pergunta' ? 'atribuição confirmada pelo candidato' : item.label)

interface Optimization { novo_score_estimado: number; alteracoes: LineEdit[] }
interface Outcome { score: number; edit: EditResult; asked: DiagItem[]; missing: DiagItem[] }
interface Fit { pages: number; size: number }
interface Reply { resposta?: Answer; detalhes: string }

async function fitOf(text: string): Promise<Fit | null> {
  try { return await measureCv(text) } catch { return null }
}

/** Aplica a resposta da IA sobre o currículo original e mede o que ficou por atender. */
function settle(raw: Optimization, base: string, asked: DiagItem[], previous: number): Outcome {
  const score = Math.round(Number(raw?.novo_score_estimado))
  const edit = applyEdits(base, Array.isArray(raw?.alteracoes) ? raw.alteracoes : [])
  const served = new Set(edit.applied.reduce<string[]>((ids, change) => ids.concat(change.itens), []))
  return { score: Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : previous, edit, asked, missing: asked.filter(item => !served.has(item.id)) }
}

const optionLabel: Record<Answer, string> = { sim: 'Sim, já fiz', parte: 'Em parte', nao: 'Não' }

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
  bank: ProfileBank
  onApply: (cv: string) => void
}

export default function Optimizer({ items, selected, setSelected, busy, setBusy, ranking, cv, job, ai, bank, onApply }: OptimizerProps) {
  const [status, setStatus] = useState('')
  const [result, setResult] = useState<Outcome | null>(null)
  const [finalCv, setFinalCv] = useState('')
  const [note, setNote] = useState('')
  const [fit, setFit] = useState<Fit | null>(null)
  const [replies, setReplies] = useState<Record<number, Reply>>({})
  const [prefilled, setPrefilled] = useState(false)
  const questions = ranking.perguntas ?? []
  const base = useMemo(() => cleanForAts(cv), [cv])
  const originalBullets = useMemo(() => countBullets(base), [base])
  const originalWords = useMemo(() => countWords(base), [base])
  const originalLines = useMemo(() => base.split('\n').filter(line => line.trim()).length, [base])

  // Respostas que o banco de perfil já tem para estas atribuições entram preenchidas.
  useEffect(() => {
    if (prefilled || !bank.ready) return
    const known: Record<number, Reply> = {}
    questions.forEach((question, i) => {
      const fact = bank.facts.find(saved => sameDuty(saved.atribuicao, question.atribuicao))
      if (fact) known[i] = { resposta: fact.resposta, detalhes: fact.detalhes }
    })
    setReplies(known); setPrefilled(true)
  }, [bank.ready, bank.facts, questions, prefilled])

  // Páginas do arquivo final, recalculadas quando o texto muda.
  useEffect(() => {
    if (!finalCv.trim()) { setFit(null); return }
    let current = true
    const timer = setTimeout(async () => { const measured = await fitOf(finalCv); if (current) setFit(measured) }, 350)
    return () => { current = false; clearTimeout(timer) }
  }, [finalCv])

  function reply(index: number, resposta: Answer) {
    const question = questions[index], previous = replies[index]
    const cleared = previous?.resposta === resposta
    setReplies({ ...replies, [index]: { resposta: cleared ? undefined : resposta, detalhes: previous?.detalhes ?? '' } })
    if (cleared) bank.forgetFact(question.atribuicao)
    else bank.saveFact({ atribuicao: question.atribuicao, resposta, detalhes: previous?.detalhes ?? '', vaga: ranking.titulo })
  }
  function describe(index: number, detalhes: string, save: boolean) {
    const previous = replies[index]
    setReplies({ ...replies, [index]: { resposta: previous?.resposta, detalhes } })
    if (save && previous?.resposta) bank.saveFact({ atribuicao: questions[index].atribuicao, resposta: previous.resposta, detalhes: detalhes.trim(), vaga: ranking.titulo })
  }

  const confirmed: DiagItem[] = questions
    .map((question, i) => ({ id: 'pergunta-' + i, kind: 'pergunta' as const, label: question.atribuicao, detail: question.pergunta, excerpt: '', reply: replies[i] }))
    .filter(item => item.reply?.resposta === 'sim' || item.reply?.resposta === 'parte')
  const answered = questions.map((question, i) => ({ question, reply: replies[i], id: 'pergunta-' + i })).filter(entry => entry.reply?.resposta)
  const count = selected.length + confirmed.length
  const allSelected = items.length > 0 && selected.length === items.length
  const context = bankEvidence(bank, cv)

  async function run() {
    const asked = [...items.filter(item => selected.includes(item.id)), ...confirmed]
    if (!asked.length || busy) return
    setBusy(true); setStatus('Ajustando as linhas do currículo aos pontos selecionados…'); setResult(null); setNote('')
    try {
      const evidence = {
        score_anterior: ranking.nota,
        metricas_anteriores: ranking.metricas,
        itens_selecionados: asked.map(item => ({ id: item.id, tipo: itemType(item), descricao: item.kind === 'termo' || item.kind === 'pergunta' ? item.label : item.detail, trecho_do_curriculo: item.excerpt })),
        ...(answered.length ? { respostas_do_candidato: answered.map(entry => ({ id: entry.id, atribuicao: entry.question.atribuicao, pergunta: entry.question.pergunta, resposta: answerLabel[entry.reply.resposta as Answer], detalhes: entry.reply.detalhes.trim() })) } : {}),
        ...(context ? { banco_de_perfil: context } : {}),
        vaga: job,
        curriculo_numerado: numberedCv(base),
      }
      let best = settle(await generateJson<Optimization>(ai, 'otimizacao', evidence), base, asked, ranking.nota)
      if (best.missing.length || best.edit.rejected.length) {
        // Uma segunda rodada, só quando algum item ficou sem alteração ou uma alteração foi recusada.
        setStatus('Conferindo o resultado: pedindo à IA os itens que ficaram sem alteração…')
        const problems = [
          best.missing.length ? `Itens selecionados sem nenhuma alteração aplicada: ${best.missing.map(item => item.id).join(', ')}. Todos precisam de ao menos uma alteração.` : '',
          best.edit.rejected.length ? 'Alterações recusadas pelo programa: ' + best.edit.rejected.map(refusal => `linha ${refusal.linha} (${refusal.motivo})`).join('; ') + '.' : '',
        ].filter(Boolean).join(' ')
        try {
          const second = settle(await generateJson<Optimization>(ai, 'otimizacao', { ...evidence, correcao_necessaria: problems }), base, asked, ranking.nota)
          const worse = (outcome: Outcome) => outcome.missing.length * 100 + outcome.edit.rejected.length
          if (worse(second) <= worse(best)) best = second
        } catch { /* a primeira resposta continua valendo */ }
      }
      if (!best.edit.applied.length) throw new Error('A IA não devolveu alterações aplicáveis. O seu currículo não foi modificado; tente de novo.')
      setResult(best); setFinalCv(best.edit.text); setStatus('')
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
      const { file, pages, size } = await downloadCv(format, finalCv)
      const layout = pages ? `: ${pages} ${pages === 1 ? 'página' : 'páginas'}, fonte ${String(size).replace('.', ',')}` : ''
      const howToOpen = format === 'docx' ? ' Abra no Word, no LibreOffice ou no Google Docs (no Google Drive: Novo > Upload de arquivo, depois Abrir com > Documentos Google). Se o Windows mostrar o ícone de outro programa, como o ChatGPT, clique com o botão direito no arquivo > Abrir com > Word.' : ''
      setNote(`Arquivo "${file}" baixado${layout}.${howToOpen}`)
    } catch { setNote('Falha ao gerar o arquivo. O texto continua disponível acima para copiar.') }
  }

  const applied = result?.edit.applied ?? []
  const pending = (finalCv.match(/\[[^\[\]\n]{1,20}\]/g) || []).length
  const delta = result ? result.score - ranking.nota : 0
  const bullets = countBullets(finalCv), words = countWords(finalCv)
  const sameBullets = bullets === originalBullets
  const changed = applied.filter(change => change.acao === 'substituir').length, added = applied.length - changed
  const done = result ? result.asked.length - result.missing.length : 0
  const titleOf = (ids: string[]) => { const names = (result?.asked ?? []).filter(item => ids.includes(item.id)).map(itemTitle); return names.length ? names.join(' · ') : 'Ajuste de vocabulário' }

  return <div className="vh-rank vh-opt">
    <h4>Otimização seletiva para ATS</h4>
    <p className="vh-opt-hint">Marque acima os termos ausentes, os pontos de atenção e os blocos que deseja ajustar. O seu currículo é preservado: só as linhas necessárias mudam, para receber as palavras-chave e se alinhar à vaga. Nenhum bullet é removido, unido ou criado, e os números do currículo são mantidos.</p>

    {questions.length > 0 && <section className="vh-ask"><h5>Você já desempenhou estas atribuições?</h5>
      <p className="vh-hint">{ranking.nota < 75 ? 'A nota ficou abaixo da faixa de alta aderência. ' : ''}A vaga pede o que está abaixo e o seu currículo não mostra. Responda o que for verdade: o que você confirmar entra no currículo com as palavras da vaga; o que você negar fica de fora. As respostas ficam guardadas no seu <a href="#perfil">banco de perfil</a>.</p>
      <ol className="vh-questions">{questions.map((question, i) => {
        const current = replies[i]
        return <li key={i}>
          <p><strong>{question.atribuicao}</strong>{question.pergunta}</p>
          <div className="vh-answer" role="group" aria-label={'Resposta: ' + question.atribuicao}>
            {(['sim', 'parte', 'nao'] as Answer[]).map(option => <button type="button" key={option} className="vh-ghost" data-answer={option} aria-pressed={current?.resposta === option} disabled={busy} onClick={() => reply(i, option)}>{optionLabel[option]}</button>)}
          </div>
          {(current?.resposta === 'sim' || current?.resposta === 'parte') && <label>Onde e com que resultado? (opcional)
            <input value={current.detalhes} maxLength={300} disabled={busy} placeholder="Ex.: Banco Alfa, 2021 a 2023, 6 squads" onChange={event => describe(i, event.target.value, false)} onBlur={event => describe(i, event.target.value, true)}/></label>}
        </li>
      })}</ol>
    </section>}

    <div className="vh-opt-bar">
      <button type="button" className="vh-ghost" disabled={busy || !items.length} onClick={() => setSelected(allSelected ? [] : items.map(item => item.id))}>{allSelected ? 'Desmarcar todos' : 'Selecionar todos'}</button>
      <span className="vh-opt-count" aria-live="polite">{count === 0 ? 'Nenhum item selecionado' : count === 1 ? '1 item selecionado' : count + ' itens selecionados'}{confirmed.length > 0 && ` (${confirmed.length === 1 ? '1 atribuição confirmada' : confirmed.length + ' atribuições confirmadas'})`}</span>
      <button type="button" disabled={!count || busy} aria-busy={busy} onClick={run}>{busy && <span className="vh-spinner" aria-hidden="true"/>}{busy ? 'Otimizando…' : 'Otimizar pontos selecionados para ATS'}</button>
    </div>
    {context && <p className="vh-hint vh-bank-note">O banco de perfil entra como fonte de fatos nesta reescrita: {[context.curriculos_anteriores.length ? `${context.curriculos_anteriores.length} ${context.curriculos_anteriores.length === 1 ? 'currículo' : 'currículos'}` : '', context.fatos_confirmados.length ? `${context.fatos_confirmados.length} ${context.fatos_confirmados.length === 1 ? 'resposta' : 'respostas'}` : '', context.anotacoes ? 'anotações' : ''].filter(Boolean).join(', ')}. <a href="#perfil">Ver banco de perfil</a></p>}
    <p role="status">{status}</p>

    {result && <>
      <section><h5>Projeção do novo score ATS</h5>
        <div className="vh-proj">
          <div><small>Score anterior</small><div className={'vh-score vh-score-' + level(ranking.nota).tone}>{ranking.nota}%</div></div>
          <span className="vh-proj-arrow" aria-hidden="true">→</span>
          <div><small>Novo score estimado</small><div className={'vh-score vh-score-' + level(result.score).tone}>{result.score}%</div></div>
          <p><strong>{delta > 0 ? `+${delta} pontos` : delta < 0 ? `${delta} pontos` : 'Sem mudança na nota'}</strong>É uma estimativa da IA, não uma medição. Gere o ranking de novo com o currículo atualizado para conferir.</p>
        </div>
        <ul className="vh-stats">
          <li><strong className={'vh-text-' + (done === result.asked.length ? 'good' : 'mid')}>{done} de {result.asked.length}</strong>Itens atendidos</li>
          <li><strong className="vh-text-good">{changed} de {originalLines}</strong>Linhas ajustadas; as demais ficaram iguais{added > 0 && ` (+${added} ${added === 1 ? 'linha nova' : 'linhas novas'})`}</li>
          <li><strong className={'vh-text-' + (sameBullets ? 'good' : 'low')}>{originalBullets} → {bullets}</strong>Bullets: original → nova versão</li>
          <li><strong className="vh-text-good">{originalWords} → {words}</strong>Palavras: original → nova versão</li>
          <li><strong className={'vh-text-' + (!fit || fit.pages <= 2 ? 'good' : 'low')}>{fit ? fit.pages : '…'}</strong>{fit ? `${fit.pages === 1 ? 'Página' : 'Páginas'} no arquivo, fonte ${String(fit.size).replace('.', ',')}` : 'Páginas no arquivo'}</li>
        </ul>
        {result.missing.length > 0 && <p className="vh-notice">Sem alteração nesta rodada: {result.missing.map(itemTitle).join('; ')}. Clique em otimizar de novo para repetir.</p>}
        {!sameBullets && <p className="vh-notice">O texto abaixo tem {bullets} bullets e o seu currículo original tem {originalBullets}. Confira a edição feita no texto.</p>}
        {fit && fit.pages > 2 && <p className="vh-notice">Com este texto o arquivo passa de 2 páginas, mesmo na menor fonte. A reescrita não corta conteúdo; encurte o texto abaixo se a vaga exigir 2 páginas.</p>}
      </section>

      <section><h5>Antes e depois</h5>
        {applied.map((change, i) => <article className="vh-diff" key={i}>
          <h6>{titleOf(change.itens)}</h6>
          <div className="vh-diff-cols">
            <div className="vh-before"><small>Antes</small>{change.original || 'Linha nova: não existia no currículo.'}</div>
            <div className="vh-after"><small>Depois</small>{change.novo}</div>
          </div>
          {change.justificativa_ats && <p>{change.justificativa_ats}</p>}
        </article>)}
        {result.edit.rejected.length > 0 && <p className="vh-hint">{result.edit.rejected.length === 1 ? '1 alteração sugerida pela IA foi descartada' : `${result.edit.rejected.length} alterações sugeridas pela IA foram descartadas`} para proteger o seu currículo (apagava um número, encurtava o trecho ou apontava uma linha inexistente).</p>}
      </section>

      <section><h5>CV completo atualizado</h5>
        <label>O seu currículo com as linhas ajustadas. Você pode editar antes de copiar ou baixar.
          <textarea className="vh-opt-cv" value={finalCv} spellCheck={false} onChange={event => setFinalCv(event.target.value)}/></label>
        {pending > 0 && <p className="vh-notice">{pending === 1 ? 'Há 1 campo entre colchetes' : `Há ${pending} campos entre colchetes`} para preencher com os seus números reais, como [X%] ou [N], antes de enviar o currículo.</p>}
        <div className="vh-actions">
          <button type="button" disabled={!finalCv.trim()} onClick={() => download('docx')}>Baixar CV em Word</button>
          <button type="button" disabled={!finalCv.trim()} onClick={() => download('pdf')}>Baixar CV em PDF</button>
          <button type="button" className="vh-ghost" disabled={!finalCv.trim()} onClick={() => download('txt')}>Baixar em texto (.txt)</button>
        </div>
        <p className="vh-hint">Os arquivos saem em uma coluna, fonte padrão, sem tabelas, linhas, ícones, cabeçalho ou rodapé. O espaçamento e a fonte são ajustados para o currículo ocupar até 2 páginas, sem cortar conteúdo. Na maioria dos ATS, envie o Word; use o PDF quando a vaga pedir PDF.</p>
        <div className="vh-actions">
          <button type="button" className="vh-ghost" disabled={!applied.length} onClick={() => copy(applied.map(change => change.novo).join('\n\n'), 'Linhas ajustadas copiadas.')}>Copiar apenas as linhas ajustadas</button>
          <button type="button" className="vh-ghost" onClick={() => copy(finalCv, 'CV completo copiado.')}>Copiar CV completo atualizado</button>
          <button type="button" className="vh-ghost" onClick={() => { bank.saveDoc('CV ajustado: ' + ranking.titulo, finalCv); setNote('Versão guardada no banco de perfil.') }}>Guardar no banco de perfil</button>
          <button type="button" className="vh-ghost" onClick={() => onApply(finalCv)}>Usar esta versão no ranking</button>
        </div>
        <p role="status">{note}</p>
      </section>
    </>}
  </div>
}
