// Filtros do Radar de vagas: regras puras, sem tela, usadas pela lista de vagas e pelos atalhos de busca externa.
//
// Regra geral dos filtros na lista:
// - local e data vêm de campos da vaga; quem não tem a informação fica de fora quando o filtro está ativo;
// - regime, senioridade e contrato são inferidos do texto; a vaga só sai quando o texto contradiz o filtro.

export interface RadarJob {
  title: string
  company: string
  url: string
  description: string
  location: string
  source: string
  /** Data de publicação em ISO, ou vazio quando a fonte não informa. */
  date: string
  /** Regime informado pela fonte (texto livre), quando existir. */
  model: string
  /** Tipo de contrato já normalizado (ver contractTypes), ou vazio. */
  type: string
  salary: string
}

export interface RadarFilters {
  country: string
  state: string
  city: string
  posted: string
  model: string
  level: string
  type: string
  source: string
  includeGlobal: boolean
  sort: string
}

/** Filtros iniciais: mercado brasileiro, com as vagas remotas abertas ao mundo todo. */
export const defaultFilters: RadarFilters = { country: 'BR', state: '', city: '', posted: '', model: '', level: '', type: '', source: '', includeGlobal: true, sort: 'recentes' }
/** Nenhum filtro: mostra tudo o que a fonte trouxe. */
export const noFilters: RadarFilters = { ...defaultFilters, country: '' }

interface Country { label: string; names: string[]; regions: string[]; indeed: string; linkedin: string; remote: string; hybrid: string }
const latam = ['latam', 'latin america', 'america latina', 'americas']
const europe = ['europe', 'europa', 'eu', 'emea']
const northAmerica = ['north america', 'america do norte', 'americas']

/** Países oferecidos no filtro, com os nomes e regiões que as fontes costumam usar no campo de local. */
export const countries: Record<string, Country> = {
  BR: { label: 'Brasil', names: ['brasil', 'brazil'], regions: [...latam, 'south america', 'america do sul'], indeed: 'br.indeed.com', linkedin: 'Brasil', remote: 'Remoto', hybrid: 'híbrido' },
  PT: { label: 'Portugal', names: ['portugal'], regions: europe, indeed: 'pt.indeed.com', linkedin: 'Portugal', remote: 'Remoto', hybrid: 'híbrido' },
  US: { label: 'Estados Unidos', names: ['usa', 'us', 'united states', 'estados unidos'], regions: northAmerica, indeed: 'www.indeed.com', linkedin: 'United States', remote: 'Remote', hybrid: 'hybrid' },
  CA: { label: 'Canadá', names: ['canada'], regions: northAmerica, indeed: 'ca.indeed.com', linkedin: 'Canada', remote: 'Remote', hybrid: 'hybrid' },
  GB: { label: 'Reino Unido', names: ['uk', 'united kingdom', 'reino unido', 'england'], regions: europe, indeed: 'uk.indeed.com', linkedin: 'United Kingdom', remote: 'Remote', hybrid: 'hybrid' },
  IE: { label: 'Irlanda', names: ['ireland', 'irlanda'], regions: europe, indeed: 'ie.indeed.com', linkedin: 'Ireland', remote: 'Remote', hybrid: 'hybrid' },
  DE: { label: 'Alemanha', names: ['germany', 'alemanha', 'deutschland'], regions: europe, indeed: 'de.indeed.com', linkedin: 'Germany', remote: 'Remote', hybrid: 'hybrid' },
  NL: { label: 'Países Baixos', names: ['netherlands', 'holanda', 'paises baixos'], regions: europe, indeed: 'nl.indeed.com', linkedin: 'Netherlands', remote: 'Remote', hybrid: 'hybrid' },
  ES: { label: 'Espanha', names: ['spain', 'espanha', 'espana'], regions: europe, indeed: 'es.indeed.com', linkedin: 'Spain', remote: 'Remoto', hybrid: 'híbrido' },
  FR: { label: 'França', names: ['france', 'franca'], regions: europe, indeed: 'fr.indeed.com', linkedin: 'France', remote: 'Télétravail', hybrid: 'hybride' },
  AR: { label: 'Argentina', names: ['argentina'], regions: [...latam, 'south america', 'america do sul'], indeed: 'ar.indeed.com', linkedin: 'Argentina', remote: 'Remoto', hybrid: 'híbrido' },
  CL: { label: 'Chile', names: ['chile'], regions: [...latam, 'south america', 'america do sul'], indeed: 'cl.indeed.com', linkedin: 'Chile', remote: 'Remoto', hybrid: 'híbrido' },
  CO: { label: 'Colômbia', names: ['colombia'], regions: [...latam, 'south america', 'america do sul'], indeed: 'co.indeed.com', linkedin: 'Colombia', remote: 'Remoto', hybrid: 'híbrido' },
  MX: { label: 'México', names: ['mexico'], regions: [...latam, 'north america', 'america do norte'], indeed: 'mx.indeed.com', linkedin: 'Mexico', remote: 'Remoto', hybrid: 'híbrido' },
  AU: { label: 'Austrália', names: ['australia'], regions: ['apac', 'oceania'], indeed: 'au.indeed.com', linkedin: 'Australia', remote: 'Remote', hybrid: 'hybrid' },
}

