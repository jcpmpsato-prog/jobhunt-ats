'use client'
import Workbench, { firstLine, type Section } from './Workbench'
import { JobField, type JobSource } from './Fields'
import type { StoredSecret } from './useStoredSecret'

interface Props { hidden: boolean; anthropic: StoredSecret; job: string; setJob: (t: string) => void; jobSource: JobSource | null }

export default function ReverseJD({ hidden, anthropic, job, setJob, jobSource }: Props) {
  const sections: Section[] = [
    {
      id: 'pesos', label: 'Mapa de Pesos ATS',
      instruction: 'Mapa de Pesos ATS. Extraia de 10 a 15 palavras-chave críticas da vaga e separe-as em três grupos: Must-Have (requisitos eliminatórios), Verbos de Ação (os verbos que descrevem as entregas) e Diferenciais. Para cada termo, indique o peso estimado (alto, médio ou baixo), o trecho da vaga que o sustenta e as variações de nomenclatura que um ATS provavelmente aceita.',
    },
    {
      id: 'dor', label: 'Diagnóstico da Dor do Gestor',
      instruction: 'Diagnóstico da Dor do Gestor. Leia as entrelinhas da vaga e identifique o problema real que motivou a abertura da posição: o que provavelmente está quebrado, atrasado ou em risco, o que a empresa pode ter tentado antes e por que a contratação é necessária agora. Sustente cada hipótese com sinais do texto e indique o grau de confiança.',
    },
    {
      id: 'scorecard', label: 'Scorecard Oculto',
      instruction: 'Scorecard Oculto. Defina os 3 ou 4 critérios exatos que os entrevistadores provavelmente vão pontuar nas fases técnica e executiva. Para cada critério, descreva uma resposta forte e uma fraca, a evidência que o candidato deve levar e o trecho da vaga que justifica o critério.',
    },
    {
      id: 'armadilhas', label: 'Armadilhas e Red Flags',
      instruction: 'Armadilhas e Red Flags. Liste o que pode eliminar um perfil sênior na triagem ou na primeira entrevista para esta vaga: requisitos implícitos, sinais de sobrequalificação ou subqualificação, armadilhas de expectativa de escopo ou remuneração, termos ausentes que derrubam no ATS e comportamentos que o texto sugere evitar. Para cada item, explique o motivo e como contornar.',
    },
  ]
  return <Workbench hidden={hidden} kicker="VAGAS" title="Engenharia reversa da vaga." reportTitle="Engenharia reversa da vaga" subtitle={firstLine(job)}
    sections={sections} evidence={() => ({ vaga: job })} anthropic={anthropic}
    lead={<><p>Cole o texto completo de um Job Description real, incluindo título, descrição da empresa, responsabilidades e requisitos. A partir dele, a vaga é decomposta em quatro camadas:</p>
      <ul><li><strong>Mapa de Pesos ATS</strong>: as 10 a 15 palavras-chave críticas, separadas em Must-Have, Verbos de Ação e Diferenciais.</li><li><strong>Diagnóstico da Dor do Gestor</strong>: o problema real que motivou a abertura da cadeira, nas entrelinhas do texto.</li><li><strong>Scorecard Oculto</strong>: os 3 ou 4 critérios exatos que os entrevistadores vão pontuar nas fases técnica e executiva.</li><li><strong>Armadilhas e Red Flags</strong>: o que pode eliminar um perfil sênior na triagem ou na primeira entrevista.</li></ul></>}>
    <JobField job={job} setJob={setJob} jobSource={jobSource} label="Texto completo do Job Description" tall
      placeholder="Título da vaga, descrição da empresa, responsabilidades e requisitos"/>
  </Workbench>
}
