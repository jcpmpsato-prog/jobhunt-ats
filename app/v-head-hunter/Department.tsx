'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import Jobs, { type PickedJob } from './Jobs'
import Studio from './Studio'
import Ranking from './Ranking'
import Audio from './Audio'
import ReverseJD from './ReverseJD'
import Directory from './Directory'
import Settings from './Settings'
import Manual from './Manual'
import Profile from './Profile'
import { useProfileBank } from './useProfileBank'
import { useAiAccess } from './useAiAccess'

interface TrackInfo {
  label?: string
  title: string
  text: string
  terms: string
}

const tracks: Record<string, TrackInfo> = {
  Thinkers: { title: 'Estratégia e produto', text: 'Pesquisa, visão de negócio e desenho de soluções.', terms: 'estratégia produto inovação' },
  Devs: { title: 'Engenharia e tecnologia', text: 'Software, arquitetura e automação aplicada.', terms: 'desenvolvedor engenharia de software' },
  'Gestão de Projetos': { label: 'Project & Delivery Managers', title: 'Portfólio, Programas e Delivery', text: 'Gestão de projetos, governança de portfólio, liderança de programas, Delivery e PMO/VMO.', terms: '("Gerente de Projetos" OR "Project Manager" OR "Gerente de Portfólio" OR "Portfolio Manager" OR "Gerente de Programas" OR "Program Manager" OR "Delivery Manager" OR PMO OR VMO)' },
  'Master Black Belts': { title: 'Excelência operacional', text: 'Lean Six Sigma, melhoria contínua e mentoria.', terms: '"Master Black Belt" Lean Six Sigma' },
}
type Track = keyof typeof tracks

// Cada atividade é uma tela própria; o endereço (#radar, #estudio…) acompanha a tela aberta.
const views = [
  { id: 'inicio', label: 'Início', hint: 'Visão geral do departamento' },
  { id: 'comunidade', label: 'Comunidade', hint: 'Especialidades, busca e inscrição' },
  { id: 'radar', label: 'Radar de vagas', hint: 'Gupy, Remotive e atalhos para 42 sites' },
  { id: 'engenharia', label: 'Engenharia reversa da vaga', hint: 'Pesos ATS, dor do gestor e scorecard' },
  { id: 'ranking', label: 'Ranking CV × JD', hint: 'Aderência, perguntas e ajuste do currículo' },
  { id: 'estudio', label: 'Estúdio de entrevistas', hint: 'Preparação e revisão' },
  { id: 'audios', label: 'Áudios e transcrições', hint: 'Análise de entrevistas gravadas' },
  { id: 'perfil', label: 'Banco de perfil', hint: 'Seus currículos e fatos confirmados' },
] as const
type View = (typeof views)[number]['id']
const manualHashes = ['manual', 'ajuda']
// Área do responsável pelo site: não aparece no menu; abre pelo controle discreto no rodapé ou por este endereço.
const ownerHash = 'configuracoes'
const siteTitle = 'V-Head Hunter | Departamento de Profissionais · V-WORK'