export const brazilianStates: [string, string][] = [
  ['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'], ['AM', 'Amazonas'], ['BA', 'Bahia'], ['CE', 'Ceará'], ['DF', 'Distrito Federal'],
  ['ES', 'Espírito Santo'], ['GO', 'Goiás'], ['MA', 'Maranhão'], ['MT', 'Mato Grosso'], ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'],
  ['PA', 'Pará'], ['PB', 'Paraíba'], ['PR', 'Paraná'], ['PE', 'Pernambuco'], ['PI', 'Piauí'], ['RJ', 'Rio de Janeiro'], ['RN', 'Rio Grande do Norte'],
  ['RS', 'Rio Grande do Sul'], ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'], ['SP', 'São Paulo'], ['SE', 'Sergipe'], ['TO', 'Tocantins'],
]

export const postedOptions: [string, string][] = [['', 'Qualquer data'], ['1', 'Últimas 24 horas'], ['3', 'Últimos 3 dias'], ['7', 'Últimos 7 dias'], ['14', 'Últimos 14 dias'], ['30', 'Últimos 30 dias']]
export const workModels: [string, string][] = [['', 'Qualquer regime'], ['remoto', 'Remoto'], ['hibrido', 'Híbrido'], ['presencial', 'Presencial']]
export const levels: [string, string][] = [['', 'Qualquer nível'], ['estagio', 'Estágio'], ['junior', 'Júnior'], ['pleno', 'Pleno'], ['senior', 'Sênior'], ['especialista', 'Especialista'], ['diretoria', 'Diretoria']]
export const contractTypes: [string, string][] = [['', 'Qualquer contrato'], ['integral', 'Tempo integral'], ['parcial', 'Meio período'], ['contrato', 'Contrato ou PJ'], ['freelance', 'Freelance'], ['estagio', 'Estágio']]
export const sortOptions: [string, string][] = [['recentes', 'Mais recentes primeiro'], ['original', 'Ordem da fonte']]

export const labelOf = (options: [string, string][], value: string) => options.find(([id]) => id === value)?.[1] ?? ''

const diacritics = new RegExp('\\p{Diacritic}', 'gu')
/** Minúsculas e sem acentos, para comparar textos de fontes diferentes. */
export const normalize = (text: string) => String(text ?? '').normalize('NFD').replace(diacritics, '').toLowerCase().trim()

