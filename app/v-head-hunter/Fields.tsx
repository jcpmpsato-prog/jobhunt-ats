'use client'
import { useState } from 'react'
import { extractText } from '../../lib/fileExtraction'
import type { AiAccess } from './useAiAccess'

export interface JobSource { title: string; url: string }

/** Campo do código de acesso, mostrado só quando o servidor exige um e ele ainda não foi informado. */
export function AccessCode({ ai }: { ai: AiAccess }) {
  const [draft, setDraft] = useState('')
  if (!ai.locked) return null
  const save = () => { if (draft.trim()) { ai.code.save(draft); setDraft('') } }
  return <div className="vh-notice vh-code">
    <label>Código de acesso às análises com IA
      <input type="password" value={draft} autoComplete="off" onChange={event => setDraft(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); save() } }}/></label>
    <button type="button" className="vh-ghost" disabled={!draft.trim()} onClick={save}>Liberar</button>
    <p>Peça o código ao responsável pelo site. Ele fica salvo neste navegador.</p>
  </div>
}

export function CvField({ cv, setCv, required = true }: { cv: string; setCv: (text: string) => void; required?: boolean }) {
  const [reading, setReading] = useState(false)
  const [notice, setNotice] = useState('')
  return <div>
    <label>Importar currículo<input type="file" accept=".pdf,.docx,.txt" disabled={reading} onChange={async event => {
      const file = event.target.files?.[0]; if (!file) return
      setReading(true); setNotice('Lendo currículo…')
      try {
        let pages = ''
        const text = await extractText(file, ({ unreadablePages, ocrPages }) => {
          pages = [ocrPages.length ? 'OCR nas páginas ' + ocrPages.join(', ') : '', unreadablePages.length ? 'Confira páginas sem texto: ' + unreadablePages.join(', ') : ''].filter(Boolean).join('. ')
        })
        setCv(text); setNotice(pages)
      } catch (error) { setNotice((error as Error).message) } finally { setReading(false) }
    }}/></label>
    {notice && <p className="vh-hint" role="status">{notice}</p>}
    <label>Currículo revisado<textarea required={required} value={cv} onChange={event => setCv(event.target.value)}/></label>
    <p className="vh-hint">O currículo fica disponível nas demais atividades enquanto a página estiver aberta.</p>
  </div>
}

export function JobField({ job, setJob, jobSource, label = 'Descrição completa da vaga', required = true, tall = false, placeholder }: {
  job: string; setJob: (text: string) => void; jobSource: JobSource | null; label?: string; required?: boolean; tall?: boolean; placeholder?: string
}) {
  return <div>
    <label>{label}<textarea required={required} value={job} onChange={event => setJob(event.target.value)} placeholder={placeholder} style={tall ? { minHeight: 260 } : undefined}/></label>
    {jobSource && <p className="vh-hint">Vaga trazida do Radar: {jobSource.title}. {!job.trim() && 'Ela veio sem descrição completa; abra o anúncio e cole o texto acima. '}<a href={jobSource.url} target="_blank" rel="noreferrer">Ver anúncio ↗</a></p>}
  </div>
}
