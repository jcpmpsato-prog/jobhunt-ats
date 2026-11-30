'use client'
import Workbench, { firstLine, type Section } from './Workbench'
import { JobField, type JobSource } from './Fields'
import type { AiAccess } from './useAiAccess'

interface Props { hidden: boolean; ai: AiAccess; job: string; setJob: (t: string) => void; jobSource: JobSource | null }

export default function ReverseJD({ hidden, ai, job, setJob, jobSource }: Props) {
  const sections: Section[] = [
    {
      id: 'pesos', label: 'Mapa de Pesos ATS',
      task: 'engenharia.pesos',
    },
    {
      id: 'dor', label: 'Diagnóstico da Dor do Gestor',
      task: 'engenharia.dor',
    },
    {
      id: 'scorecard', label: 'Scorecard Oculto',
      task: 'engenharia.scorecard',
    },
    {
      id: 'armadilhas', label: 'Armadilhas e Red Flags',
      task: 'engenharia.armadilhas',
    },
  ]
  return <Workbench hidden={hidden} kicker="VAGAS" title="Engenharia reversa da vaga." reportTitle="Engenharia reversa da vaga" subtitle={firstLine(job)}
    sections={sections} evidence={() => ({ vaga: job })} ai={ai}
    lead={<><p>Cole o texto completo de um Job Description real, incluindo título, descrição da empresa, responsabilidades e requisitos. A partir dele, a vaga é decomposta em quatro camadas:</p>
      <ul><li><strong>Mapa de Pesos ATS</strong>: as 10 a 15 palavras-chave críticas, separadas em Must-Have, Verbos de Ação e Diferenciais.</li><li><strong>Diagnóstico da Dor do Gestor</strong>: o problema real que motivou a abertura da cadeira, nas entrelinhas do texto.</li><li><strong>Scorecard Oculto</strong>: os 3 ou 4 critérios exatos que os entrevistadores vão pontuar nas fases técnica e executiva.</li><li><strong>Armadilhas e Red Flags</strong>: o que pode eliminar um perfil sênior na triagem ou na primeira entrevista.</li></ul></>}>
    <JobField job={job} setJob={setJob} jobSource={jobSource} label="Texto completo do Job Description" tall
      placeholder="Título da vaga, descrição da empresa, responsabilidades e requisitos"/>
  </Workbench>
}
