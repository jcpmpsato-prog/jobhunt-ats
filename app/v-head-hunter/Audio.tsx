'use client'
import Workbench, { firstLine, type Section } from './Workbench'
import { JobField, type JobSource } from './Fields'
import type { AiAccess } from './useAiAccess'

interface Props {
  hidden: boolean; ai: AiAccess
  job: string; setJob: (t: string) => void; jobSource: JobSource | null
  transcript: string; setTranscript: (t: string) => void
}

export default function Audio({ hidden, ai, job, setJob, jobSource, transcript, setTranscript }: Props) {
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
    lead={<><p>Cole a transcrição da gravação de uma entrevista e confira o texto antes de gerar. A análise lê a conversa em quatro camadas:</p>
      <ul><li><strong>Núcleo da Função</strong>: o problema central da posição, as entregas esperadas e como o sucesso será medido.</li><li><strong>Espectros de Atuação</strong>: onde a vaga e a sua fala se posicionam entre o operacional e o estratégico, a execução e a liderança, entre outros eixos.</li><li><strong>Framework e Diagnóstico</strong>: os métodos citados na conversa e um diagnóstico estruturado das suas respostas.</li><li><strong>Evolução AI</strong>: como a IA aparece e tende a transformar a função, e como você pode se posicionar.</li></ul></>}>
    <>
      <label>Transcrição da entrevista<textarea required value={transcript} onChange={event => setTranscript(event.target.value)} style={{ minHeight: 200 }}/></label>
      <JobField job={job} setJob={setJob} jobSource={jobSource} label="Vaga relacionada (opcional)" required={false}/>
    </>
  </Workbench>
}
