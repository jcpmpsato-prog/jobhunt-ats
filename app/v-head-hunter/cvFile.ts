// Currículo no formato que os ATS leem sem erro: texto real em uma coluna, fonte padrão,
// títulos em negrito, marcadores com hífen. Sem tabelas, colunas, linhas horizontais, ícones, cabeçalho ou rodapé.
import { cleanForAts, parseCv, type CvLine } from '../../lib/cvText'
import { pdfSafe, saveBlob } from './report'

const PT = 0.3528
const sizes = [11, 10.5, 10, 9.5, 9]
const SIDE = 18, EDGE = 16 // margens em milímetros
const SPACING = 1.25

type PdfClass = typeof import('jspdf').jsPDF

function renderCv(Pdf: PdfClass, lines: CvLine[], size: number) {
  const doc = new Pdf({ unit: 'mm', format: 'a4' })
  const width = 210 - SIDE * 2, bottom = 297 - EDGE
  const pitch = (points: number) => points * PT * SPACING
  let y = EDGE
  doc.setTextColor(0, 0, 0)
  const row = (text: string, x: number, points: number) => {
    if (y + pitch(points) > bottom) { doc.addPage(); y = EDGE }
    doc.text(text, x, y + points * PT * 0.82); y += pitch(points)
  }
  const block = (text: string, points: number, style: 'normal' | 'bold', marker = '') => {
    doc.setFont('helvetica', style); doc.setFontSize(points)
    const indent = marker ? doc.getTextWidth(marker) : 0
    const parts: string[] = doc.splitTextToSize(pdfSafe(text), width - indent)
    parts.forEach((part, i) => row(i === 0 ? marker + part : part, SIDE + (i === 0 ? 0 : indent), points))
  }
  lines.forEach(line => {
    if (line.kind === 'blank') { if (y > EDGE) y += pitch(size) * 0.5; return }
    if (line.kind === 'name') { block(line.text, size + 5, 'bold'); y += 1; return }
    if (line.kind === 'heading') {
      if (y > EDGE) y += pitch(size) * 0.3
      if (y + pitch(size + 1) + pitch(size) * 2 > bottom) { doc.addPage(); y = EDGE } // o título não fica sozinho no fim da página
      block(line.text, size + 1, 'bold'); y += 0.5
      return
    }
    block(line.text, size, 'normal', line.kind === 'bullet' ? '- ' : '')
  })
  return doc
}

/** Monta o PDF na maior fonte (de 11 a 9) que mantém o currículo em até 2 páginas. */
export async function buildCvPdf(text: string) {
  const { jsPDF } = await import('jspdf')
  const lines = parseCv(text)
  let doc = renderCv(jsPDF, lines, sizes[0]), size = sizes[0]
  for (let i = 1; i < sizes.length && doc.getNumberOfPages() > 2; i += 1) { size = sizes[i]; doc = renderCv(jsPDF, lines, size) }
  return { doc, pages: doc.getNumberOfPages(), size }
}

/** Quantas páginas o currículo ocupa no arquivo final e com qual tamanho de fonte. */
export async function measureCv(text: string) {
  const { pages, size } = await buildCvPdf(text)
  return { pages, size }
}

async function buildCvDocx(text: string, size: number) {
  const { Document, Packer, Paragraph, TextRun, LineRuleType } = await import('docx')
  const twips = (points: number) => Math.round(points * SPACING * 20)
  const mm = (value: number) => Math.round((value / 25.4) * 1440)
  let gap = 0
  const children: InstanceType<typeof Paragraph>[] = []
  parseCv(text).forEach(line => {
    if (line.kind === 'blank') { gap += Math.round(twips(size) / 2); return }
    const points = line.kind === 'name' ? size + 5 : line.kind === 'heading' ? size + 1 : size
    const before = gap + (line.kind === 'heading' && children.length ? Math.round(twips(size) * 0.3) : 0)
    gap = 0
    children.push(new Paragraph({
      spacing: { before, after: line.kind === 'name' ? 60 : line.kind === 'heading' ? 30 : 0, line: twips(points), lineRule: LineRuleType.EXACT },
      indent: line.kind === 'bullet' ? { left: 190, hanging: 190 } : undefined,
      keepNext: line.kind === 'heading',
      children: [new TextRun({ text: (line.kind === 'bullet' ? '- ' : '') + line.text, font: 'Arial', size: Math.round(points * 2), bold: line.kind === 'name' || line.kind === 'heading', color: '000000' })],
    }))
  })
  const doc = new Document({
    creator: '', title: 'Currículo',
    styles: { default: { document: { run: { font: 'Arial', size: Math.round(size * 2) } } } },
    sections: [{ properties: { page: { margin: { top: mm(EDGE), bottom: mm(EDGE), left: mm(SIDE), right: mm(SIDE) } } }, children }],
  })
  return Packer.toBlob(doc)
}

export const cvFileName = 'CV-otimizado-ATS'

/** Baixa o currículo em PDF, Word ou texto puro. Devolve as páginas e a fonte usadas no arquivo. */
export async function downloadCv(format: 'pdf' | 'docx' | 'txt', text: string) {
  if (format === 'txt') { saveBlob(new Blob([cleanForAts(text)], { type: 'text/plain;charset=utf-8' }), cvFileName + '.txt'); return null }
  const { doc, pages, size } = await buildCvPdf(text)
  if (format === 'pdf') doc.save(cvFileName + '.pdf')
  else saveBlob(await buildCvDocx(text, size), cvFileName + '.docx')
  return { pages, size }
}
