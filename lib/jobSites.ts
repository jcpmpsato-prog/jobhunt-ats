// Atalhos de busca do Radar: a mesma pesquisa (cargo + filtros) aberta em cada portal de vagas,
// sistema de recrutamento (ATS), consultoria e empresa acompanhados pelo V-Head Hunter.
//
// "direta": o endereço de busca do próprio site. "google": busca no Google restrita às páginas de vagas do site,
// usada quando o site não oferece um endereço de busca estável (cada empresa tem a sua página dentro do ATS).
import { countries, indeedUrl, levels, linkedinUrl, labelOf, normalize, stateLabel, type RadarFilters } from './jobFilters'

export interface SiteLink { name: string; url: string; via: 'direta' | 'google' }
export interface SiteGroup { title: string; hint: string; links: SiteLink[] }

const slug = (text: string) => normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** Cidade, estado e país escolhidos nos filtros, do mais específico para o mais amplo. */
function placeWords(filters: RadarFilters) {
  const words = [filters.city.trim(), stateLabel(filters), countries[filters.country]?.label ?? ''].filter(Boolean)
  return words.filter((word, i) => words.findIndex(other => normalize(other) === normalize(word)) === i) // "São Paulo" cidade e estado entra uma vez só
}

/** A palavra que cada mercado usa para "vagas". */
function jobsWord(country: string) {
  if (!country || country === 'BR' || country === 'PT') return 'vagas'
  if (['ES', 'AR', 'CL', 'CO', 'MX'].includes(country)) return 'empleo'
  if (country === 'FR') return 'emploi'
  return 'jobs'
}

/** Regime e senioridade em palavras, para as buscas que não têm esses filtros no endereço. */
function extraWords(filters: RadarFilters) {
  const country = countries[filters.country] ?? countries.BR
  const model = filters.model === 'remoto' ? country.remote : filters.model === 'hibrido' ? country.hybrid : ''
  return [model, filters.level ? labelOf(levels, filters.level) : ''].filter(Boolean)
}

function google(words: string[], filters: RadarFilters, jobsTab = false) {
  const params = new URLSearchParams({ q: words.filter(Boolean).join(' ') })
  if (jobsTab) params.set('udm', '8') // aba "Vagas" do Google
  else if (filters.posted) params.set('tbs', 'qdr:d' + Number(filters.posted)) // publicadas nos últimos N dias
  return 'https://www.google.com/search?' + params
}

/** Busca no Google restrita aos domínios do site. */
function onSite(query: string, filters: RadarFilters, domains: string[]) {
  const sites = domains.map(domain => 'site:' + domain).join(' OR ')
  return google([query, ...extraWords(filters), ...placeWords(filters), domains.length > 1 ? `(${sites})` : sites], filters)
}

/** Busca no Google pelo nome do site ou da empresa, quando não há um domínio único de vagas. */
function byName(query: string, filters: RadarFilters, name: string, jobsTab = false) {
  return google([query, name, jobsWord(filters.country), ...extraWords(filters), ...placeWords(filters)], filters, jobsTab)
}

function gupyUrl(query: string) {
  return 'https://portal.gupy.io/job-search/term=' + encodeURIComponent(query)
}

function vagasUrl(query: string, filters: RadarFilters) {
  const city = filters.country === 'BR' || !filters.country ? slug(filters.city) : ''
  return 'https://www.vagas.com.br/vagas-de-' + slug(query) + (city ? '-em-' + city : '')
}

function cathoUrl(query: string, filters: RadarFilters) {
  const brazil = filters.country === 'BR' || !filters.country
  const state = brazil && /^[A-Z]{2}$/.test(filters.state) ? filters.state.toLowerCase() : ''
  const city = brazil ? slug(filters.city) : ''
  const place = city && state ? `${city}-${state}/` : state ? `${state}/` : ''
  return `https://www.catho.com.br/vagas/${slug(query)}/${place}`
}

