'use client'
import { useEffect, useMemo, useState } from 'react'
import {
  activeFilterCount, applyFilters, brazilianStates, contractTypes, countries, dateLabel, defaultFilters, detectLevels, detectModel,
  labelOf, levels, noFilters, normalizeType, parseDate, postedOptions, sortOptions, workModels,
  type RadarFilters, type RadarJob,
} from '../../lib/jobFilters'
import { siteCount, siteGroups } from '../../lib/jobSites'

export interface PickedJob { title: string; url: string; description: string }

const FILTERS_KEY = 'vh_radar_filters'

function plain(html: string) {
  const document = new DOMParser().parseFromString(html.replace(/<\/(p|li|div|h[1-6])>|<br\s*\/?>/gi, '\n'), 'text/html')
  return document.body.textContent?.trim() || ''
}

const text = (value: unknown) => String(value ?? '').trim()

interface SourceStatus { nome: string; ok: boolean; total: number }

/** Vaga vinda da busca nas fontes públicas (função job-radar). */
function fromRadar(raw: Record<string, unknown>): RadarJob {
  return {
    title: text(raw.title), company: text(raw.company), location: text(raw.location), url: text(raw.url), description: text(raw.description),
    source: text(raw.source) || 'Remotive', date: parseDate(raw.date), model: text(raw.model), type: normalizeType(raw.type), salary: text(raw.salary),
  }
}

