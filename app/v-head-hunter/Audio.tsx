'use client'
import { useEffect, useState } from 'react'
import Workbench, { firstLine, type Section } from './Workbench'
import { JobField, type JobSource } from './Fields'
import type { AiAccess } from './useAiAccess'
import type { StoredSecret } from './useStoredSecret'

interface Props {
  hidden: boolean; ai: AiAccess; openai: StoredSecret
  job: string; setJob: (t: string) => void; jobSource: JobSource | null
  transcript: string; setTranscript: (t: string) => void
}

export default function Audio({ hidden, ai, openai, job, setJob, jobSource, transcript, setTranscript }: Props) {
  const [recording, setRecording] = useState<File | null>(null)
  const [audioUrl, setAudioUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  useEffect(() => { if (!recording) { setAudioUrl(''); return } const url = URL.createObjectURL(recording); setAudioUrl(url); return () => URL.revokeObjectURL(url) }, [recording])

  async function transcribe() {
    if (!recording || !openai.value) return
    setBusy(true); setStatus('Transcrevendo…')
    try {
      if (recording.size > 25_000_000) throw new Error('Divida a gravação em arquivos de até 25 MB.')
      const data = new FormData()
      data.append('model', 'gpt-4o-transcribe'); data.append('file', recording)
      const res = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + openai.value }, body: data })
      if (res.status === 401) throw new Error('A OpenAI recusou a chave salva (401). Troque a chave na área do responsável ou cole a transcrição abaixo.')
      if (!res.ok) throw new Error('Falha na transcrição (' + res.status + '). Você pode colar a transcrição abaixo.')
      setTranscript((await res.json()).text); setStatus('Confira a transcrição antes de gerar a análise.')
    } catch (error) { setStatus((error as Error).message) } finally { setBusy(false) }
  }

  const sections: Section[] = [
    {
      id: 'nucleo', label: 'Núcleo da Função',
      task: 'audios.nucleo',
    },
    {
      id: 'espectros', label: 'Espectros de Atuação',
      task: 'audios.espectros',
    },
    {
      id: 'framework', label: 'Framework e Diagnóstico',
      task: 'audios.framework',
    },
    {
      id: 'ia', label: 'Evolução AI',
      task: 'audios.ia',
    },
  ]
  return <Workbench hidden={hidden} kicker="ENTREVISTAS" title="Áudios e transcrições." reportTitle="Análise da entrevista" subtitle={firstLine(job)}
    sections={sections} evidence={() => ({ transcricao: transcript, vaga: job })} ai={ai}
    lead={<><p>Envie a gravação autorizada de uma entrevista ou cole a transcrição, e confira o texto antes de gerar. A análise lê a conversa em quatro camadas:</p>
      <ul><li><strong>Núcleo da Função</strong>: o problema central da posição, as entregas esperadas e como o sucesso será medido.</li><li><strong>Espectros de Atuação</strong>: onde a vaga e a sua fala se posicionam entre o operacional e o estratégico, a execução e a liderança, entre outros eixos.</li><li><strong>Framework e Diagnóstico</strong>: os métodos citados na conversa e um diagnóstico estruturado das suas respostas.</li><li><strong>Evolução AI</strong>: como a IA aparece e tende a transformar a função, e como você pode se posicionar.</li></ul></>}>
    <>
      <label>Gravação autorizada · até 25 MB<input type="file" accept="audio/*,video/mp4,video/webm" disabled={busy} onChange={event => { setRecording(event.target.files?.[0] || null); setStatus('') }}/></label>
      {audioUrl && <><audio controls src={audioUrl}/>{openai.value
        ? <button type="button" className="vh-ghost" disabled={busy} onClick={transcribe}>{busy ? 'Transcrevendo…' : 'Enviar à OpenAI e transcrever'}</button>
        : openai.ready && <p className="vh-notice">A transcrição automática não está disponível neste navegador. Cole a transcrição abaixo.</p>}</>}
      {status && <p className="vh-hint" role="status">{status}</p>}
      <label>Transcrição da entrevista<textarea required value={transcript} onChange={event => setTranscript(event.target.value)} style={{ minHeight: 200 }}/></label>
      <JobField job={job} setJob={setJob} jobSource={jobSource} label="Vaga relacionada (opcional)" required={false}/>
    </>
  </Workbench>
}
