'use client'
import { useState } from 'react'
import { smartAnalyze } from '../../lib/analyzer'
import { generateJson, KeyRejectedError } from './ai'
import { downloadReport } from './report'
import { RankingCard, rankingSchema, rankingText, type RankingData } from './Cards'
import { CvField, JobField, type JobSource } from './Fields'
import type { StoredSecret } from './useStoredSecret'

interface Props { hidden: boolean; anthropic: StoredSecret; cv: string; setCv: (t: string) => void; job: string; setJob: (t: string) => void; jobSource: JobSource | null }

const instruction = 'Compare o currículo com a vaga e produza o ranking de aderência. Métricas: Requisitos (até 40 pontos: cobertura dos requisitos centrais), Experiência (até 30: maturidade e senioridade alinhadas), Termos (até 20: vocabulário do currículo alinhado à vaga, como um ATS leria) e Formação (até 10: formação e certificações pertinentes). A nota é a soma das quatro. Liste os termos presentes e ausentes usando os nomes da vaga. Em pontos de atenção, aponte o que pode reprovar o currículo na triagem ATS ou humana (lacunas obrigatórias, senioridade, datas, resultados sem números, nomenclatura diferente da vaga), em ordem de gravidade, com a correção de cada um.'

function localRanking(cv: string, job: string): RankingData {
  const r = smartAnalyze(cv, job, 'pt')
  return {
    titulo: r.jobTitle, nota: r.score,
    metricas: Object.values(r.metrics).map(m => ({ nome: m.label === 'Termos' ? 'Termos' : m.label, valor: m.val, total: m.total })),
    presentes: r.keywords.present, ausentes: r.keywords.missing,
    atencao: r.alerts.map(a => ({ rotulo: a.num, texto: a.text })),
  }
}

export default function Ranking({ hidden, anthropic, cv, setCv, job, setJob, jobSource }: Props) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [keyRejected, setKeyRejected] = useState(false)
  const [result, setResult] = useState<{ data: RankingData; local: boolean } | null>(null)

  async function run() {
    setBusy(true); setStatus(''); setKeyRejected(false); setResult(null)
    try {
      if (!anthropic.value) { setResult({ data: localRanking(cv, job), local: true }); return }
      setStatus('Gerando ranking…')
      const data = await generateJson<RankingData>(anthropic.value, instruction, { vaga: job, curriculo: cv }, rankingSchema)
      setResult({ data, local: false }); setStatus('')
    } catch (error) {
      if (error instanceof KeyRejectedError) setKeyRejected(true)
      setStatus('Falha ao gerar o ranking. ' + (error as Error).message)
    } finally { setBusy(false) }
  }

  async function download(format: 'pdf' | 'docx') {
    if (!result) return
    try { await downloadReport(format, 'Ranking CV × JD', rankingText(result.data)) } catch { setStatus('Falha ao exportar. O ranking continua disponível na tela.') }
  }

  return <section className="vh-section" hidden={hidden}>
    <p className="vh-kicker">CANDIDATURAS</p><h2>Ranking CV × JD.</h2>
    <div className="vh-lead"><p>Compare seu currículo com a descrição da vaga (Job Description) e veja as métricas de aderência, os termos presentes e ausentes e os pontos de atenção.</p></div>
    <form onSubmit={event => { event.preventDefault(); run() }}><fieldset disabled={busy} className="vh-panel">
      <div className="vh-grid"><CvField cv={cv} setCv={setCv}/><JobField job={job} setJob={setJob} jobSource={jobSource}/></div>
      <button>{busy ? 'Gerando…' : 'Gerar ranking'}</button>
    </fieldset></form>
    <p role="status">{status}{keyRejected && <> <a href="#configuracoes">Abrir a área do responsável</a></>}</p>
    {result && <article className="vh-report">
      <header><h3>Ranking CV × JD</h3></header>
      <RankingCard data={result.data} local={result.local}/>
      <div className="vh-actions"><button onClick={() => download('pdf')}>Baixar PDF</button><button onClick={() => download('docx')}>Baixar Word</button></div>
    </article>}
  </section>
}