/** Vaga de uma rodada do Head Hunter Diário. Só cargo e link são obrigatórios; o resto é lido quando existir. */
function fromRound(raw: Record<string, unknown>): RadarJob {
  return {
    title: text(raw.cargo), company: text(raw.empresa), location: text(raw.local), url: text(raw.link), description: text(raw.descricao_completa),
    source: text(raw.fonte) || 'Head Hunter Diário',
    date: parseDate(raw.data_publicacao ?? raw.data ?? raw.publicada_em ?? raw.publicado_em ?? raw.posted_at ?? raw.date),
    model: text(raw.regime ?? raw.modelo ?? raw.modalidade),
    type: normalizeType(raw.tipo_contrato ?? raw.contrato ?? raw.tipo),
    salary: text(raw.salario ?? raw.remuneracao),
  }
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  return <label>{label}<select value={value} onChange={event => onChange(event.target.value)}>
    {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select></label>
}

export default function Jobs({ hidden, onAnalyze }: { hidden: boolean; onAnalyze: (job: PickedJob) => void }) {
  const [query, setQuery] = useState('Delivery Manager')
  const [jobs, setJobs] = useState<RadarJob[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [filters, setFilters] = useState<RadarFilters>(defaultFilters)
  const [restored, setRestored] = useState(false)
  const [sourceStatus, setSourceStatus] = useState<SourceStatus[]>([])

  // Os filtros escolhidos ficam lembrados neste navegador.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FILTERS_KEY) || 'null')
      if (saved && typeof saved === 'object') {
        const next = { ...defaultFilters }
        for (const key of Object.keys(next) as (keyof RadarFilters)[]) if (typeof saved[key] === typeof next[key]) (next as Record<string, unknown>)[key] = saved[key]
        setFilters({ ...next, source: '' })
      }
    } catch { /* sem filtros salvos */ }
    setRestored(true)
  }, [])
  useEffect(() => {
    if (!restored) return
    try { localStorage.setItem(FILTERS_KEY, JSON.stringify({ ...filters, source: '' })) } catch { /* armazenamento indisponível */ }
  }, [filters, restored])

  const set = (patch: Partial<RadarFilters>) => setFilters(current => ({ ...current, ...patch }))

  function show(list: RadarJob[]) {
    const seen = new Set<string>()
    setJobs(list.filter(job => {
      if (!job.title || !/^https?:\/\//i.test(job.url) || seen.has(job.url)) return false
      seen.add(job.url)
      return true
    }))
    set({ source: '' })
    setMessage('')
    setSourceStatus([])
  }

  async function search() {
    setBusy(true); setMessage('Consultando Gupy e Remotive…'); setJobs([]); setSourceStatus([])
    try {
      const res = await fetch('/.netlify/functions/job-radar?q=' + encodeURIComponent(query.trim()))
      if (!res.ok) throw new Error()
      const data = await res.json() as Record<string, unknown>[] | { vagas?: Record<string, unknown>[]; fontes?: SourceStatus[] }
      const list = (Array.isArray(data) ? data : data.vagas ?? []).map(fromRadar)
      show(list)
      setSourceStatus(Array.isArray(data) ? [] : (data.fontes ?? []).map(fonte => ({ nome: text(fonte.nome), ok: Boolean(fonte.ok), total: Number(fonte.total) || 0 })))
      if (!list.length) setMessage('Nenhuma vaga encontrada nas fontes consultadas. Tente outro termo ou use os atalhos abaixo para buscar direto nos sites.')
    } catch { setMessage('As fontes não responderam agora. Use os atalhos abaixo para buscar direto nos sites.') }
    finally { setBusy(false) }
  }

  const { shown, undated } = useMemo(() => applyFilters(jobs, filters), [jobs, filters])
  const sources = useMemo(() => Array.from(new Set(jobs.map(job => job.source))).sort(), [jobs])
  const active = activeFilterCount(filters)
  const summary = !jobs.length ? '' : [
    shown.length === jobs.length ? `${jobs.length} ${jobs.length === 1 ? 'vaga' : 'vagas'}.` : `Mostrando ${shown.length} de ${jobs.length} vagas.`,
    undated ? `${undated} sem data de publicação ${undated === 1 ? 'ficou' : 'ficaram'} de fora do filtro de data.` : '',
    !shown.length ? 'Nenhuma passa pelos filtros atuais; ajuste ou limpe os filtros.' : '',
  ].filter(Boolean).join(' ')
  const consulted = sourceStatus.length ? 'Fontes consultadas: ' + sourceStatus.map(fonte => fonte.ok ? `${fonte.nome} (${fonte.total})` : `${fonte.nome} (sem resposta agora)`).join(', ') + '.' : ''
  const term = query.trim()
  const groups = useMemo(() => siteGroups(term, filters), [term, filters])

  return <section className="vh-section" hidden={hidden}><p className="vh-kicker">OPORTUNIDADES</p><h2>Radar de vagas.</h2>
    <form className="vh-row" onSubmit={event => { event.preventDefault(); search() }}>
      <label>Cargo ou competência<input value={query} maxLength={120} onChange={event => setQuery(event.target.value)}/></label>
      <button disabled={busy || !query.trim()}>{busy ? 'Buscando…' : 'Buscar vagas'}</button>
    </form>

    <fieldset className="vh-panel vh-filters">
      <legend>Filtros{active > 0 && ` (${active})`}</legend>
      <div className="vh-filter-grid">
        <Select label="País" value={filters.country} onChange={country => set({ country, state: '' })}
          options={[['', 'Qualquer país'], ...Object.entries(countries).map(([id, country]) => [id, country.label] as [string, string])]}/>
        {filters.country === 'BR'
          ? <Select label="Estado" value={filters.state} onChange={state => set({ state })} options={[['', 'Qualquer estado'], ...brazilianStates]}/>
          : <label>Estado ou região<input value={filters.state} maxLength={60} onChange={event => set({ state: event.target.value })}/></label>}
        <label>Cidade<input value={filters.city} maxLength={60} placeholder="Ex. São Paulo" onChange={event => set({ city: event.target.value })}/></label>
        <Select label="Data de publicação" value={filters.posted} options={postedOptions} onChange={posted => set({ posted })}/>
        <Select label="Regime" value={filters.model} options={workModels} onChange={model => set({ model })}/>
        <Select label="Senioridade" value={filters.level} options={levels} onChange={level => set({ level })}/>
        <Select label="Contrato" value={filters.type} options={contractTypes} onChange={type => set({ type })}/>
        {sources.length > 1 && <Select label="Fonte" value={filters.source} onChange={source => set({ source })}
          options={[['', 'Todas as fontes'], ...sources.map(source => [source, source] as [string, string])]}/>}
        <Select label="Ordenar" value={filters.sort} options={sortOptions} onChange={sort => set({ sort })}/>
      </div>
      <div className="vh-filter-foot">
        <label className="vh-check"><input type="checkbox" checked={filters.includeGlobal} onChange={event => set({ includeGlobal: event.target.checked })}/>Incluir vagas remotas abertas a qualquer país</label>
        <button type="button" className="vh-ghost" disabled={!active} onClick={() => setFilters({ ...noFilters, includeGlobal: filters.includeGlobal, sort: filters.sort })}>Limpar filtros</button>
      </div>
      <p className="vh-hint">Os filtros valem para a lista de vagas e para os atalhos de busca nos sites. Regime e senioridade são lidos do texto da vaga; quando ele não informa, a vaga continua na lista.</p>
    </fieldset>

    <section className="vh-panel vh-sites" aria-labelledby="vh-sites-title">
      <h3 id="vh-sites-title">Buscar em {siteCount(groups)} sites</h3>
      {term
        ? <p className="vh-hint">Cada atalho abre em nova aba a busca por <strong>{term}</strong>, já com os filtros acima. A lista de vagas desta página vem da Gupy e da Remotive, que oferecem busca pública; os demais sites só permitem a consulta no próprio site.</p>
        : <p className="vh-notice">Digite um cargo ou competência para liberar os atalhos.</p>}
      {term && groups.map(group => <div key={group.title} className="vh-site-group">
        <h4>{group.title} <small>({group.links.length})</small></h4>
        <p className="vh-hint">{group.hint}</p>
        <ul className="vh-site-links">{group.links.map(link => <li key={link.name}><a href={link.url} target="_blank" rel="noreferrer" data-via={link.via}>{link.name} ↗</a></li>)}</ul>
      </div>)}
    </section>

    <div className="vh-actions">
      <label>Importar relatório JSON do Head Hunter Diário<input type="file" accept=".json" disabled={busy} onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file) return
        try {
          const data = JSON.parse(await file.text())
          if (!Array.isArray(data.vagas)) throw new Error()
          show((data.vagas as Record<string, unknown>[]).map(fromRound))
        } catch { setJobs([]); setMessage('Arquivo inválido. Use o JSON da rodada com a lista vagas.') }
      }}/></label>
    </div>
    <details className="vh-help"><summary>O que é este arquivo?</summary>
      <p>É o arquivo .json exportado pelo Head Hunter Diário, com uma lista chamada <code>vagas</code>. Ele serve para carregar várias oportunidades de uma rodada. Para uma única vaga, abra o anúncio ou copie a descrição e use a atividade desejada.</p>
      <p>Os campos <code>data_publicacao</code>, <code>regime</code>, <code>tipo_contrato</code> e <code>salario</code> são opcionais. Sem a data, a vaga fica de fora quando o filtro de data está ativo.</p>
      <pre>{'{ "vagas": [{ "cargo": "Gerente de Projetos", "empresa": "Empresa", "local": "São Paulo, SP", "link": "https://...", "data_publicacao": "2026-11-28", "regime": "Híbrido", "descricao_completa": "..." }] }'}</pre>
    </details>
    <p role="status">{message || [summary, consulted].filter(Boolean).join(' ')}</p>

    {shown.map(job => {
      const model = detectModel(job)
      return <article className="vh-result" key={job.url}>
        <div>
          <small>{job.source}</small><h3>{job.title}</h3>{job.company && <p>{job.company}</p>}
          <ul className="vh-tags">
            <li>{job.location || 'Local não informado'}</li>
            <li>{dateLabel(job.date) || 'Data não informada'}</li>
            {model && <li>{labelOf(workModels, model)}</li>}
            {detectLevels(job.title).map(level => <li key={level}>{labelOf(levels, level)}</li>)}
            {job.type && <li>{labelOf(contractTypes, job.type)}</li>}
            {job.salary && <li>{job.salary}</li>}
          </ul>
        </div>
        <div className="vh-actions"><a href={job.url} target="_blank" rel="noreferrer">Ver anúncio ↗</a>
          <button onClick={() => onAnalyze({ title: job.title, url: job.url, description: job.description ? job.title + '\n' + plain(job.description) : '' })}>Analisar com meu CV</button></div>
      </article>
    })}
  </section>
}
