// Relatórios para baixar em PDF e Word, no mesmo formato visual da tela:
// faixa de título, resumo em uma frase, barras de indicadores, cartões curtos e o próximo passo em destaque.
import { level, nextGoal, percent, rankingStats, type RankingData, type SectionData } from './Cards'

export type ReportBlock =
  | { kind: 'section'; title: string; data: SectionData }
  | { kind: 'ranking'; data: RankingData; local: boolean }

export interface ReportDoc { title: string; subtitle: string; blocks: ReportBlock[] }

type Rgb = [number, number, number]
const navy: Rgb = [11, 29, 56], ink: Rgb = [18, 41, 74], body: Rgb = [51, 65, 85], muted: Rgb = [100, 116, 139], brass: Rgb = [201, 164, 92]
const sky: Rgb = [199, 218, 243], track: Rgb = [228, 233, 241], paper: Rgb = [243, 245, 249], white: Rgb = [255, 255, 255]
const palette: { bar: Rgb; bg: Rgb; accent: Rgb }[] = [
  { bar: [59, 130, 246], bg: [239, 245, 255], accent: [29, 95, 209] },
  { bar: [16, 185, 129], bg: [236, 251, 243], accent: [11, 138, 95] },
  { bar: [168, 85, 247], bg: [248, 243, 255], accent: [126, 51, 201] },
  { bar: [249, 115, 22], bg: [255, 246, 234], accent: [180, 80, 12] },
]
const fit: Record<string, { solid: Rgb; bg: Rgb; text: Rgb }> = {
  good: { solid: [22, 163, 74], bg: [232, 247, 238], text: [21, 128, 61] },
  mid: { solid: [245, 158, 11], bg: [254, 243, 219], text: [180, 83, 9] },
  low: { solid: [220, 38, 38], bg: [253, 236, 236], text: [185, 28, 28] },
}
const hex = (color: Rgb) => color.map(part => part.toString(16).padStart(2, '0')).join('').toUpperCase()

/** As fontes padrão do PDF só têm os caracteres latinos; o resto é trocado por um equivalente simples. */
export function pdfSafe(text: unknown) {
  return String(text ?? '')
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u25CF\u25AA]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/[\u00A0\u2000-\u200A\u202F]/g, ' ')
    .replace(/[^\n -~\u00A1-\u00FF]/g, '')
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url; link.download = name; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

const today = () => new Date().toLocaleDateString('pt-BR')

export async function downloadReport(format: 'pdf' | 'docx', report: ReportDoc) {
  const name = 'V-Head-Hunter - ' + report.title
  if (format === 'pdf') (await buildPdf(report)).save(name + '.pdf')
  else saveBlob(await buildDocx(report), name + '.docx')
}

// ---------------------------------------------------------------------------------------------------------- PDF

const PT = 0.3528 // milímetros por ponto tipográfico
const W = 210, H = 297, M = 16, CW = W - M * 2, BOTTOM = H - 18

