// Radar de vagas: consulta as fontes que oferecem busca pública e devolve as vagas em um formato único.
// Cada fonte responde por conta própria; se uma falhar, as outras continuam valendo.
// Os filtros de local, data e regime são aplicados na página, por isso vale trazer mais vagas do que cabem na tela.

const text = value => (value == null ? '' : String(value).trim())

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error('status ' + response.status)
  return response.json()
}

/** Remotive: vagas remotas, a maioria internacional. */
async function remotive(query) {
  const url = new URL('https://remotive.com/api/remote-jobs')
  url.searchParams.set('search', query)
  url.searchParams.set('limit', '100')
  const { jobs } = await getJson(url)
  return jobs.slice(0, 100).map(job => ({
    title: text(job.title), company: text(job.company_name), location: text(job.candidate_required_location),
    url: text(job.url), description: text(job.description), date: text(job.publication_date), source: 'Remotive',
    type: text(job.job_type), salary: text(job.salary), model: 'remoto',
  }))
}

const gupyContracts = {
  vacancy_type_effective: 'integral', vacancy_type_internship: 'estagio', vacancy_type_apprentice: 'estagio', vacancy_type_summer: 'estagio',
  vacancy_legal_entity: 'pj', vacancy_type_autonomous: 'pj', vacancy_type_outsource: 'contrato', vacancy_type_temporary: 'temporario',
  vacancy_type_freelancer: 'freelance',
}
const gupyModels = { remote: 'remoto', hybrid: 'hibrido', 'on-site': 'presencial' }

/** Gupy: o portal de vagas do ATS mais usado no Brasil. */
async function gupy(query) {
  const url = new URL('https://portal.api.gupy.io/api/v1/jobs')
  url.searchParams.set('jobName', query)
  url.searchParams.set('limit', '100')
  url.searchParams.set('offset', '0')
  let body
  try { body = await getJson(url) } catch {
    url.searchParams.set('limit', '10') // se o portal recusar o lote grande, fica com a primeira página
    body = await getJson(url)
  }
  if (!Array.isArray(body?.data)) throw new Error('formato inesperado')
  return body.data.map(job => ({
    title: text(job.name), company: text(job.careerPageName),
    location: [job.city, job.state, job.country].map(text).filter(Boolean).join(', ') || (job.isRemoteWork ? 'Remoto' : ''),
    url: text(job.jobUrl), description: text(job.description), date: text(job.publishedDate), source: 'Gupy',
    type: gupyContracts[job.type] ?? '', salary: '', model: gupyModels[job.workplaceType] ?? (job.isRemoteWork ? 'remoto' : ''),
  }))
}

const sources = [['Gupy', gupy], ['Remotive', remotive]]

export default async function radar(request) {
  const query = new URL(request.url).searchParams.get('q')?.trim()
  if (request.method !== 'GET' || !query || query.length > 120) return new Response(null, { status: 400 })
  const settled = await Promise.allSettled(sources.map(([, search]) => search(query)))
  const fontes = sources.map(([nome], i) => ({ nome, ok: settled[i].status === 'fulfilled', total: settled[i].status === 'fulfilled' ? settled[i].value.length : 0 }))
  if (!fontes.some(fonte => fonte.ok)) return new Response(null, { status: 502 })
  const vagas = settled.flatMap(result => (result.status === 'fulfilled' ? result.value : [])).filter(job => job.title && /^https?:\/\//i.test(job.url))
  // Só guarda em cache a resposta completa; se uma fonte falhou, a próxima busca tenta de novo.
  return Response.json({ vagas, fontes }, { headers: { 'Cache-Control': fontes.every(fonte => fonte.ok) ? 'public, max-age=3600' : 'no-store' } })
}