const atsSites: [string, string[]][] = [
  ['Workday', ['myworkdayjobs.com']],
  ['Greenhouse', ['greenhouse.io']],
  ['Lever', ['jobs.lever.co']],
  ['SmartRecruiters', ['jobs.smartrecruiters.com']],
  ['Workable', ['apply.workable.com', 'jobs.workable.com']],
  ['iCIMS', ['icims.com']],
  ['Taleo', ['taleo.net']],
  ['Pandapé', ['pandape.infojobs.com.br', 'infojobs.com.br']],
  ['Compleo', ['compleo.com.br']],
  ['Quickin', ['jobs.quickin.io']],
  ['Senior Sistemas (HCM)', ['senior.com.br']],
  ['InHire', ['inhire.app']],
  ['Jobecam', ['jobecam.com']],
]

const consultancies: [string, string[]][] = [
  ['Robert Half', ['roberthalf.com']],
  ['Michael Page / PageGroup', ['michaelpage.com.br', 'michaelpage.com']],
  ['Hays', ['hays.com.br', 'hays.com']],
  ['Korn Ferry', ['kornferry.com']],
  ['Randstad', ['randstad.com.br', 'randstad.com']],
  ['ManpowerGroup', ['manpowergroup.com.br', 'manpowergroup.com']],
  ['Adecco', ['adecco.com.br', 'adecco.com']],
  ['Gi Group', ['gigroup.com.br', 'gigroup.com']],
  ['Luandre', ['luandre.com.br']],
  ['Fesa Group', ['fesagroup.com']],
]

const namedPlatforms = ['Plooral', 'Kolab', 'JuntoAqui']
const companies = ['CI&T', 'Stefanini', 'Accenture', 'Deloitte', 'EY', 'KPMG', 'PwC', 'Cyncly Careers']

/** Todos os atalhos de busca, já com o cargo e os filtros aplicados. */
export function siteGroups(rawQuery: string, filters: RadarFilters): SiteGroup[] {
  const query = rawQuery.trim()
  const brazil = filters.country === 'BR' || !filters.country
  const direct = (name: string, url: string): SiteLink => ({ name, url, via: 'direta' })
  const viaGoogle = (name: string, url: string): SiteLink => ({ name, url, via: 'google' })
  return [
    {
      title: 'Portais de vagas',
      hint: 'Os botões escuros abrem a busca do próprio site; os claros, uma busca no Google só nas páginas de vagas do site.',
      links: [
        direct('LinkedIn', linkedinUrl(query, filters)),
        direct('Indeed', indeedUrl(query, filters)),
        direct('Google for Jobs', google([query, jobsWord(filters.country), ...extraWords(filters), ...placeWords(filters)], filters, true)),
        direct('Gupy', gupyUrl(query)),
        direct('Vagas.com', vagasUrl(query, filters)),
        direct('Catho', cathoUrl(query, filters)),
        viaGoogle('Glassdoor', onSite(query, filters, brazil ? ['glassdoor.com.br'] : ['glassdoor.com'])),
        viaGoogle('DIO', onSite(query, filters, ['dio.me'])),
      ],
    },
    {
      title: 'Sistemas de recrutamento (ATS)',
      hint: 'Cada empresa tem a sua página dentro do ATS; a busca é feita no Google só nas páginas de vagas de cada sistema.',
      links: [
        ...atsSites.map(([name, domains]) => viaGoogle(name, onSite(query, filters, domains))),
        ...namedPlatforms.map(name => viaGoogle(name, byName(query, filters, name))),
      ],
    },
    {
      title: 'Consultorias de recrutamento',
      hint: 'Busca no Google só nas páginas de vagas de cada consultoria.',
      links: consultancies.map(([name, domains]) => viaGoogle(name, onSite(query, filters, domains))),
    },
    {
      title: 'Empresas',
      hint: 'Abrem a aba de vagas do Google com o nome da empresa.',
      links: companies.map(name => viaGoogle(name, byName(query, filters, name.replace(' Careers', ''), true))),
    },
  ]
}

export const siteCount = (groups: SiteGroup[]) => groups.reduce((sum, group) => sum + group.links.length, 0)