export async function buildPdf(report: ReportDoc) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  let y = 0

  const font = (size: number, style: 'normal' | 'bold' = 'normal') => { doc.setFont('helvetica', style); doc.setFontSize(size) }
  const wrap = (text: unknown, width: number, size: number, style: 'normal' | 'bold' = 'normal'): string[] => {
    const clean = pdfSafe(text).trim()
    if (!clean) return []
    font(size, style)
    return doc.splitTextToSize(clean, width)
  }
  const pitch = (size: number) => size * PT * 1.38
  const heightOf = (lines: string[], size: number) => lines.length * pitch(size)
  /** Escreve as linhas a partir do topo informado e devolve a altura usada. */
  const write = (lines: string[], x: number, top: number, size: number, style: 'normal' | 'bold', color: Rgb, align: 'left' | 'right' | 'center' = 'left') => {
    font(size, style); doc.setTextColor(color[0], color[1], color[2])
    lines.forEach((line, i) => doc.text(line, x, top + size * PT * 0.82 + i * pitch(size), { align }))
    return heightOf(lines, size)
  }
  const box = (x: number, top: number, width: number, height: number, color: Rgb, radius = 2.4) => {
    doc.setFillColor(color[0], color[1], color[2]); doc.roundedRect(x, top, width, height, radius, radius, 'F')
  }
  const need = (height: number) => { if (y + height > BOTTOM) { doc.addPage(); y = 18 } }
  const bar = (x: number, top: number, width: number, value: number, color: Rgb, height = 2.8) => {
    box(x, top, width, height, track, height / 2)
    const filled = Math.max(value > 0 ? height : 0, (width * Math.min(100, value)) / 100)
    if (filled > 0) box(x, top, filled, height, color, height / 2)
  }
  const caption = (text: string, color: Rgb) => { need(12); y += write([pdfSafe(text).toUpperCase()], M, y, 8.5, 'bold', color) + 2.5 }

  /** Etiquetas em linha, quebrando quando não cabem. */
  const chipRows = (items: string[], width: number, size = 8) => {
    font(size, 'bold')
    const rows: { text: string; width: number }[][] = [[]]
    let used = 0
    items.map(item => pdfSafe(item).trim()).filter(Boolean).forEach(item => {
      const text = doc.getTextWidth(item) > width - 6 ? doc.splitTextToSize(item, width - 8)[0] + '...' : item
      const chip = doc.getTextWidth(text) + 5
      if (used && used + chip > width) { rows.push([]); used = 0 }
      rows[rows.length - 1].push({ text, width: chip }); used += chip + 1.8
    })
    return rows.filter(row => row.length)
  }
  const chipLine = 6.4
  const drawChips = (rows: { text: string; width: number }[][], x: number, top: number, background: Rgb, color: Rgb, size = 8) => {
    rows.forEach((row, r) => {
      let cx = x
      row.forEach(chip => {
        box(cx, top + r * chipLine, chip.width, 5, background, 1.4)
        write([chip.text], cx + 2.5, top + r * chipLine + 1.05, size, 'bold', color)
        cx += chip.width + 1.8
      })
    })
  }
  const flowChips = (items: string[], background: Rgb, color: Rgb) => {
    chipRows(items, CW).forEach(row => { need(chipLine); drawChips([row], M, y, background, color); y += chipLine })
    y += 2
  }

  // Faixa de título
  box(0, 0, W, 36, navy, 0)
  box(0, 36, W, 1.2, brass, 0)
  write(['V-HEAD HUNTER'], M, 8, 8.5, 'bold', brass)
  write([today()], W - M, 8, 8.5, 'normal', sky, 'right')
  write(wrap(report.title, CW, 18, 'bold').slice(0, 1), M, 14.5, 18, 'bold', white)
  write(wrap(report.subtitle, CW, 9.5).slice(0, 1), M, 25.5, 9.5, 'normal', sky)
  y = 46

  function section(title: string, data: SectionData, index: number) {
    const tone = palette[index % palette.length]
    need(34)
    box(M, y, 1.7, 7.2, tone.bar, 0.6)
    write(wrap(title, CW - 50, 14, 'bold').slice(0, 1), M + 5, y + 0.4, 14, 'bold', ink)
    const tag = pdfSafe(data.etiqueta).trim()
    if (tag) {
      font(8, 'bold')
      const width = doc.getTextWidth(tag) + 7
      box(W - M - width, y + 0.6, width, 6, tone.bg, 3)
      write([tag], W - M - width / 2, y + 2.1, 8, 'bold', tone.accent, 'center')
    }
    y += 11.5

    const lead = wrap(data.resumo, CW, 11.5, 'bold')
    if (lead.length) { need(heightOf(lead, 11.5) + 3); y += write(lead, M, y, 11.5, 'bold', ink) + 4 }

    // Indicadores em duas colunas: nome, valor, barra e leitura.
    const meters = data.indicadores ?? []
    const gap = 9, half = (CW - gap) / 2
    for (let i = 0; i < meters.length; i += 2) {
      const pair = meters.slice(i, i + 2).map(meter => ({ meter, label: wrap(meter.rotulo, half - 22, 9, 'bold') }))
      const labelHeight = Math.max(...pair.map(cell => heightOf(cell.label, 9)), pitch(9))
      const rowHeight = labelHeight + 1.6 + 2.8 + 1.4 + pitch(8) + 3
      need(rowHeight)
      pair.forEach((cell, column) => {
        const x = M + column * (half + gap), value = percent(cell.meter.valor)
        write(cell.label, x, y, 9, 'bold', ink)
        font(8, 'normal'); const unit = doc.getTextWidth('/100')
        write(['/100'], x + half, y + 0.9, 8, 'normal', muted, 'right')
        write([String(value)], x + half - unit - 0.6, y - 0.6, 12, 'bold', tone.accent, 'right')
        bar(x, y + labelHeight + 1.6, half, value, tone.bar)
        write(wrap(cell.meter.leitura, half, 8).slice(0, 1), x, y + labelHeight + 1.6 + 2.8 + 1.4, 8, 'normal', muted)
      })
      y += rowHeight
    }
    if (meters.length) y += 2

    // Cartões lado a lado; o último ocupa a largura toda quando sobra sozinho.
    const cards = data.cartoes ?? []
    const plan = (card: SectionData['cartoes'][number], width: number) => {
      const inner = width - 10
      const heading = wrap(card.titulo, inner, 10.5, 'bold')
      const text = wrap(card.texto, inner, 9.5)
      const items = (card.itens ?? []).map(item => wrap(item, inner - 4.5, 9.5)).filter(lines => lines.length)
      const chips = chipRows(card.destaques ?? [], inner)
      const height = 4.5 + heightOf(heading, 10.5) + (text.length ? 1.6 + heightOf(text, 9.5) : 0)
        + items.reduce((sum, lines) => sum + 1.4 + heightOf(lines, 9.5), 0) + (chips.length ? 2.4 + chips.length * chipLine - 1.4 : 0) + 4.5
      const draw = (x: number, top: number, full: number) => {
        box(x, top, width, full, tone.bg)
        let cy = top + 4.5
        cy += write(heading, x + 5, cy, 10.5, 'bold', tone.accent)
        if (text.length) cy += 1.6 + write(text, x + 5, cy + 1.6, 9.5, 'normal', body)
        items.forEach(lines => {
          cy += 1.4
          doc.setFillColor(tone.bar[0], tone.bar[1], tone.bar[2]); doc.circle(x + 6, cy + 1.9, 0.75, 'F')
          cy += write(lines, x + 9.5, cy, 9.5, 'normal', body)
        })
        if (chips.length) drawChips(chips, x + 5, cy + 2.4, white, tone.accent)
      }
      return { height, draw }
    }
    for (let i = 0; i < cards.length; i += 2) {
      const pair = cards.slice(i, i + 2)
      const width = pair.length === 2 ? (CW - 5) / 2 : CW
      const planned = pair.map(card => plan(card, width))
      const height = Math.max(...planned.map(card => card.height))
      need(height + 4)
      planned.forEach((card, column) => card.draw(M + column * (width + 5), y, height))
      y += height + 4
    }

    const next = wrap(data.proximo_passo, CW - 12, 10.5, 'bold')
    if (next.length) {
      const height = 4.2 + pitch(7.5) + 0.8 + heightOf(next, 10.5) + 4
      need(height + 2)
      box(M, y, CW, height, tone.accent)
      write(['PRÓXIMO PASSO'], M + 6, y + 4.2, 7.5, 'bold', tone.bg)
      write(next, M + 6, y + 4.2 + pitch(7.5) + 0.8, 10.5, 'bold', white)
      y += height + 2
    }
    y += 8
  }

  function ranking(data: RankingData, local: boolean) {
    const grade = level(data.nota), colors = fit[grade.tone]
    const heading = wrap(data.titulo, CW, 14, 'bold').slice(0, 2)
    need(60)
    y += write(heading, M, y, 14, 'bold', ink) + 4

    // Nota em destaque, com a leitura geral ao lado.
    const side = CW - 50
    const lead = wrap(data.resumo, side, 10)
    const scoreHeight = Math.max(26, 4 + pitch(8) + pitch(12) + heightOf(lead, 10) + pitch(9) + (local ? pitch(8) : 0) + 4)
    box(M, y, 44, 26, colors.solid, 3)
    write([data.nota + '%'], M + 22, y + 7.5, 26, 'bold', white, 'center')
    let sy = y + 1
    sy += write(['COMPATIBILIDADE'], M + 50, sy, 8, 'bold', muted) + 0.6
    sy += write([grade.label.toUpperCase()], M + 50, sy, 12, 'bold', colors.text) + 1
    if (lead.length) sy += write(lead, M + 50, sy, 10, 'normal', body) + 1
    sy += write(wrap(nextGoal(data.nota), side, 9, 'bold'), M + 50, sy, 9, 'bold', ink)
    if (local) write(['Calculada por regras locais'], M + 50, sy + 0.8, 8, 'normal', muted)
    y += scoreHeight + 5

    // Números de leitura rápida
    const stats = rankingStats(data), tile = (CW - 3 * 4) / 4
    need(22)
    stats.forEach((stat, i) => {
      const x = M + i * (tile + 4)
      box(x, y, tile, 18, paper)
      write([pdfSafe(stat.value)], x + 4, y + 3, 14, 'bold', fit[stat.tone].text)
      write(wrap(stat.label, tile - 7, 7.5).slice(0, 2), x + 4, y + 9.6, 7.5, 'normal', muted)
    })
    y += 24

    caption('Métricas de aderência', palette[0].accent)
    const gap = 9, half = (CW - gap) / 2
    for (let i = 0; i < data.metricas.length; i += 2) {
      need(13)
      data.metricas.slice(i, i + 2).forEach((metric, column) => {
        const x = M + column * (half + gap)
        const value = metric.total ? Math.round((metric.valor / metric.total) * 100) : 0
        const tone = fit[level(value).tone]
        write([pdfSafe(metric.nome).toUpperCase()], x, y, 9, 'bold', ink)
        write([`${metric.valor}/${metric.total} (${value}%)`], x + half, y, 9, 'bold', tone.text, 'right')
        bar(x, y + 5.4, half, value, tone.solid, 3.2)
      })
      y += 13
    }
    y += 3

    const strengths = (data.pontos_fortes ?? []).map(point => wrap(point, CW - 6, 9.5)).filter(lines => lines.length)
    if (strengths.length) {
      caption('O que já joga a seu favor', fit.good.text)
      strengths.forEach(lines => {
        need(heightOf(lines, 9.5) + 1.6)
        doc.setFillColor(fit.good.solid[0], fit.good.solid[1], fit.good.solid[2]); doc.circle(M + 1.4, y + 1.9, 0.9, 'F')
        y += write(lines, M + 5, y, 9.5, 'normal', body) + 1.6
      })
      y += 3
    }

    caption('Termos presentes', palette[0].accent)
    if (data.presentes.length) flowChips(data.presentes, fit.good.bg, fit.good.text)
    else y += write(['Nenhum termo identificado'], M, y, 9, 'normal', muted) + 3
    y += 1.5
    caption('Termos ausentes', palette[0].accent)
    if (data.ausentes.length) flowChips(data.ausentes, fit.low.bg, fit.low.text)
    else y += write(['Nenhum termo ausente'], M, y, 9, 'normal', muted) + 3
    y += 1.5

    if (data.atencao.length) {
      caption('Pontos de atenção', fit.low.text)
      data.atencao.forEach(point => {
        const text = wrap(point.texto, CW - 30, 9.5)
        const label = wrap(point.rotulo, 26, 8.5, 'bold')
        const height = Math.max(heightOf(text, 9.5), heightOf(label, 8.5))
        need(height + 2.4)
        write(label, M, y + 0.3, 8.5, 'bold', muted)
        write(text, M + 30, y, 9.5, 'normal', body)
        y += height + 2.4
      })
    }
    y += 8
  }

  let sections = 0
  report.blocks.forEach(block => {
    if (block.kind === 'ranking') ranking(block.data, block.local)
    else { section(block.title, block.data, sections); sections += 1 }
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    write([pdfSafe('V-Head Hunter · ' + report.title)], M, H - 11, 8, 'normal', muted)
    write([`Página ${page} de ${pages}`], W - M, H - 11, 8, 'normal', muted, 'right')
  }
  return doc
}