/** O termo aparece no texto? Termos curtos (siglas como SP, UK, EU) só valem como palavra inteira. */
function hasTerm(text: string, term: string) {
  const wanted = normalize(term)
  if (!wanted) return false
  if (wanted.length > 3) return text.includes(wanted)
  return new RegExp('(^|[^a-z0-9])' + wanted.replace(/[^a-z0-9]/g, '') + '($|[^a-z0-9])').test(text)
}

/** Vaga remota sem restrição de país: "Worldwide", "Anywhere", ou só "Remoto". */
export function isGlobal(location: string) {
  const text = normalize(location)
  return /worldwide|anywhere|global|any country|qualquer lugar|qualquer pais|todo o mundo|mundo todo/.test(text)
    || /^(100% )?(remote|remoto|trabalho remoto|home office)$/.test(text)
}

export function stateLabel(filters: RadarFilters) {
  const state = filters.state.trim()
  if (filters.country !== 'BR') return state
  return brazilianStates.find(([code]) => code === state)?.[1] ?? state
}

/** O local da vaga atende ao filtro mais específico preenchido: cidade, depois estado, depois país. */
export function matchesLocation(location: string, filters: RadarFilters) {
  const city = filters.city.trim(), state = filters.state.trim()
  if (!city && !state && !filters.country) return true
  if (filters.includeGlobal && isGlobal(location)) return true
  const text = normalize(location)
  if (city) return hasTerm(text, city)
  if (state) return hasTerm(text, stateLabel(filters)) || (filters.country === 'BR' && hasTerm(text, state))
  const country = countries[filters.country]
  return Boolean(country) && [...country.names, ...country.regions].some(term => hasTerm(text, term))
}

/** Aceita datas ISO, AAAA-MM-DD e DD/MM/AAAA. Devolve ISO ou vazio. */
export function parseDate(value: unknown) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  const br = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  const date = br ? new Date(Date.UTC(+br[3], +br[2] - 1, +br[1], 12)) : new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? text + 'T12:00:00Z' : text)
  return isNaN(date.getTime()) ? '' : date.toISOString()
}

const DAY = 86_400_000

export function dateLabel(iso: string, now = Date.now()) {
  if (!iso) return ''
  const days = Math.floor((now - new Date(iso).getTime()) / DAY)
  if (days <= 0) return 'Publicada hoje'
  if (days === 1) return 'Publicada ontem'
  if (days <= 30) return `Publicada há ${days} dias`
  return 'Publicada em ' + new Date(iso).toLocaleDateString('pt-BR')
}

function modelIn(text: string) {
  if (/hibrid|hybrid/.test(text)) return 'hibrido'
  if (/presencial|on-?site|in-?office|no escritorio/.test(text)) return 'presencial'
  if (/remot|home office|teletrabalho|work from home|anywhere|worldwide/.test(text)) return 'remoto'
  return ''
}

/** Regime de trabalho: o que a fonte informa; senão o que o local e o título dizem; senão a descrição. Vazio se nada indicar. */
export function detectModel(job: RadarJob) {
  return modelIn(normalize(job.model)) || (job.source === 'Remotive' ? 'remoto' : '')
    || modelIn(normalize(job.location + ' ' + job.title)) || modelIn(normalize(job.description))
}

const levelPatterns: [string, RegExp][] = [
  ['estagio', /\b(estagio|estagiari[oa]|intern|internship|trainee)\b/],
  ['junior', /\b(junior|jr)\b/],
  ['pleno', /\b(pleno|pl|mid|mid-level|midlevel)\b/],
  ['senior', /\b(senior|sr)\b/],
  ['especialista', /\b(especialista|specialist|staff|principal)\b/],
  ['diretoria', /\b(head|diretor|diretora|director|vp|vice-president|chief|superintendente)\b/],
]

/** Níveis de senioridade citados no título. Cargo como "Gerente" ou "Manager" não conta como nível. */
export function detectLevels(title: string) {
  const text = normalize(title)
  return levelPatterns.filter(([, pattern]) => pattern.test(text)).map(([level]) => level)
}

