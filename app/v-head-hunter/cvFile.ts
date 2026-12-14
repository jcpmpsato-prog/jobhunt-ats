// Currículo no formato que os ATS leem sem erro: texto real em uma coluna, fonte padrão,
// títulos em negrito, marcadores com hífen. Sem tabelas, colunas, linhas horizontais, ícones, cabeçalho ou rodapé.
import { cleanForAts, parseCv, type CvLine } from '../../lib/cvText'
import { pdfSafe, saveBlob } from './report'

const PT = 0.3528

/** Tamanho da fonte (pt), entrelinha e margens (mm). */
export interface CvLayout { size: number; spacing: number; side: number; edge: number }

/**
 * Do mais arejado ao mais compacto. O currículo usa o primeiro formato em que cabe em até 2 páginas:
 * um currículo de 2 páginas continua ocupando 2 páginas, e um mais longo é acomodado sem cortar conteúdo.
 */
export const cvLayouts: CvLayout[] = [
  { size: 12, spacing: 1.4, side: 25, edge: 22 },
  { size: 11.5, spacing: 1.35, side: 22, edge: 20 },
  { size: 11, spacing: 1.3, side: 20, edge: 18 },
  { size: 10.5, spacing: 1.25, side: 18, edge: 16 },
  { size: 10, spacing: 1.22, side: 18, edge: 16 },
  { size: 9.5, spacing: 1.18, side: 16, edge: 14 },
  { size: 9, spacing: 1.15, side: 15, edge: 13 },
]

type PdfClass = typeof import('jspdf').jsPDF

function renderCv(Pdf: PdfClass, lines: CvLine[], layout: CvLayout) {
  const { size, spacing, side, edge } = layout
  const doc = new Pdf({ unit: 'mm', format: 'a4' })
  const width = 210 - side * 2, bottom = 297 - edge
  const pitch = (points: number) => points * PT * spacing
  let y = edge
  doc.setTextColor(0, 0, 0)
  const row = (text: string, x: number, points: number) => {
    if (y + pitch(points) > bottom) { doc.addPage(); y = edge }
    doc.text(text, x, y + points * PT * 0.82); y += pitch(points)
  }
  const block = (text: string, points: number, style: 'normal' | 'bold', marker = '') => {
    doc.setFont('helvetica', style); doc.setFontSize(points)
    const indent = marker ? doc.getTextWidth(marker) : 0
    const parts: string[] = doc.splitTextToSize(pdfSafe(text), width - indent)
    parts.forEach((part, i) => row(i === 0 ? marker + part : part, side + (i === 0 ? 0 : indent), points))
  }
  lines.forEach((line, i) => {
    if (line.kind === 'blank') { if (y > edge) y += pitch(size) * 0.5; return }
    if (line.kind === 'name') { block(line.text, size + 5, 'bold'); y += 1; return }
    if (line.kind === 'role') {
      if (y > edge && lines[i - 1]?.kind === 'bullet') y += pitch(size) * 0.4 // respiro entre uma experiência e a seguinte
      if (y + pitch(size) * 3 > bottom) { doc.addPage(); y = edge } // empresa e cargo não ficam sozinhos no fim da página
      block(line.text, size, 'bold')
      return
    }
    if (line.kind === 'heading') {
      if (y > edge) y += pitch(size) * 0.3
      if (y + pitch(size + 1) + pitch(size) * 2 > bottom) { doc.addPage(); y = edge } // o título não fica sozinho no fim da página
      block(line.text, size + 1, 'bold'); y += 0.5
      return
    }
    block(line.text, size, 'normal', line.kind === 'bullet' ? '- ' : '')
  })
  return doc
}

