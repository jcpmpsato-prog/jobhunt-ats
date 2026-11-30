'use client'

export interface SectionData { etiqueta: string; cartoes: { titulo: string; texto: string; itens: string[]; destaques: string[] }[]; citacao: string }
export interface RankingData { titulo: string; nota: number; metricas: { nome: string; valor: number; total: number }[]; presentes: string[]; ausentes: string[]; atencao: { rotulo: string; texto: string }[] }

export const sectionSchema = {
  type: 'object',
  properties: {
    etiqueta: { type: 'string', description: 'Rótulo curto de uma ou duas palavras que classifica a seção, como Diferenciação, Níveis, Técnico ou Inovação.' },
    cartoes: {
      type: 'array',
      description: 'De 2 a 6 cartões, cada um com uma ideia central.',
      items: {
        type: 'object',
        properties: {
          titulo: { type: 'string', description: 'Título curto do cartão.' },
          texto: { type: 'string', description: 'Explicação objetiva, até 90 palavras. Pode ficar vazio se houver itens.' },
          itens: { type: 'array', items: { type: 'string' }, description: 'Até 5 tópicos curtos. Pode ficar vazio.' },
          destaques: { type: 'array', items: { type: 'string' }, description: 'Até 4 termos-chave curtos para destacar, como métricas ou nomes de frameworks. Pode ficar vazio.' },
        },
        required: ['titulo', 'texto', 'itens', 'destaques'],
        additionalProperties: false,
      },
    },
    citacao: { type: 'string', description: 'Uma frase-síntese marcante sobre a seção, ou vazio.' },
  },
  required: ['etiqueta', 'cartoes', 'citacao'],
  additionalProperties: false,
}

export const rankingSchema = {
  type: 'object',
  properties: {
    titulo: { type: 'string', description: 'Título da vaga.' },
    nota: { type: 'integer', description: 'Soma das quatro métricas, de 0 a 100.' },
    metricas: {
      type: 'array',
      description: 'Exatamente quatro métricas, nesta ordem: Requisitos (total 40), Experiência (total 30), Termos (total 20), Formação (total 10).',
      items: {
        type: 'object',
        properties: { nome: { type: 'string', enum: ['Requisitos', 'Experiência', 'Termos', 'Formação'] }, valor: { type: 'integer' }, total: { type: 'integer' } },
        required: ['nome', 'valor', 'total'],
        additionalProperties: false,
      },
    },
    presentes: { type: 'array', items: { type: 'string' }, description: 'Termos e competências da vaga encontrados no currículo.' },
    ausentes: { type: 'array', items: { type: 'string' }, description: 'Termos e competências da vaga sem evidência no currículo.' },
    atencao: {
      type: 'array',
      description: 'Pontos de atenção em ordem de gravidade.',
      items: {
        type: 'object',
        properties: { rotulo: { type: 'string', description: 'Ex. FALHA 01, RISCO 02 ou OBSERVAÇÃO.' }, texto: { type: 'string', description: 'O problema e como corrigir, até 50 palavras.' } },
        required: ['rotulo', 'texto'],
        additionalProperties: false,
      },
    },
  },
  required: ['titulo', 'nota', 'metricas', 'presentes', 'ausentes', 'atencao'],
  additionalProperties: false,
}

const tones = ['blue', 'green', 'purple', 'orange']

export function SectionCard({ title, data, index }: { title: string; data: SectionData; index: number }) {
  return <section className={'vh-rsec vh-tone-' + tones[index % tones.length]}>
    <header><h4>{title}</h4>{data.etiqueta && <span className="vh-pill">{data.etiqueta}</span>}</header>
    <div className="vh-rgrid">
      {data.cartoes.map((card, i) => <article key={i} className="vh-rcard">
        <h5>{card.titulo}</h5>
        {card.texto && <p>{card.texto}</p>}
        {card.itens.length > 0 && <ul>{card.itens.map((item, j) => <li key={j}>{item}</li>)}</ul>}
        {card.destaques.length > 0 && <div className="vh-chips">{card.destaques.map((chip, j) => <span key={j}>{chip}</span>)}</div>}
      </article>)}
    </div>
    {data.citacao && <blockquote>{data.citacao}</blockquote>}
  </section>
}

export function level(score: number) {
  return score >= 75 ? { label: 'Alta aderência', tone: 'good' } : score >= 50 ? { label: 'Média aderência', tone: 'mid' } : { label: 'Baixa aderência', tone: 'low' }
}

export function RankingCard({ data, local }: { data: RankingData; local: boolean }) {
  const fit = level(data.nota)
  return <div className="vh-rank">
    <h4>{data.titulo}</h4>
    <div className="vh-rank-score">
      <div className={'vh-score vh-score-' + fit.tone}>{data.nota}%</div>
      <div><p>Compatibilidade</p><strong className={'vh-text-' + fit.tone}>{fit.label}</strong>{local && <small>Calculada por regras locais</small>}</div>
    </div>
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
    <section><h5>Termos presentes</h5>
      <div className="vh-chips vh-chips-good">{data.presentes.length ? data.presentes.map(t => <span key={t}>{t}</span>) : <em>Nenhum termo identificado</em>}</div>
      <h5>Termos ausentes</h5>
      <div className="vh-chips vh-chips-low">{data.ausentes.length ? data.ausentes.map(t => <span key={t}>{t}</span>) : <em>Nenhum termo ausente</em>}</div>
    </section>
    <section><h5 className="vh-text-low">Pontos de atenção</h5>
      <dl className="vh-alerts">{data.atencao.map((a, i) => <div key={i}><dt>{a.rotulo}</dt><dd>{a.texto}</dd></div>)}</dl>
    </section>
  </div>
}

export function sectionText(title: string, data: SectionData) {
  return [title + (data.etiqueta ? ' · ' + data.etiqueta : ''), ...data.cartoes.flatMap(card => ['', card.titulo, card.texto, ...card.itens.map(item => '• ' + item), card.destaques.length ? 'Destaques: ' + card.destaques.join(', ') : ''].filter(Boolean)), data.citacao ? '\n“' + data.citacao + '”' : ''].filter(Boolean).join('\n')
}

export function rankingText(data: RankingData) {
  return [data.titulo, `Compatibilidade: ${data.nota}% (${level(data.nota).label})`, '', 'Métricas de aderência', ...data.metricas.map(m => `${m.nome}: ${m.valor}/${m.total}`), '', 'Termos presentes: ' + (data.presentes.join(' · ') || '—'), 'Termos ausentes: ' + (data.ausentes.join(' · ') || '—'), '', 'Pontos de atenção', ...data.atencao.map(a => `${a.rotulo}: ${a.texto}`)].join('\n')
}