export function normalizeType(value: unknown) {
  const text = normalize(String(value ?? '')).replace(/_/g, ' ')
  if (!text) return ''
  if (/intern|estagio/.test(text)) return 'estagio'
  if (/freela/.test(text)) return 'freelance'
  if (/part|meio periodo|parcial/.test(text)) return 'parcial'
  if (/contract|contrato|pj|temporar/.test(text)) return 'contrato'
  if (/full|integral|clt|efetiv/.test(text)) return 'integral'
  return ''
}

export function applyFilters(jobs: RadarJob[], filters: RadarFilters, now = Date.now()) {
  let undated = 0
  const window = Number(filters.posted) * DAY
  const shown = jobs.filter(job => {
    if (filters.source && job.source !== filters.source) return false
    if (!matchesLocation(job.location, filters)) return false
    if (filters.model) { const model = detectModel(job); if (model && model !== filters.model) return false }
    if (filters.level) { const found = detectLevels(job.title); if (found.length && !found.includes(filters.level)) return false }
    if (filters.type && job.type && job.type !== filters.type) return false
    if (window) {
      if (!job.date) { undated += 1; return false }
      if (now - new Date(job.date).getTime() > window) return false
    }
    return true
  })
  if (filters.sort === 'recentes') {
    const time = (job: RadarJob) => (job.date ? new Date(job.date).getTime() : -Infinity)
    shown.sort((a, b) => time(b) - time(a))
  }
  return { shown, undated }
}

export function activeFilterCount(filters: RadarFilters) {
  return [filters.country, filters.state.trim(), filters.city.trim(), filters.posted, filters.model, filters.level, filters.type, filters.source].filter(Boolean).length
}

/** Busca de vagas no LinkedIn com os mesmos filtros. */
export function linkedinUrl(query: string, filters: RadarFilters) {
  const params = new URLSearchParams({ keywords: query })
  const place = [filters.city.trim(), stateLabel(filters), countries[filters.country]?.linkedin].filter(Boolean).join(', ')
  if (place) params.set('location', place)
  if (filters.posted) params.set('f_TPR', 'r' + Number(filters.posted) * 86400)
  const model = ({ presencial: '1', remoto: '2', hibrido: '3' } as Record<string, string>)[filters.model]
  if (model) params.set('f_WT', model)
  const level = ({ estagio: '1', junior: '2', pleno: '3', senior: '4', especialista: '4', diretoria: '5,6' } as Record<string, string>)[filters.level]
  if (level) params.set('f_E', level)
  const type = ({ integral: 'F', parcial: 'P', contrato: 'C', freelance: 'C', estagio: 'I' } as Record<string, string>)[filters.type]
  if (type) params.set('f_JT', type)
  if (filters.sort === 'recentes') params.set('sortBy', 'DD')
  return 'https://www.linkedin.com/jobs/search/?' + params
}

/** Busca de vagas no Indeed do país escolhido (Brasil quando nenhum país está marcado). */
export function indeedUrl(query: string, filters: RadarFilters) {
  const country = countries[filters.country] ?? countries.BR
  const place = [filters.city.trim(), filters.country === 'BR' ? filters.state.trim() : stateLabel(filters)].filter(Boolean).join(', ')
  const params = new URLSearchParams({ q: filters.model === 'hibrido' ? `${query} ${country.hybrid}` : query })
  if (place) params.set('l', place)
  else if (filters.model === 'remoto') params.set('l', country.remote)
  if (filters.posted && filters.posted !== '30') params.set('fromage', filters.posted)
  const type = ({ integral: 'fulltime', parcial: 'parttime', contrato: 'contract', freelance: 'contract', estagio: 'internship' } as Record<string, string>)[filters.type]
  if (type) params.set('jt', type)
  if (filters.sort === 'recentes') params.set('sort', 'date')
  return `https://${country.indeed}/jobs?` + params
}