export default function Department() {
  const [view, setView] = useState<View>('inicio')
  const [manualOpen, setManualOpen] = useState(false)
  const [ownerOpen, setOwnerOpen] = useState(false)
  const [track, setTrack] = useState<Track>('Thinkers')
  const [term, setTerm] = useState('')
  const [status, setStatus] = useState('')
  const [sending, setSending] = useState(false)
  const [job, setJob] = useState('')
  const [cv, setCv] = useState('')
  const [transcript, setTranscript] = useState('')
  const [jobSource, setJobSource] = useState<{ title: string; url: string } | null>(null)
  const ai = useAiAccess()
  const bank = useProfileBank()
  const main = useRef<HTMLElement>(null)
  const menu = useRef<HTMLElement>(null)
  const owner = useRef<HTMLDivElement>(null)
  const firstView = useRef(true)

  useEffect(() => {
    function sync() {
      let id = ''
      try { id = decodeURIComponent(window.location.hash.slice(1)) } catch { /* endereço malformado: cai no início */ }
      if (manualHashes.includes(id)) { setManualOpen(true); return }
      if (id === ownerHash) { setOwnerOpen(true); return }
      setView(views.some(item => item.id === id) ? (id as View) : 'inicio')
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    document.title = view === 'inicio' ? siteTitle : views.find(item => item.id === view)!.label + ' | V-Head Hunter · V-WORK'
    if (firstView.current) { firstView.current = false; return }
    window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
    menu.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [view])

  useEffect(() => { if (ownerOpen) owner.current?.scrollIntoView({ block: 'nearest' }) }, [ownerOpen])

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setSending(true)
    setStatus('')
    try {
      const body = new URLSearchParams()
      new FormData(form).forEach((value, key) => body.append(key, String(value)))
      const res = await fetch('/.netlify/functions/community-application', { method: 'POST', body })
      if (!res.ok) throw new Error()
      setStatus('Inscrição recebida pelo departamento.')
      form.reset()
    } catch { setStatus('Falha ao enviar a inscrição. Seus campos continuam preenchidos para tentar novamente.') }
    finally { setSending(false) }
  }

  function analyze(picked: PickedJob) {
    setJob(picked.description)
    setJobSource({ title: picked.title, url: picked.url })
    window.location.hash = 'ranking'
  }

  const keywords = [tracks[track].terms, term.trim()].filter(Boolean).join(' ')
  const trackLabel = tracks[track].label || track

  return <div className="vh vh-shell">
    <aside className="vh-side">
      <div className="vh-side-head"><a href="#inicio" className="vh-brand">V<span>／</span>WORK</a><p>V-Head Hunter</p></div>
      <nav className="vh-menu" aria-label="Atividades" ref={menu}>
        {views.map(item => <a key={item.id} href={'#' + item.id} aria-current={view === item.id ? 'page' : undefined}>
          <strong>{item.label}</strong><span>{item.hint}</span></a>)}
        <button type="button" aria-haspopup="dialog" onClick={() => setManualOpen(true)}><strong>Manual</strong><span>Guia de uso, passo a passo</span></button>
      </nav>
      <p className="vh-side-foot">V-WORK &nbsp;/&nbsp; Departamento de Profissionais</p>
    </aside>

    <main className="vh-main" ref={main} tabIndex={-1}>
      <section className="vh-hero" hidden={view !== 'inicio'}>
        <div><p className="vh-kicker">V-WORK TOWER &nbsp; / &nbsp; DEPARTAMENTO DE PROFISSIONAIS</p>
          <h1>V-Head<br/><em>Hunter.</em></h1>
          <p className="vh-intro">Encontre sua próxima oportunidade ou traga sua experiência para a comunidade de profissionais da V-WORK.</p>
          <div className="vh-actions"><a className="vh-primary" href="#comunidade">Conhecer a comunidade</a><a href="#radar">Buscar vagas</a><a href="#engenharia">Analisar uma vaga</a></div></div>
        <div className="vh-art" aria-hidden="true"><div>V</div></div>
      </section>

      <section className="vh-section" hidden={view !== 'comunidade'}>
        <p className="vh-kicker">COMUNIDADE V-WORK</p><h2>Encontre sua especialidade.</h2>
        <div className="vh-tracks">{(Object.keys(tracks) as Track[]).map(name => <button className="vh-track" aria-pressed={track === name} key={name} onClick={() => { setTrack(name); setStatus('') }}>
          <small>{tracks[name].title}</small><strong>{tracks[name].label || name}</strong><span>{tracks[name].text}</span></button>)}</div>
        <div className="vh-grid">
          <div className="vh-panel"><h3>Buscar profissionais</h3><p>Explore perfis de {trackLabel} por competência, empresa ou localização.</p>
            <label>Refinar busca<input value={term} onChange={e => setTerm(e.target.value)} placeholder="Ex. São Paulo, saúde, gestão de portfólio"/></label>
            <div className="vh-actions"><a href={'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(keywords)} target="_blank" rel="noreferrer">Buscar no LinkedIn ↗</a>
              {track === 'Devs' && <a href={'https://github.com/search?type=users&q=' + encodeURIComponent(term.trim() || 'location:Brazil')} target="_blank" rel="noreferrer">Buscar no GitHub ↗</a>}</div></div>
          <form className="vh-panel" onSubmit={apply}><h3>Participar como {trackLabel}</h3>
            <p>Inscreva seu perfil para fazer parte da comunidade V-WORK. Esta inscrição não é uma candidatura a uma vaga.</p><input type="hidden" name="track" value={track}/>
            <label>Nome<input name="name" required maxLength={120} autoComplete="name"/></label><label>E-mail de contato<input name="email" type="email" required maxLength={254} autoComplete="email"/></label>
            <label>Competências<input name="skills" maxLength={600} placeholder="Ex. Kaizen, gestão de portfólio"/></label><label>Perfil ou portfólio<input name="portfolio" type="url" placeholder="https://" required maxLength={1000}/></label>
            <label className="vh-check"><input type="checkbox" required name="consent" value="yes"/>Autorizo a V-WORK a avaliar meu perfil e entrar em contato sobre a comunidade.</label>
            <button disabled={sending}>{sending ? 'Enviando…' : 'Enviar inscrição'}</button><p role="status">{status}</p></form>
        </div>
        <Directory key={track} track={track} label={trackLabel}/>
      </section>

      <Jobs hidden={view !== 'radar'} onAnalyze={analyze}/>
      <ReverseJD hidden={view !== 'engenharia'} ai={ai} job={job} setJob={setJob} jobSource={jobSource}/>
      <Ranking hidden={view !== 'ranking'} ai={ai} bank={bank} cv={cv} setCv={setCv} job={job} setJob={setJob} jobSource={jobSource}/>
      <Studio hidden={view !== 'estudio'} ai={ai} cv={cv} setCv={setCv} job={job} setJob={setJob} jobSource={jobSource} transcript={transcript} setTranscript={setTranscript}/>
      <Profile hidden={view !== 'perfil'} bank={bank} cv={cv} setCv={setCv}/>
      <Audio hidden={view !== 'audios'} ai={ai} job={job} setJob={setJob} jobSource={jobSource} transcript={transcript} setTranscript={setTranscript}/>
      <footer className="vh-foot">
        <button type="button" className="vh-owner-toggle" aria-label="Área do responsável pelo site" aria-expanded={ownerOpen} onClick={() => setOwnerOpen(open => !open)}/>
        <div ref={owner}><Settings hidden={!ownerOpen} ai={ai} onClose={() => setOwnerOpen(false)}/></div>
      </footer>
    </main>

    <Manual open={manualOpen} onClose={() => setManualOpen(false)}/>
  </div>
}
