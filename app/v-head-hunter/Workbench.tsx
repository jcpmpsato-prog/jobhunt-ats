'use client'
import { useState, type ReactNode } from 'react'
import { generateJson, KeyRejectedError } from './ai'
import { downloadReport } from './report'
import { SectionCard, sectionSchema, sectionText, type SectionData } from './Cards'
import type { StoredSecret } from './useStoredSecret'

export interface Section { id: string; label: string; instruction: string }

interface WorkbenchProps {
  hidden: boolean
  kicker: string
  title: string
  lead: ReactNode
  reportTitle: string
  subtitle: string
  sections: Section[]
  evidence: () => Record<string, string>
  anthropic: StoredSecret
  children: ReactNode
}

export default function Workbench({ hidden, kicker, title, lead, reportTitle, subtitle, sections, evidence, anthropic, children }: WorkbenchProps) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [keyRejected, setKeyRejected] = useState(false)
  const [results, setResults] = useState<{ section: Section; data: SectionData }[]>([])
  const [heading, setHeading] = useState('')
  const missingKey = anthropic.ready && !anthropic.value

  async function run() {
    if (missingKey) return
    setBusy(true); setResults([]); setKeyRejected(false); setHeading(subtitle)
    const done: { section: Section; data: SectionData }[] = []
    try {
      for (const section of sections) {
        setStatus(`Gerando ${done.length + 1} de ${sections.length}: ${section.label}…`)
        try {
          const data = await generateJson<SectionData>(anthropic.value, section.instruction + '\n\nOrganize o resultado em cartões objetivos, cada um com uma ideia central, para exibição visual.', evidence(), sectionSchema)
          done.push({ section, data }); setResults([...done])
        } catch (error) {
          if (error instanceof KeyRejectedError) setKeyRejected(true)
          throw new Error(`Falha em “${section.label}”. ${(error as Error).message}${done.length ? ' As seções anteriores continuam na tela.' : ''}`)
        }
      }
      setStatus('')
    } catch (error) { setStatus((error as Error).message) } finally { setBusy(false) }
  }

  async function download(format: 'pdf' | 'docx') {
    const text = [heading, ...results.map(r => sectionText(r.section.label, r.data))].filter(Boolean).join('\n\n--------------------\n\n')
    try { await downloadReport(format, reportTitle, text) } catch { setStatus('Falha ao exportar. O relatório continua disponível na tela.') }
  }

  return <section className="vh-section" hidden={hidden}>
    <p className="vh-kicker">{kicker}</p><h2>{title}</h2>
    <div className="vh-lead">{lead}</div>
    <form onSubmit={event => { event.preventDefault(); run() }}><fieldset disabled={busy} className="vh-panel">
      {children}
      {missingKey && <p className="vh-notice">Esta atividade usa IA e não está disponível neste navegador.</p>}
      <button disabled={missingKey}>{busy ? 'Gerando…' : 'Gerar análise'}</button>
    </fieldset></form>
    <p role="status">{status}{keyRejected && <> <a href="#configuracoes">Abrir a área do responsável</a></>}</p>
    {results.length > 0 && <article className="vh-report">
      <header><h3>{reportTitle}</h3>{heading && <p>{heading}</p>}</header>
      {results.map((r, i) => <SectionCard key={r.section.id} title={r.section.label} data={r.data} index={i}/>)}
      {!busy && <div className="vh-actions"><button onClick={() => download('pdf')}>Baixar PDF</button><button onClick={() => download('docx')}>Baixar Word</button></div>}
    </article>}
  </section>
}

export function firstLine(text: string) {
  const line = (text.split('\n').find(l => l.trim().length > 3) || '').trim()
  return line.length > 90 ? line.slice(0, 87) + '…' : line
}