/** Monta o PDF no formato mais arejado em que o currículo cabe em até 2 páginas. */
export async function buildCvPdf(text: string) {
  const { jsPDF } = await import('jspdf')
  const lines = parseCv(text)
  let layout = cvLayouts[0], doc = renderCv(jsPDF, lines, layout)
  for (let i = 1; i < cvLayouts.length && doc.getNumberOfPages() > 2; i += 1) { layout = cvLayouts[i]; doc = renderCv(jsPDF, lines, layout) }
  return { doc, pages: doc.getNumberOfPages(), size: layout.size, layout }
}

/** Quantas páginas o currículo ocupa no arquivo final e com qual tamanho de fonte. */
export async function measureCv(text: string) {
  const { pages, size } = await buildCvPdf(text)
  return { pages, size }
}

async function buildCvDocx(text: string, layout: CvLayout) {
  const { Document, Packer, Paragraph, TextRun, LineRuleType } = await import('docx')
  const { size, spacing, side, edge } = layout
  const twips = (points: number) => Math.round(points * spacing * 20)
  const mm = (value: number) => Math.round((value / 25.4) * 1440)
  let gap = 0
  const children: InstanceType<typeof Paragraph>[] = []
  const parsed = parseCv(text)
  parsed.forEach((line, i) => {
    if (line.kind === 'blank') { gap += Math.round(twips(size) / 2); return }
    const points = line.kind === 'name' ? size + 5 : line.kind === 'heading' ? size + 1 : size
    const before = gap + (line.kind === 'heading' && children.length ? Math.round(twips(size) * 0.3) : 0) + (line.kind === 'role' && parsed[i - 1]?.kind === 'bullet' ? Math.round(twips(size) * 0.4) : 0)
    gap = 0
    children.push(new Paragraph({
      spacing: { before, after: line.kind === 'name' ? 60 : line.kind === 'heading' ? 30 : 0, line: twips(points), lineRule: LineRuleType.EXACT },
      indent: line.kind === 'bullet' ? { left: 190, hanging: 190 } : undefined,
      keepNext: line.kind === 'heading' || line.kind === 'role',
      children: [new TextRun({ text: (line.kind === 'bullet' ? '- ' : '') + line.text, font: 'Arial', size: Math.round(points * 2), bold: line.kind === 'name' || line.kind === 'heading' || line.kind === 'role', color: '000000' })],
    }))
  })
  const doc = new Document({
    creator: '', title: 'Currículo',
    styles: { default: { document: { run: { font: 'Arial', size: Math.round(size * 2) } } } },
    sections: [{ properties: { page: { margin: { top: mm(edge), bottom: mm(edge), left: mm(side), right: mm(side) } } }, children }],
  })
  // Tipo declarado explicitamente: o navegador grava o arquivo como documento do Word (.docx, Office Open XML).
  return new Blob([await Packer.toBlob(doc)], { type: docxMime })
}

export const docxMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export const cvFileName = 'CV-otimizado-ATS'

/** Nome do arquivo baixado: "CV - Nome do Candidato" quando a primeira linha do currículo traz o nome. */
export function cvFileBase(text: string) {
  const name = parseCv(text).find(line => line.kind === 'name')?.text ?? ''
  const safe = name.replace(/[\\/:*?"<>|\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim()
  return safe && /[A-Za-zÀ-ÿ]/.test(safe) ? 'CV - ' + safe : cvFileName
}

/** Baixa o currículo em PDF, Word ou texto puro. Devolve o nome do arquivo e, em PDF e Word, as páginas e a fonte usadas. */
export async function downloadCv(format: 'pdf' | 'docx' | 'txt', text: string) {
  const file = cvFileBase(text) + '.' + format
  if (format === 'txt') { saveBlob(new Blob([cleanForAts(text)], { type: 'text/plain;charset=utf-8' }), file); return { file, pages: 0, size: 0 } }
  const { doc, pages, size, layout } = await buildCvPdf(text)
  if (format === 'pdf') doc.save(file)
  else saveBlob(await buildCvDocx(text, layout), file)
  return { file, pages, size }
}