// --------------------------------------------------------------------------------------------------------- Word

export async function buildDocx(report: ReportDoc) {
  const { Document, Packer, Paragraph, TextRun, ShadingType, BorderStyle } = await import('docx')
  type Para = InstanceType<typeof Paragraph>
  const shade = (color: Rgb) => ({ type: ShadingType.CLEAR, fill: hex(color), color: 'auto' })
  const run = (text: string, options: { bold?: boolean; size?: number; color?: Rgb; fill?: Rgb; italics?: boolean; spread?: number } = {}) => new TextRun({
    text, font: 'Arial', bold: options.bold, italics: options.italics, size: options.size ?? 21, characterSpacing: options.spread,
    color: options.color ? hex(options.color) : hex(body), shading: options.fill ? shade(options.fill) : undefined,
  })
  const space = String.fromCharCode(160)
  /** Barra de 0 a 100 feita de espaços coloridos: aparece igual no Word, no Google Docs e no LibreOffice. */
  const meter = (value: number, color: Rgb) => {
    const filled = percent(value)
    return [
      ...(filled ? [run(space.repeat(filled), { size: 12, fill: color, spread: 34 })] : []),
      ...(filled < 100 ? [run(space.repeat(100 - filled), { size: 12, fill: track, spread: 34 })] : []),
    ]
  }
  const out: Para[] = []
  const band = (children: InstanceType<typeof TextRun>[], after = 0) => out.push(new Paragraph({ shading: shade(navy), spacing: { before: 0, after }, indent: { left: 120, right: 120 }, children }))
  band([run('V-HEAD HUNTER', { bold: true, size: 16, color: brass })])
  band([run(report.title, { bold: true, size: 36, color: white })])
  band([run([report.subtitle, today()].filter(Boolean).join('  ·  '), { size: 18, color: sky })], 320)

  const caption = (text: string, color: Rgb) => out.push(new Paragraph({ spacing: { before: 260, after: 100 }, keepNext: true, children: [run(text.toUpperCase(), { bold: true, size: 17, color })] }))

  let sections = 0
  report.blocks.forEach(block => {
    if (block.kind === 'section') {
      const tone = palette[sections % palette.length], data = block.data
      sections += 1
      out.push(new Paragraph({
        spacing: { before: 360, after: 120 }, keepNext: true,
        border: { left: { style: BorderStyle.SINGLE, size: 30, color: hex(tone.bar), space: 8 } },
        children: [run(block.title, { bold: true, size: 30, color: ink }), ...(data.etiqueta ? [run('   '), run(' ' + data.etiqueta + ' ', { bold: true, size: 16, color: tone.accent, fill: tone.bg })] : [])],
      }))
      if (data.resumo) out.push(new Paragraph({ spacing: { after: 160 }, children: [run(data.resumo, { bold: true, size: 24, color: ink })] }))
      ;(data.indicadores ?? []).forEach(item => {
        const value = percent(item.valor)
        out.push(new Paragraph({ spacing: { before: 100, after: 20 }, keepNext: true, children: [
          run(item.rotulo, { bold: true, size: 19, color: ink }), run('   '), run(String(value), { bold: true, size: 24, color: tone.accent }), run('/100', { size: 16, color: muted }),
          ...(item.leitura ? [run('   ' + item.leitura, { size: 17, color: muted })] : []),
        ] }))
        out.push(new Paragraph({ spacing: { after: 100 }, children: meter(value, tone.bar) }))
      })
      ;(data.cartoes ?? []).forEach(card => {
        const inside = { shading: shade(tone.bg), indent: { left: 160, right: 160 } }
        out.push(new Paragraph({ ...inside, spacing: { before: 200, after: 40 }, keepNext: true, children: [run(card.titulo, { bold: true, size: 22, color: tone.accent })] }))
        if (card.texto) out.push(new Paragraph({ ...inside, spacing: { after: 40 }, children: [run(card.texto, { size: 20 })] }))
        ;(card.itens ?? []).forEach(item => out.push(new Paragraph({ ...inside, spacing: { after: 30 }, indent: { left: 420, right: 160, hanging: 220 }, children: [run('•  ', { bold: true, size: 20, color: tone.bar }), run(item, { size: 20 })] })))
        if ((card.destaques ?? []).length) out.push(new Paragraph({ ...inside, spacing: { after: 40 }, children: card.destaques.reduce<InstanceType<typeof TextRun>[]>((runs, chip) => [...runs, run(' ' + chip + ' ', { bold: true, size: 17, color: tone.accent, fill: white }), run('  ', { size: 17 })], []) }))
      })
      if (data.proximo_passo) out.push(new Paragraph({
        shading: shade(tone.accent), spacing: { before: 220, after: 120 }, indent: { left: 160, right: 160 },
        children: [run('PRÓXIMO PASSO   ', { bold: true, size: 16, color: tone.bg }), run(data.proximo_passo, { bold: true, size: 22, color: white })],
      }))
      return
    }

    const data = block.data, grade = level(data.nota), colors = fit[grade.tone]
    out.push(new Paragraph({ spacing: { before: 200, after: 160 }, children: [run(data.titulo, { bold: true, size: 30, color: ink })] }))
    out.push(new Paragraph({ spacing: { after: 120 }, children: [
      run(`  ${data.nota}%  `, { bold: true, size: 56, color: white, fill: colors.solid }), run('   '),
      run('COMPATIBILIDADE  ', { bold: true, size: 16, color: muted }), run(grade.label.toUpperCase(), { bold: true, size: 26, color: colors.text }),
    ] }))
    if (data.resumo) out.push(new Paragraph({ spacing: { after: 80 }, children: [run(data.resumo, { size: 22 })] }))
    out.push(new Paragraph({ spacing: { after: 160 }, children: [run(nextGoal(data.nota), { bold: true, size: 20, color: ink }), ...(block.local ? [run('   Calculada por regras locais', { size: 17, color: muted })] : [])] }))
    out.push(new Paragraph({ shading: shade(paper), spacing: { after: 120 }, indent: { left: 120, right: 120 }, children: rankingStats(data).reduce<InstanceType<typeof TextRun>[]>((runs, stat, i) => [
      ...runs, ...(i ? [run('     ', { size: 18 })] : []), run(stat.value, { bold: true, size: 26, color: fit[stat.tone].text }), run(' ' + stat.label, { size: 17, color: muted }),
    ], []) }))

    caption('Métricas de aderência', palette[0].accent)
    data.metricas.forEach(metric => {
      const value = metric.total ? Math.round((metric.valor / metric.total) * 100) : 0, tone = fit[level(value).tone]
      out.push(new Paragraph({ spacing: { before: 80, after: 20 }, keepNext: true, children: [run(metric.nome.toUpperCase(), { bold: true, size: 19, color: ink }), run('   '), run(`${metric.valor}/${metric.total} (${value}%)`, { bold: true, size: 19, color: tone.text })] }))
      out.push(new Paragraph({ spacing: { after: 100 }, children: meter(value, tone.solid) }))
    })
    const strengths = data.pontos_fortes ?? []
    if (strengths.length) {
      caption('O que já joga a seu favor', fit.good.text)
      strengths.forEach(point => out.push(new Paragraph({ spacing: { after: 50 }, indent: { left: 260, hanging: 220 }, children: [run('•  ', { bold: true, color: fit.good.solid }), run(point, { size: 20 })] })))
    }
    const chips = (items: string[], tone: { bg: Rgb; text: Rgb }, empty: string) => out.push(new Paragraph({ spacing: { after: 80, line: 340 }, children: items.length
      ? items.reduce<InstanceType<typeof TextRun>[]>((runs, item) => [...runs, run(' ' + item + ' ', { bold: true, size: 18, color: tone.text, fill: tone.bg }), run('  ', { size: 18 })], [])
      : [run(empty, { italics: true, size: 19, color: muted })] }))
    caption('Termos presentes', palette[0].accent); chips(data.presentes, fit.good, 'Nenhum termo identificado')
    caption('Termos ausentes', palette[0].accent); chips(data.ausentes, fit.low, 'Nenhum termo ausente')
    if (data.atencao.length) {
      caption('Pontos de atenção', fit.low.text)
      data.atencao.forEach(point => out.push(new Paragraph({ spacing: { after: 80 }, children: [run(point.rotulo + '   ', { bold: true, size: 18, color: muted }), run(point.texto, { size: 20 })] })))
    }
  })

  const doc = new Document({
    creator: 'V-Head Hunter', title: report.title,
    sections: [{ properties: { page: { margin: { top: 900, bottom: 900, left: 1000, right: 1000 } } }, children: out }],
  })
  return Packer.toBlob(doc)
}
