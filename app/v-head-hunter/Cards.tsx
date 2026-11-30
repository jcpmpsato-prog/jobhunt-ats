'use client'
import type React from 'react'

export interface Indicator { rotulo: string; valor: number; leitura: string }
export interface SectionData {
  etiqueta: string
  /** A conclusão em uma frase. */
  resumo: string
  indicadores: Indicator[]
  cartoes: { titulo: string; texto: string; itens: string[]; destaques: string[] }[]
  proximo_passo: string
}
export interface RankingData {
  titulo: string; resumo: string; nota: number
  metricas: { nome: string; valor: number; total: number }[]
  pontos_fortes: string[]
  presentes: string[]; ausentes: string[]
  atencao: { rotulo: string; texto: string }[]
  blocos: { tipo: string; trecho: string; diagnostico: string }[]
  /** Atribuições da vaga que o currículo não comprova, perguntadas ao candidato. */
  perguntas: { atribuicao: string; pergunta: string }[]
}
/** Seleção de itens diagnosticados para a reescrita guiada por ATS. */
export interface Picker { selected: string[]; toggle: (id: string) => void; disabled: boolean }

export const tones = ['blue', 'green', 'purple', 'orange']
export const percent = (value: number) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)))

export function SectionCard({ title, data, index }: { title: string; data: SectionData; index: number }) {
  const indicators = data.indicadores ?? []
  return <section className={'vh-rsec vh-tone-' + tones[index % tones.length]}>
    <header><h4>{title}</h4>{data.etiqueta && <span className="vh-pill">{data.etiqueta}</span>}</header>
    {data.resumo && <p className="vh-rlead">{data.resumo}</p>}
    {indicators.length > 0 && <div className="vh-meters">{indicators.map((meter, i) => {
      const value = percent(meter.valor)
      return <div key={i} className="vh-meter">
        <div><strong>{meter.rotulo}</strong><span>{value}<small>/100</small></span></div>
        <div className="vh-track" role="img" aria-label={`${meter.rotulo}: ${value} de 100`}><i style={{ width: value + '%' }}/></div>
        {meter.leitura && <em>{meter.leitura}</em>}
      </div>
    })}</div>}
    <div className="vh-rgrid">
      {data.cartoes.map((card, i) => <article key={i} className="vh-rcard">
        <h5>{card.titulo}</h5>
        {card.texto && <p>{card.texto}</p>}
        {card.itens.length > 0 && <ul>{card.itens.map((item, j) => <li key={j}>{item}</li>)}</ul>}
        {card.destaques.length > 0 && <div className="vh-chips">{card.destaques.map((chip, j) => <span key={j}>{chip}</span>)}</div>}
      </article>)}
    </div>
    {data.proximo_passo && <p className="vh-next"><strong>Próximo passo</strong>{data.proximo_passo}</p>}
  </section>
}

export function level(score: number) {
  return score >= 75 ? { label: 'Alta aderência', tone: 'good' } : score >= 50 ? { label: 'Média aderência', tone: 'mid' } : { label: 'Baixa aderência', tone: 'low' }
}

/** Quanto falta para a próxima faixa de aderência: a meta que o candidato enxerga logo abaixo da nota. */
export function nextGoal(score: number) {
  if (score >= 75) return 'Você já está na faixa de alta aderência.'
  const target = score >= 50 ? 75 : 50
  const gap = target - score
  return `${gap === 1 ? 'Falta 1 ponto' : `Faltam ${gap} pontos`} para a faixa de ${target === 75 ? 'alta' : 'média'} aderência.`
}

/** Números de leitura rápida do ranking. */
export function rankingStats(data: RankingData) {
  const terms = data.presentes.length + data.ausentes.length
  return [
    { label: 'Termos da vaga no currículo', value: terms ? `${data.presentes.length} de ${terms}` : '0', tone: 'good' },
    { label: 'Termos para incluir', value: String(data.ausentes.length), tone: data.ausentes.length ? 'low' : 'good' },
    { label: 'Ajustes sugeridos', value: String(data.atencao.length), tone: data.atencao.length ? 'mid' : 'good' },
    { label: 'Pontos fortes', value: String((data.pontos_fortes ?? []).length), tone: 'good' },
  ]
}

