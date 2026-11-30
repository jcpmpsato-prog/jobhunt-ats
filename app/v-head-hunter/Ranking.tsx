'use client'
import { useState } from 'react'
import { smartAnalyze } from '../../lib/analyzer'
import { generateJson, KeyRejectedError } from './ai'
import { downloadReport } from './report'
import { RankingCard, rankingText, type RankingData } from './Cards'
import Optimizer, { diagnosedItems } from './Optimizer'
import { AccessCode, CvField, JobField, type JobSource } from './Fields'
import type { AiAccess } from './useAiAccess'

interface Props { hidden: boolean; ai: AiAccess; cv: string; setCv: (t: string) => void; job: string; setJob: (t: string) => void; jobSource: JobSource | null }

function localRanking(cv: string, job: string): RankingData {
  const r = smartAnalyze(cv, job, 'pt')
  return {
    titulo: r.jobTitle, nota: r.score,
    metricas: Object.values(r.metrics).map(m => ({ nome: m.label === 'Termos' ? 'Termos' : m.label, valor: m.val, total: m.total })),
    presentes: r.keywords.present, ausentes: r.keywords.missing,
    atencao: r.alerts.map(a => ({ rotulo: a.num, texto: a.text })),
    blocos: [],
  }
}

export default function Ranking({ hidden, ai, cv, setCv, job, setJob, jobSource }: Props) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [keyRejected, setKeyRejected] = useState(false)
  // O resultado guarda o currículo e a vaga analisados, para a otimização usar os mesmos textos do diagnóstico.
  const [result, setResult] = useState<{ data: RankingData; local: boolean; cv: string; job: string; run: number } | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [optimizing, setOptimizing] = useState(false)

  async function run() {
    setBusy(true); setStatus(''); setKeyRejected(false); setResult(null); setSelected([])
    const analysed = { cv, job, run: Date.now() }
    try {
      if (ai.mode === 'none' || ai.locked) { setResult({ data: localRanking(cv, job), local: true, ...analysed }); return }
      setStatus('Gerando ranking…')
      const data = await generateJson<RankingData>(ai, 'ranking', { vaga: job, curriculo: cv })
      setResult({ data: { ...data, blocos: data.blocos ?? [] }, local: false, ...analysed }); setStatus('')
    } catch (error) {
      if (error instanceof KeyRejectedError) setKeyRejected(true)
      setStatus('Falha ao gerar o ranking. ' + (error as Error).message)
    } finally { setBusy(false) }
  }

  function applyOptimized(text: string) {
    setCv(text); setResult(null); setSelected([])
    setStatus('Currículo revisado atualizado com a versão otimizada. Gere o ranking de novo para conferir a nota.')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  async function download(format: 'pdf' | 'docx') {
    if (!result) return
    try { await downloadReport(format, 'Ranking CV × JD', rankingText(result.data)) } catch { setStatus('Falha ao exportar. O ranking continua disponível na tela.') }
  }

  return <section className="vh-section" hidden={hidden}>
    <p className="vh-kicker">CANDIDATURAS</p><h2>Ranking CV × JD.</h2>
    <div className="vh-lead"><p>Compare seu currículo com a descrição da vaga (Job Description) e veja as métricas de aderência, os termos presentes e ausentes e os pontos de atenção. Depois, marque o que deseja corrigir e peça a reescrita otimizada para ATS.</p></div>
    <form onSubmit={event => { event.preventDefault(); run() }}><fieldset disabled={busy || optimizing} className="vh-panel">
      <div className="vh-grid"><CvField cv={cv} setCv={setCv}/><JobField job={job} setJob={setJob} jobSource={jobSource}/></div>
      <AccessCode ai={ai}/>
      <button disabled={!ai.ready}>{busy ? 'Gerando…' : 'Gerar ranking'}</button>
    </fieldset></form>
    <p role="status">{status}{keyRejected && <> <a href="#configuracoes">Abrir a área do responsável</a></>}</p>
    {result && <article className="vh-report">
      <header><h3>Ranking CV × JD</h3></header>
      <RankingCard data={result.data} local={result.local} picker={result.local ? undefined : { selected, disabled: optimizing, toggle: id => setSelected(selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id]) }}/>
      <div className="vh-actions"><button onClick={() => download('pdf')}>Baixar PDF</button><button onClick={() => download('docx')}>Baixar Word</button></div>
      {result.local
        ? <p className="vh-notice">{ai.locked ? 'Informe o código de acesso acima e gere o ranking de novo para liberar a reescrita guiada por ATS.' : 'A reescrita guiada por ATS usa IA, que ainda não foi ativada neste site.'}</p>
        : <Optimizer key={result.run} items={diagnosedItems(result.data)} selected={selected} setSelected={setSelected} busy={optimizing} setBusy={setOptimizing}
            ranking={result.data} cv={result.cv} job={result.job} ai={ai} onApply={applyOptimized}/>}
    </article>}
  </section>
}
