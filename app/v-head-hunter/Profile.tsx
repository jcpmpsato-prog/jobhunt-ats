'use client'
import { useState } from 'react'
import { extractText } from '../../lib/fileExtraction'
import { countBullets, countWords } from '../../lib/cvText'
import { answerLabel, bankIsEmpty, MAX_DOCS } from '../../lib/profileBank'
import { saveBlob } from './report'
import type { ProfileBank } from './useProfileBank'

const day = (iso: string) => { const date = new Date(iso); return isNaN(date.getTime()) ? '' : date.toLocaleDateString('pt-BR') }

/** Banco de perfil: os currículos, as respostas e as anotações que a IA usa como fonte de fatos. Fica neste navegador. */
export default function Profile({ hidden, bank, cv, setCv }: { hidden: boolean; bank: ProfileBank; cv: string; setCv: (text: string) => void }) {
  const [status, setStatus] = useState('')
  const [reading, setReading] = useState(false)
  const [name, setName] = useState('')
  const [draft, setDraft] = useState('')
  const [open, setOpen] = useState('')

  async function addFiles(files: FileList | null) {
    if (!files?.length) return
    setReading(true)
    const added: string[] = [], failed: string[] = []
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i]
      setStatus(`Lendo ${i + 1} de ${files.length}: ${file.name}…`)
      try { bank.saveDoc(file.name.replace(/\.(pdf|docx?|txt)$/i, ''), await extractText(file)); added.push(file.name) } catch { failed.push(file.name) }
    }
    setReading(false)
    setStatus([added.length ? `${added.length === 1 ? '1 currículo guardado' : added.length + ' currículos guardados'}.` : '', failed.length ? `Não foi possível ler: ${failed.join(', ')}.` : ''].filter(Boolean).join(' '))
  }

  function addText() {
    if (!draft.trim()) return
    bank.saveDoc(name || 'Currículo colado em ' + new Date().toLocaleDateString('pt-BR'), draft)
    setDraft(''); setName(''); setStatus('Currículo guardado.')
  }

  function exportBank() {
    const data = { docs: bank.docs, facts: bank.facts, notes: bank.notes, enabled: bank.enabled }
    saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'V-Head-Hunter - banco de perfil.json')
    setStatus('Cópia de segurança baixada.')
  }

  async function importBank(file: File | undefined) {
    if (!file) return
    try { bank.replaceAll(JSON.parse(await file.text())); setStatus('Banco de perfil restaurado a partir do arquivo.') }
    catch { setStatus('Arquivo inválido. Use a cópia de segurança baixada por esta tela.') }
  }

  const empty = bankIsEmpty(bank)

  return <section className="vh-section" hidden={hidden}>
    <p className="vh-kicker">SEU HISTÓRICO</p><h2>Banco de perfil.</h2>
    <div className="vh-lead"><p>Guarde aqui todos os seus currículos, o que você já confirmou sobre a sua experiência e o que mais a IA deve saber. Na reescrita e no ranking, esse material serve de fonte de fatos: a IA busca nele termos, números e experiências reais para alinhar o seu currículo a cada vaga, em vez de inventar.</p></div>
    <p className="vh-notice">O banco fica guardado <strong>só neste navegador</strong>. Ele não vai para o servidor do site e não aparece para outras pessoas. O conteúdo segue para a IA apenas como contexto das análises que você pedir. Para usar em outro computador ou não perder ao limpar o navegador, baixe a cópia de segurança.</p>
    {bank.error && <p className="vh-notice" role="alert">{bank.error}</p>}

    <ul className="vh-stats">
      <li><strong>{bank.docs.length}</strong>{bank.docs.length === 1 ? 'Currículo guardado' : 'Currículos guardados'}</li>
      <li><strong>{bank.facts.length}</strong>{bank.facts.length === 1 ? 'Resposta sobre atribuições' : 'Respostas sobre atribuições'}</li>
      <li><strong>{countWords(bank.notes)}</strong>Palavras nas anotações</li>
    </ul>
    <label className="vh-check"><input type="checkbox" checked={bank.enabled} onChange={event => bank.setEnabled(event.target.checked)}/>Usar o banco de perfil nas análises com IA</label>

    <div className="vh-panel vh-bank">
      <h3>Currículos</h3>
      <p className="vh-hint">Envie todas as versões que você já criou, em PDF, Word ou texto. Cabem até {MAX_DOCS}.</p>
      <div className="vh-actions">
        <label>Adicionar arquivos<input type="file" accept=".pdf,.docx,.txt" multiple disabled={reading} onChange={event => { const files = event.target.files; addFiles(files).finally(() => { event.target.value = '' }) }}/></label>
        {cv.trim() && <button type="button" className="vh-ghost" onClick={() => { bank.saveDoc('Currículo em uso em ' + new Date().toLocaleDateString('pt-BR'), cv); setStatus('Currículo em uso guardado.') }}>Guardar o currículo em uso</button>}
      </div>
      <details className="vh-help"><summary>Colar um currículo em texto</summary>
        <label>Nome desta versão<input value={name} maxLength={120} placeholder="Ex.: CV Gerente de Programas 2024" onChange={event => setName(event.target.value)}/></label>
        <label>Texto do currículo<textarea value={draft} onChange={event => setDraft(event.target.value)}/></label>
        <button type="button" disabled={!draft.trim()} onClick={addText}>Guardar</button>
      </details>
      {bank.docs.length > 0 && <ul className="vh-bank-list">{bank.docs.map(doc => <li key={doc.id}>
        <div><strong>{doc.name}</strong><small>{[day(doc.addedAt), `${countWords(doc.text)} palavras`, `${countBullets(doc.text)} bullets`].filter(Boolean).join(' · ')}</small></div>
        <div className="vh-actions">
          <button type="button" className="vh-ghost" aria-expanded={open === doc.id} onClick={() => setOpen(open === doc.id ? '' : doc.id)}>{open === doc.id ? 'Fechar' : 'Ver'}</button>
          <button type="button" className="vh-ghost" onClick={() => { setCv(doc.text); setStatus(`“${doc.name}” agora é o currículo em uso nas atividades.`) }}>Usar nas atividades</button>
          <button type="button" className="vh-ghost" onClick={() => { bank.removeDoc(doc.id); setStatus('Currículo removido do banco.') }}>Remover</button>
        </div>
        {open === doc.id && <pre>{doc.text}</pre>}
      </li>)}</ul>}
    </div>

    <div className="vh-panel vh-bank">
      <h3>O que mais a IA deve saber sobre você</h3>
      <p className="vh-hint">Conquistas, números, ferramentas, projetos e contexto que não cabem em um currículo. Se você já conversa com o Claude sobre a sua carreira, peça a ele: “Resuma tudo o que você sabe sobre o meu perfil profissional, com empresas, cargos, períodos, resultados e ferramentas”, e cole a resposta aqui.</p>
      <label>Anotações<textarea value={bank.notes} maxLength={20000} onChange={event => bank.setNotes(event.target.value)}/></label>
    </div>

    <div className="vh-panel vh-bank">
      <h3>Respostas sobre atribuições</h3>
      <p className="vh-hint">O que você respondeu nas perguntas do Ranking CV × JD. As mesmas atribuições não voltam a ser perguntadas.</p>
      {bank.facts.length === 0 ? <p className="vh-hint">Nenhuma resposta guardada ainda.</p> : <ul className="vh-bank-list">{bank.facts.map(fact => <li key={fact.id}>
        <div><strong>{fact.atribuicao}</strong><small>{['Resposta: ' + answerLabel[fact.resposta], fact.detalhes, fact.vaga ? 'Vaga: ' + fact.vaga : '', day(fact.at)].filter(Boolean).join(' · ')}</small></div>
        <div className="vh-actions"><button type="button" className="vh-ghost" onClick={() => bank.removeFact(fact.id)}>Remover</button></div>
      </li>)}</ul>}
    </div>

    <div className="vh-actions">
      <button type="button" className="vh-ghost" disabled={empty} onClick={exportBank}>Baixar cópia de segurança</button>
      <label>Restaurar de uma cópia<input type="file" accept=".json,application/json" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; importBank(file) }}/></label>
      <button type="button" className="vh-ghost" disabled={empty} onClick={() => { if (window.confirm('Apagar todos os currículos, respostas e anotações do banco de perfil neste navegador?')) { bank.clear(); setStatus('Banco de perfil apagado.') } }}>Apagar tudo</button>
    </div>
    <p role="status">{status}</p>
  </section>
}
