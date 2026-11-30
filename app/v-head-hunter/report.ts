export async function downloadReport(format: 'pdf' | 'docx', title: string, report: string) {
  const name = 'V-Head-Hunter - ' + title
  if (format === 'pdf') {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF()
    doc.setFontSize(11)
    const lines: string[] = doc.splitTextToSize('V-Head Hunter · ' + title + '\n\n' + report, 174)
    for (let i = 0; i < lines.length; i += 48) { if (i) doc.addPage(); doc.text(lines.slice(i, i + 48), 18, 20, { lineHeightFactor: 1.4 }) }
    doc.save(name + '.pdf')
    return
  }
  const { Document, Paragraph, Packer } = await import('docx')
  const doc = new Document({ sections: [{ children: ['V-Head Hunter · ' + title, ...report.split('\n')].map(text => new Paragraph(text)) }] })
  const url = URL.createObjectURL(await Packer.toBlob(doc))
  const link = document.createElement('a')
  link.href = url; link.download = name + '.docx'; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
