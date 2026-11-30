'use client'
import Workbench, { firstLine, type Section } from './Workbench'
import { CvField, JobField, type JobSource } from './Fields'
import type { AiAccess } from './useAiAccess'

interface Props {
  hidden: boolean; ai: AiAccess
  cv: string; setCv: (t: string) => void; job: string; setJob: (t: string) => void; jobSource: JobSource | null
  transcript: string; setTranscript: (t: string) => void
}

export default function Studio({ hidden, ai, cv, setCv, job, setJob, jobSource, transcript, setTranscript }: Props) {
  const sections: Section[] = [
    { id: 'preparacao', label: 'Preparação', task: 'estudio.preparacao' },
  ]
  if (transcript.trim()) sections.push({ id: 'revisao', label: 'Revisão', task: 'estudio.revisao' })
  return <Workbench hidden={hidden} kicker="ENTREVISTAS" title="Estúdio de entrevistas." reportTitle="Estúdio de entrevistas" subtitle={firstLine(job)}
    sections={sections} evidence={() => ({ vaga: job, curriculo: cv, transcricao: transcript })} ai={ai}
    lead={<p>Prepare-se para a próxima entrevista e, depois dela, revise o seu desempenho. A revisão entra no relatório quando houver uma transcrição.</p>}>
    <div className="vh-grid"><CvField cv={cv} setCv={setCv}/><JobField job={job} setJob={setJob} jobSource={jobSource}/></div>
    <label>Transcrição da entrevista (para a revisão)<textarea value={transcript} onChange={event => setTranscript(event.target.value)}/>
      <small>Para transcrever uma gravação, use <a href="#audios">Áudios e transcrições</a>; o texto aparece aqui automaticamente.</small></label>
  </Workbench>
}
