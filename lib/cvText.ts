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
    .replace(/^ *[\u2022\u25CF\u25CB\u25E6\u25AA\u25AB\u25A0\u25A1\u25C6\u25C7\u25BA\u25B6\u27A4\u2794\u2192\u2713\u2714\u2605\u2606\u00B7\u2219\u2023\u2043*] */gm, '- ') // marcadores no início da linha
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

export interface CvLine { kind: 'name' | 'heading' | 'bullet' | 'text' | 'blank'; text: string }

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
  return lines
}
