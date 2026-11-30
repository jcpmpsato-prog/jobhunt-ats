export default async function radar(request) {
  const query = new URL(request.url).searchParams.get('q')?.trim()
  if (request.method !== 'GET' || !query || query.length > 120) return new Response(null, { status: 400 })
  const url = new URL('https://remotive.com/api/remote-jobs')
  url.searchParams.set('search', query)
  url.searchParams.set('limit', '100')
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) })
    if (!response.ok) throw new Error()
    const { jobs } = await response.json()
    // Até 100 vagas: os filtros de local, data e regime são aplicados na página, então vale trazer mais do que cabe na tela.
    return Response.json(jobs.slice(0, 100).map(job => ({
      title: job.title, company: job.company_name, location: job.candidate_required_location,
      url: job.url, description: job.description, date: job.publication_date, source: 'Remotive',
      type: job.job_type, salary: job.salary,
    })), { headers: { 'Cache-Control': 'public, max-age=3600' } })
  } catch { return new Response(null, { status: 502 }) }
}
