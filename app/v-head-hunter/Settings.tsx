'use client'
import { useState, type FormEvent } from 'react'
import type { StoredSecret } from './useStoredSecret'
import type { AiAccess } from './useAiAccess'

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

export default function Settings({ hidden, ai, openai, onClose }: { hidden: boolean; ai: AiAccess; openai: StoredSecret; onClose: () => void }) {
  return <section className="vh-owner" hidden={hidden} aria-label="Área do responsável pelo site">
    <div className="vh-owner-head"><h3>Área do responsável pelo site</h3><button type="button" className="vh-ghost" onClick={onClose}>Ocultar</button></div>

    <div className="vh-panel vh-server">
      <h3>IA para todos os visitantes</h3>
      {!ai.ready ? <p>Verificando…</p> : ai.serverActive
        ? <p className="vh-key-state">Ativa{ai.serverNeedsCode ? ', com código de acesso' : ', sem código de acesso'}</p>
        : <p className="vh-key-state vh-key-off">Inativa</p>}
      {ai.ready && (ai.serverActive
        ? <p>A chave do site está guardada no servidor da Netlify e vale para qualquer visitante, sem aparecer no navegador de ninguém. O uso é cobrado pela Anthropic na conta dessa chave.{!ai.serverNeedsCode && ' Para restringir o uso a quem você indicar, crie também a variável VWORK_ACCESS_CODE.'}</p>
        : <p>Sem a chave do site, os visitantes usam apenas o Ranking por regras locais.</p>)}
      <details className="vh-help">
        <summary>Como ativar ou trocar a chave do site</summary>
        <ol>
          <li>No painel da Netlify, abra o projeto <strong>jobhunt-ats</strong> e vá em <strong>Project configuration &gt; Environment variables</strong>.</li>
          <li>Crie a variável <code>VWORK_ANTHROPIC_KEY</code> com a sua chave da Anthropic (<code>sk-ant-…</code>). Marque como secreta e mantenha o escopo <strong>Functions</strong>.</li>
          <li>Opcional: crie <code>VWORK_ACCESS_CODE</code> com um código à sua escolha. Só quem tiver o código usa a IA.</li>
          <li>Em <strong>Deploys</strong>, clique em <strong>Trigger deploy</strong>. As variáveis só valem a partir de um novo deploy.</li>
        </ol>
        <p>Defina também um limite de gasto mensal no console da Anthropic. O site aceita até 20 análises por minuto por visitante.</p>
      </details>
    </div>

    <p className="vh-lead" style={{ marginTop: 20 }}>As chaves abaixo são opcionais e ficam guardadas somente neste navegador. Visitantes não veem esta área.</p>
    <div className="vh-grid">
      <KeyCard title="Chave Anthropic deste navegador" prefix="sk-ant-" secret={ai.key}
        purpose="Quando salva, este navegador usa esta chave no lugar da chave do site. Serve para testar ou usar outra conta." />
      <KeyCard title="Chave OpenAI" prefix="sk-" secret={openai}
        purpose="Transcreve gravações de entrevista neste navegador. Sem ela, cole a transcrição pronta em Áudios e transcrições." />
    </div>
    <details className="vh-help" style={{ marginTop: 20 }}>
      <summary>Onde as chaves ficam guardadas?</summary>
      <p>A chave do site fica somente no servidor da Netlify: o navegador envia o currículo, a vaga e a transcrição ao servidor do site, que consulta a Anthropic e devolve a análise. As chaves deste navegador ficam no armazenamento local do dispositivo e seguem direto para a Anthropic ou a OpenAI quando você gera uma análise ou transcreve. Em computador compartilhado, remova-as ao terminar.</p>
    </details>
  </section>
}