function Pick({ id, kind, picker, className, children }: { id: string; kind: string; picker: Picker; className: string; children: React.ReactNode }) {
  return <label className={className}>
    <input type="checkbox" data-item={id} data-kind={kind} checked={picker.selected.includes(id)} disabled={picker.disabled} onChange={() => picker.toggle(id)}/>
    <span>{children}</span>
  </label>
}

export function RankingCard({ data, local, picker }: { data: RankingData; local: boolean; picker?: Picker }) {
  const fit = level(data.nota)
  const strengths = data.pontos_fortes ?? []
  return <div className="vh-rank">
    <h4>{data.titulo}</h4>
    <div className="vh-rank-score">
      <div className={'vh-score vh-score-' + fit.tone}>{data.nota}%</div>
      <div><p>Compatibilidade</p><strong className={'vh-text-' + fit.tone}>{fit.label}</strong>
        {data.resumo && <span className="vh-rank-lead">{data.resumo}</span>}
        <span className="vh-rank-goal">{nextGoal(data.nota)}</span>
        {local && <small>Calculada por regras locais</small>}</div>
    </div>
    <ul className="vh-stats">{rankingStats(data).map(stat => <li key={stat.label}><strong className={'vh-text-' + stat.tone}>{stat.value}</strong>{stat.label}</li>)}</ul>
    <section><h5>Métricas de aderência</h5>
      <div className="vh-bars">{data.metricas.map(m => {
        const pct = m.total ? Math.round((m.valor / m.total) * 100) : 0
        const tone = level(pct).tone
        return <div key={m.nome} className="vh-bar">
          <div><strong>{m.nome}</strong><span className={'vh-text-' + tone}>{m.valor}/{m.total} ({pct}%)</span></div>
          <div className="vh-track"><i className={'vh-fill-' + tone} style={{ width: Math.min(100, pct) + '%' }}/></div>
        </div>
      })}</div>
    </section>
    {strengths.length > 0 && <section><h5 className="vh-text-good">O que já joga a seu favor</h5>
      <ul className="vh-strengths">{strengths.map((point, i) => <li key={i}>{point}</li>)}</ul>
    </section>}
    <section><h5>Termos presentes</h5>
      <div className="vh-chips vh-chips-good">{data.presentes.length ? data.presentes.map(t => <span key={t}>{t}</span>) : <em>Nenhum termo identificado</em>}</div>
      <h5>Termos ausentes</h5>
      <div className="vh-chips vh-chips-low">{data.ausentes.length ? data.ausentes.map((t, i) => picker
        ? <Pick key={i} id={'termo-' + i} kind="termo" picker={picker} className="vh-pick-chip">{t}</Pick>
        : <span key={i}>{t}</span>) : <em>Nenhum termo ausente</em>}</div>
    </section>
    <section><h5 className="vh-text-low">Pontos de atenção</h5>
      {picker
        ? <ul className="vh-picks">{data.atencao.map((a, i) => <li key={i}><Pick id={'atencao-' + i} kind="atencao" picker={picker} className="vh-pick"><strong>{a.rotulo}</strong>{a.texto}</Pick></li>)}</ul>
        : <dl className="vh-alerts">{data.atencao.map((a, i) => <div key={i}><dt>{a.rotulo}</dt><dd>{a.texto}</dd></div>)}</dl>}
    </section>
    {picker && data.blocos.length > 0 && <section><h5>Blocos do currículo para reescrever</h5>
      <ul className="vh-picks">{data.blocos.map((b, i) => <li key={i}><Pick id={'bloco-' + i} kind="bloco" picker={picker} className="vh-pick"><strong>{b.tipo}</strong>{b.diagnostico}<q>{b.trecho}</q></Pick></li>)}</ul>
    </section>}
  </div>
}
