'use client'
import type { AiAccess } from './useAiAccess'

/** Área do responsável: mostra se a IA do servidor está ativa e como configurá-la. Não guarda nem pede chaves. */
export default function Settings({ hidden, ai, onClose }: { hidden: boolean; ai: AiAccess; onClose: () => void }) {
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
          <li>Crie ou edite a variável <code>VWORK_ANTHROPIC_KEY</code> com a chave da Anthropic (<code>sk-ant-…</code>). Marque como secreta e mantenha o escopo <strong>Functions</strong>.</li>
          <li>Opcional: crie <code>VWORK_ACCESS_CODE</code> com um código à sua escolha. Só quem tiver o código usa a IA.</li>
          <li>Em <strong>Deploys</strong>, clique em <strong>Trigger deploy</strong>. As variáveis só valem a partir de um novo deploy.</li>
        </ol>
        <p>Defina também um limite de gasto mensal no console da Anthropic. O site aceita até 20 análises por minuto por visitante.</p>
      </details>
    </div>
  </section>
}
