'use client'
import { useState, type FormEvent } from 'react'
import type { StoredSecret } from './useStoredSecret'

interface KeyCardProps {
  title: string
  purpose: string
  prefix: string
  secret: StoredSecret
}

function KeyCard({ title, purpose, prefix, secret }: KeyCardProps) {
  const [draft, setDraft] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [note, setNote] = useState('')
  const saved = Boolean(secret.value)

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = draft.trim()
    if (!next) return
    const stored = secret.save(next)
    setDraft('')
    setReplacing(false)
    setNote([
      stored ? 'Chave salva neste navegador.' : 'O navegador bloqueou o armazenamento. A chave vale até você fechar esta página.',
      next.startsWith(prefix) ? '' : `Ela não começa com “${prefix}”, o formato habitual. Confira se colou a chave certa.`,
    ].filter(Boolean).join(' '))
  }

  function remove() {
    if (!window.confirm(`Remover a ${title.toLowerCase()} salva neste navegador?`)) return
    secret.remove()
    setNote('Chave removida deste navegador.')
  }

  return <div className="vh-panel vh-key">
    <h3>{title}</h3>
    <p>{purpose}</p>
    {secret.ready && saved && !replacing && <>
      <p className="vh-key-state">Salva neste navegador <code>termina em ••••{secret.value.slice(-4)}</code></p>
      <div className="vh-actions">
        <button type="button" className="vh-ghost" onClick={() => { setReplacing(true); setNote('') }}>Trocar chave</button>
        <button type="button" className="vh-ghost" onClick={remove}>Remover chave</button>
      </div>
    </>}
    {secret.ready && (!saved || replacing) && <form onSubmit={submit}>
      <label>{replacing ? 'Nova chave' : 'Cole sua chave'}
        <input type="password" value={draft} onChange={event => setDraft(event.target.value)} placeholder={prefix + '…'} autoComplete="off" spellCheck={false} />
      </label>
      <div className="vh-actions">
        <button disabled={!draft.trim()}>Salvar chave</button>
        {replacing && <button type="button" className="vh-ghost" onClick={() => { setReplacing(false); setDraft('') }}>Cancelar</button>}
      </div>
    </form>}
    <p role="status">{note}</p>
  </div>
}

export default function Settings({ hidden, anthropic, openai, onClose }: { hidden: boolean; anthropic: StoredSecret; openai: StoredSecret; onClose: () => void }) {
  return <section className="vh-owner" hidden={hidden} aria-label="Área do responsável pelo site">
    <div className="vh-owner-head"><h3>Área do responsável pelo site</h3><button type="button" className="vh-ghost" onClick={onClose}>Ocultar</button></div>
    <p className="vh-lead">Salve cada chave uma única vez. Ela fica guardada somente neste navegador; o Estúdio passa a usá-la sem exibir nem pedir de novo. Visitantes não veem esta área nem têm acesso às chaves.</p>
    <div className="vh-grid">
      <KeyCard title="Chave Anthropic" prefix="sk-ant-" secret={anthropic}
        purpose="Gera os relatórios do Estúdio de entrevistas. Sem ela, apenas a aderência por regras locais fica disponível." />
      <KeyCard title="Chave OpenAI" prefix="sk-" secret={openai}
        purpose="Opcional. Transcreve gravações de entrevista. Você também pode colar a transcrição pronta no Estúdio." />
    </div>
    <details className="vh-help" style={{ marginTop: 20 }}>
      <summary>Onde as chaves ficam guardadas?</summary>
      <p>No armazenamento local deste navegador, neste dispositivo. Elas não são enviadas aos servidores da V-WORK: seguem direto para a Anthropic ou a OpenAI somente quando você gera um relatório ou transcreve uma gravação. Quem abre o site em outro navegador não recebe as suas chaves. Em outro dispositivo seu, salve-as uma vez lá também. Em computador compartilhado, remova as chaves ao terminar. Limpar os dados de navegação deste site também as apaga.</p>
    </details>
  </section>
}
