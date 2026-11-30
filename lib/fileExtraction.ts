import { cleanForAts, joinWrappedLines } from './cvText'
import { readPdfPage } from './pdfReadingOrder'

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

type PdfNotice = { unreadablePages: number[]; ocrPages: number[] }

export async function extractText(file: File, onPdfNotice?: (notice: PdfNotice) => void): Promise<string> {
  const ext = file.name.toLowerCase().split('.').pop()
  if (ext === 'pdf') return extractPdfText(file, onPdfNotice)
  if (ext === 'docx' || ext === 'doc') return extractDocxText(file)
  if (ext === 'txt') return cleanForAts(await file.text())
  throw new Error('Formato não suportado')
}

// Module-level singleton so we only configure the worker once
let pdfjsLibPromise: Promise<any> | null = null

async function getPdfjs(): Promise<any> {
  if (pdfjsLibPromise) return pdfjsLibPromise
  pdfjsLibPromise = (async () => {
    const mod: any = await import('pdfjs-dist/build/pdf')
    const lib = mod.default ?? mod
    // Configure the worker via CDN (matches installed version)
    const workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
    if (lib.GlobalWorkerOptions) {
      lib.GlobalWorkerOptions.workerSrc = workerSrc
    } else if (lib.default && lib.default.GlobalWorkerOptions) {
      lib.default.GlobalWorkerOptions.workerSrc = workerSrc
    }
    return lib
  })()
  return pdfjsLibPromise
}

async function startOcrWorker(): Promise<import('tesseract.js').Worker> {
  const { createWorker, OEM } = await import('tesseract.js')
  // Language download failures can arrive through the callback during startup.
  return new Promise((resolve, reject) => {
    createWorker(['por', 'eng'], OEM.LSTM_ONLY, { errorHandler: reject }).then(resolve, reject)
  })
}

async function extractPdfText(file: File, onPdfNotice?: (notice: PdfNotice) => void): Promise<string> {
  const pdfjsLib = await getPdfjs()
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const pages: string[] = []
  const unreadablePages: number[] = []
  const ocrPages: number[] = []
  let ocrWorker: Promise<import('tesseract.js').Worker> | undefined
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const { items } = await page.getTextContent()
      const text = readPdfPage(items, page.getViewport({ scale: 1 }).width)
      if (text) {
        pages.push(text)
        continue
      }

      const canvas = document.createElement('canvas')
      try {
        const original = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: Math.min(2.5, 2600 / Math.max(original.width, original.height)) })
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        const canvasContext = canvas.getContext('2d')
        if (!canvasContext) throw new Error('Canvas unavailable')
        await page.render({ canvasContext, viewport }).promise
        ocrWorker ??= startOcrWorker()
        const worker = await ocrWorker
        const { data } = await worker.recognize(canvas)
        if (data.text.trim()) {
          pages.push(data.text.trim())
          ocrPages.push(i)
        } else {
          unreadablePages.push(i)
        }
      } catch {
        unreadablePages.push(i)
      } finally {
        canvas.width = 0
        canvas.height = 0
      }
    }
  } finally {
    await Promise.allSettled([
      pdf.destroy(),
      ocrWorker?.then(worker => worker.terminate()),
    ])
  }
  onPdfNotice?.({ unreadablePages, ocrPages })
  if (!pages.length) throw new Error('Não foi possível ler este PDF. Cole o texto do currículo ou tente outro arquivo.')
  // O PDF entrega uma linha por linha visual; aqui cada bullet e cada parágrafo voltam a ser uma linha só.
  return joinWrappedLines(pages.join('\n\n'))
}

/**
 * Converte o HTML que o leitor de Word produz em texto de currículo: cada item de lista vira uma linha com hífen,
 * cada parágrafo vira uma linha, títulos ganham uma linha em branco antes e tabelas são lidas célula a célula.
 */
export function htmlToCvText(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const out: string[] = []
  const push = (text: string, marker = '') => text.split('\n').map(part => part.replace(/\s+/g, ' ').trim()).filter(Boolean).forEach(part => out.push(marker + part))
  /** Texto do elemento, sem o das listas internas e com as quebras de linha manuais preservadas. */
  const ownText = (element: Element) => {
    const copy = element.cloneNode(true) as Element
    copy.querySelectorAll('ul, ol').forEach(list => list.remove())
    copy.querySelectorAll('br').forEach(br => br.replaceWith('\n'))
    return copy.textContent || ''
  }
  const list = (element: Element) => Array.from(element.children).forEach(item => {
    push(ownText(item), '- ')
    Array.from(item.children).filter(child => /^(ul|ol)$/i.test(child.tagName)).forEach(list) // sublistas viram bullets também
  })
  const walk = (parent: Element) => Array.from(parent.children).forEach(element => {
    const tag = element.tagName.toLowerCase()
    if (tag === 'ul' || tag === 'ol') list(element)
    else if (/^h[1-6]$/.test(tag)) {
      if (out.length) out.push('')
      push(ownText(element))
    } else if (tag === 'p') push(ownText(element))
    else if (tag === 'li') push(ownText(element), '- ')
    else walk(element) // tabelas, linhas e células: lidas na ordem em que aparecem
  })
  walk(doc.body)
  return out.join('\n')
}

async function extractDocxText(file: File): Promise<string> {
  const mammoth: any = (await import('mammoth')).default
  const arrayBuffer = await file.arrayBuffer()
  // A conversão com estrutura preserva as listas do Word; a de texto puro descartava os marcadores dos bullets.
  let text = ''
  try { text = cleanForAts(htmlToCvText((await mammoth.convertToHtml({ arrayBuffer })).value || '')) } catch { /* cai para o texto puro */ }
  if (text.length < 50) text = cleanForAts(((await mammoth.extractRawText({ arrayBuffer })).value || '').replace(/\n{2,}/g, '\n'))
  if (text.length >= 50) return text
  throw new Error('Documento sem texto extraível.')
}
