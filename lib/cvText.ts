// Texto do currículo: limpeza para ATS, contagem de bullets e leitura da estrutura. Regras puras, sem tela.

const pictographs = new RegExp('\\p{Extended_Pictographic}|\\uFE0F', 'gu')

/** Deixa o texto no formato que os parsers de ATS leem sem erro: sem ícones, tabelas, linhas horizontais, marcadores especiais ou espaços exóticos. */
export function cleanForAts(text: string) {
  return text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '') // caracteres invisíveis
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000\t]/g, ' ') // espaços exóticos e tabulações
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'") // aspas simples tipográficas
    .replace(/[\u201C\u201D\u201E\u2033\u00AB\u00BB]/g, '"') // aspas duplas tipográficas
    .replace(/[\u2010-\u2015\u2212]/g, '-') // travessões e hifens especiais
    .replace(/\u2026/g, '...') // reticências em um só caractere
    .replace(/^ *#{1,6} +/gm, '') // títulos em markdown
    .replace(/^ *\|?[ :|-]*-[ :|-]*\|[ :|-]*$/gm, '') // linha divisória de tabela
    .replace(/^ *\|(.+)\| *$/gm, (_, cells: string) => cells.split('|').map(cell => cell.trim()).filter(Boolean).join(', ')) // linha de tabela vira texto corrido
    .replace(/^ *(?:[-_=~*#.] ?){3,} *$/gm, '') // linhas horizontais e separadores
    .replace(/\*\*/g, '') // negrito em markdown
    .replace(/^ *(?:[\u2022\u25CF\u25CB\u25E6\u25AA\u25AB\u25A0\u25A1\u25C6\u25C7\u25BA\u25B6\u27A4\u27A2\u27A3\u2794\u2192\u21D2\u2713\u2714\u2605\u2606\u2756\u29BF\u2981\u25C9\u00B7\u2219\u2023\u2043\uE000-\uF8FF*]|[§Øü](?= )) */gm, '- ') // marcadores no início da linha, inclusive os de fontes de símbolos
    .replace(/^ *-(?=[A-ZÀ-Ý])/gm, '- ') // hífen colado na palavra
    .replace(/[\uE000-\uF8FF]/g, '') // glifos de fontes de símbolos no meio do texto
    .replace(/ *[\u2022\u00B7\u2219] */g, ', ') // separadores no meio da linha
    .replace(/[\u2500-\u259F]/g, '') // linhas e caixas
    .replace(pictographs, '') // ícones e emojis
    .replace(/ +$/gm, '')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export const countBullets = (text: string) => cleanForAts(text).split('\n').filter(line => /^- /.test(line)).length
export const countWords = (text: string) => (text.trim().match(/\S+/g) || []).length

/** Quantos bullets há em cada bloco do currículo, com a linha que vem antes do bloco como referência. */
export function bulletOutline(text: string) {
  const groups: { depois_de: string; bullets: number }[] = []
  let anchor = '', open: { depois_de: string; bullets: number } | null = null, afterBullet = false
  cleanForAts(text).split('\n').forEach(raw => {
    const line = raw.trim()
    if (!line) { afterBullet = false; return }
    if (/^- /.test(line)) {
      if (!open) { open = { depois_de: anchor.slice(0, 90), bullets: 0 }; groups.push(open) }
      open.bullets += 1; afterBullet = true
      return
    }
    if (afterBullet && /^[a-zà-ÿ(]/.test(line)) return // continuação do bullet anterior, quebrada na extração do arquivo
    anchor = line; open = null; afterBullet = false
  })
  return groups
}

/** "role" é a linha de empresa, cargo e período: um texto curto seguido de bullets. */
export interface CvLine { kind: 'name' | 'heading' | 'role' | 'bullet' | 'text' | 'blank'; text: string }

const sectionTitles = /^(resumo( profissional| executivo)?|objetivo( profissional)?|perfil( profissional)?|sobre( mim)?|qualifica[cç][oõ]es|experi[eê]ncias?( profissiona(l|is))?|hist[oó]rico profissional|forma[cç][aã]o( acad[eê]mica)?|educa[cç][aã]o|compet[eê]ncias( t[eé]cnicas)?|habilidades( t[eé]cnicas)?|conhecimentos|idiomas|certifica[cç][oõ]es|cursos( complementares)?|projetos|pr[eê]mios|publica[cç][oõ]es|voluntariado|informa[cç][oõ]es adicionais|contato|summary|professional summary|profile|objective|(work |professional )?experience|employment history|education|skills|technical skills|core competencies|languages|certifications|courses|projects|awards|publications|volunteering|additional information|contact)\s*:?$/i

function isHeading(line: string) {
  if (line.length > 60) return false
  if (sectionTitles.test(line)) return true
  const letters = line.replace(/[^A-Za-zÀ-ÿ]/g, '')
  return letters.length >= 4 && line === line.toUpperCase() && !/[.;,]$/.test(line) && !/\d{4}/.test(line)
}

/** Lê o texto do currículo linha a linha: nome, títulos de seção, bullets e texto corrido. */
export function parseCv(text: string): CvLine[] {
  const lines: CvLine[] = []
  cleanForAts(text).split('\n').forEach(raw => {
    const line = raw.trim()
    if (!line) { if (lines.length && lines[lines.length - 1].kind !== 'blank') lines.push({ kind: 'blank', text: '' }); return }
    if (/^- /.test(line)) { lines.push({ kind: 'bullet', text: line.slice(2).trim() }); return }
    if (!lines.length && line.length <= 70 && !sectionTitles.test(line)) { lines.push({ kind: 'name', text: line }); return }
    lines.push({ kind: isHeading(line) ? 'heading' : 'text', text: line })
  })
  while (lines.length && lines[lines.length - 1].kind === 'blank') lines.pop()
  lines.forEach((line, i) => { if (line.kind === 'text' && line.text.length <= 110 && lines[i + 1]?.kind === 'bullet') line.kind = 'role' })
  return lines
}

/**
 * Texto de PDF vem com uma linha por linha visual. Junta as continuações, para cada bullet e cada parágrafo
 * voltarem a ser uma linha só. Continua na linha anterior quem começa em minúscula depois de uma linha média,
 * ou quem vem depois de uma linha que chegou à margem; marcadores, títulos e pontuação final encerram a linha.
 */
export function joinWrappedLines(text: string) {
  const lines = cleanForAts(text).split('\n')
  const longest = lines.reduce((max, line) => Math.max(max, line.length), 0)
  const out: string[] = []
  let lastPiece = ''
  lines.forEach(raw => {
    const line = raw.trim()
    const previous = out.length ? out[out.length - 1] : ''
    const continues = Boolean(line) && Boolean(previous) && out.length > 1
      && !/^- /.test(line) && !isHeading(line) && !isHeading(previous) && !/[.!?:;]$/.test(previous)
      && (lastPiece.length >= Math.max(40, longest * 0.8) || (/^[a-zà-ÿ]/.test(line) && lastPiece.length >= longest * 0.5))
    if (continues) out[out.length - 1] = previous + (/[a-zà-ÿ]-$/.test(previous) && /^[a-zà-ÿ]/.test(line) ? '' : ' ') + line
    else out.push(line)
    lastPiece = line
  })
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

// ------------------------------------------------------------------------------------- reescrita por linhas

/** Uma alteração pedida pela IA: troca o texto de uma linha ou inclui uma linha logo abaixo dela. */
export interface LineEdit { linha: number; acao: 'substituir' | 'inserir_abaixo'; texto: string; itens: string[]; justificativa_ats: string }
export interface AppliedEdit { linha: number; acao: 'substituir' | 'inserir_abaixo'; original: string; novo: string; itens: string[]; justificativa_ats: string }
export interface EditResult { text: string; applied: AppliedEdit[]; rejected: { linha: number; motivo: string }[] }

/** O currículo com o número de cada linha, para a IA dizer exatamente qual linha muda. */
export function numberedCv(base: string) {
  return base.split('\n').map((line, i) => (line.trim() ? `[${i + 1}] ${line}` : '')).filter(Boolean).join('\n')
}

const numbersIn = (text: string): string[] => text.match(/\d+(?:[.,]\d+)*/g) || []
export const MAX_NEW_LINES = 2

/**
 * Aplica as alterações sobre o currículo original, linha a linha. O que não foi alterado fica idêntico.
 * Uma linha continua sendo uma linha e um bullet continua sendo um bullet, então a quantidade de bullets não muda.
 * São recusadas as alterações que apagam um número do currículo, encurtam o trecho ou o deixam muito mais longo.
 */
export function applyEdits(base: string, edits: LineEdit[]): EditResult {
  const lines = base.split('\n')
  const replaced: Record<number, AppliedEdit> = {}
  const inserted: Record<number, AppliedEdit[]> = {}
  const rejected: EditResult['rejected'] = []
  let added = 0
  edits.forEach(edit => {
    const n = Math.round(Number(edit?.linha))
    const refuse = (motivo: string) => { rejected.push({ linha: n, motivo }) }
    const original = lines[n - 1]
    if (!Number.isFinite(n) || original === undefined || !original.trim()) return refuse('a linha indicada não existe no currículo')
    const clean = cleanForAts(String(edit.texto ?? '')).replace(/\s*\n\s*/g, ' ').replace(/^\[\d+\]\s*/, '').trim()
    if (!clean.replace(/^- */, '')) return refuse('a alteração veio sem texto')
    const itens = (Array.isArray(edit.itens) ? edit.itens : []).map(String)
    const justificativa_ats = String(edit.justificativa_ats ?? '').trim()
    if (edit.acao === 'inserir_abaixo') {
      if (added >= MAX_NEW_LINES) return refuse('passou do limite de linhas novas')
      added += 1
      ;(inserted[n] = inserted[n] || []).push({ linha: n, acao: 'inserir_abaixo', original: '', novo: clean.replace(/^- +/, ''), itens, justificativa_ats })
      return
    }
    const novo = /^- /.test(original) ? '- ' + clean.replace(/^- */, '') : clean.replace(/^- +/, '')
    if (novo === original) return refuse('o texto novo é igual ao original')
    const lost = numbersIn(original).filter(number => !numbersIn(novo).includes(number))
    if (lost.length) return refuse(`apagou do currículo o número ${lost.join(', ')}`)
    if (countWords(original) >= 8 && countWords(novo) < countWords(original) * 0.7) return refuse('encurtou o trecho em vez de alinhar')
    if (novo.length > original.length * 1.8 + 60) return refuse('deixou o trecho muito mais longo que o original')
    const earlier = replaced[n]
    replaced[n] = { linha: n, acao: 'substituir', original, novo, itens: earlier ? Array.from(new Set([...earlier.itens, ...itens])) : itens, justificativa_ats }
  })
  const out: string[] = []
  const applied: AppliedEdit[] = []
  lines.forEach((line, i) => {
    const n = i + 1
    if (replaced[n]) { out.push(replaced[n].novo); applied.push(replaced[n]) } else out.push(line)
    ;(inserted[n] || []).forEach(extra => { out.push(extra.novo); applied.push(extra) })
  })
  return { text: out.join('\n'), applied, rejected }
}
