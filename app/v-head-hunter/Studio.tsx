'use client'
import Workbench, { firstLine, type Section } from './Workbench'
import { CvField, JobField, type JobSource } from './Fields'
import type { StoredSecret } from './useStoredSecret'

interface Props {
  hidden: boolean; anthropic: StoredSecret
  cv: string; setCv: (t: string) => void; job: string; setJob: (t: string) => void; jobSource: JobSource | null
  transcript: string; setTranscript: (t: string) => void
}

export default function Studio({ hidden, anthropic, cv, setCv, job, setJob, jobSource, transcript, setTranscript }: Props) {
  const sections: Section[] = [
    { id: 'preparacao', label: 'Preparação', instruction: 'Preparação para entrevista. Prepare as perguntas mais prováveis sobre a vaga e roteiros STAR (situação, tarefa, ação, resultado) ancorados em fatos do currículo. Indique quais resultados o candidato ainda precisa preencher com números.' },
  ]
  if (transcript.trim()) sections.push({ id: 'revisao', label: 'Revisão', instruction: 'Revisão da entrevista. Avalie apenas a fala atribuível ao candidato na transcrição. Cite trechos, indique acertos, lacunas e uma reformulação para cada resposta relevante. Preserve marcações de tempo quando fornecidas.' })
  return <Workbench hidden={hidden} kicker="ENTREVISTAS" title="Estúdio de entrevistas." reportTitle="Estúdio de entrevistas" subtitle={firstLine(job)}
    sections={sections} evidence={() => ({ vaga: job, curriculo: cv, transcricao: transcript })} anthropic={anthropic}
    lead={<p>Prepare-se para a próxima entrevista e, depois dela, revise o seu desempenho. A revisão entra no relatório quando houver uma transcrição.</p>}>
    <div className="vh-grid"><CvField cv={cv} setCv={setCv}/><JobField job={job} setJob={setJob} jobSource={jobSource}/></div>
    <label>Transcrição da entrevista (para a revisão)<textarea value={transcript} onChange={event => setTranscript(event.target.value)}/>
      <small>Para transcrever uma gravação, use <a href="#audios">Áudios e transcrições</a>; o texto aparece aqui automaticamente.</small></label>
  </Workbench>
}
