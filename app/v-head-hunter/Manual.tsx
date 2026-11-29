'use client'
import { useEffect, useRef } from 'react'

const chapters = [
  ['primeiros-passos', 'Primeiros passos'],
  ['comunidade', 'Comunidade'],
  ['radar', 'Radar de vagas'],
  ['estudio', 'Estúdio de entrevistas'],
  ['chaves', 'Chaves e privacidade'],
  ['problemas', 'Problemas comuns'],
] as const

export default function Manual({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) { element.showModal(); if (body.current) body.current.scrollTop = 0 }
    if (!open && element.open) element.close()
  }, [open])

  function jump(id: string) {
    body.current?.querySelector('#manual-' + id)?.scrollIntoView({ block: 'start' })
  }

  return <dialog ref={dialog} className="vh-manual" aria-labelledby="vh-manual-title" onClose={onClose}
    onClick={event => { if (event.target === dialog.current) onClose() }}>
    <header className="vh-manual-head">
      <h2 id="vh-manual-title">Manual do V-Head Hunter</h2>
      <button type="button" className="vh-ghost" onClick={onClose}>Fechar</button>
    </header>
    <nav className="vh-manual-index" aria-label="Capítulos do manual">
      {chapters.map(([id, label]) => <button type="button" key={id} onClick={() => jump(id)}>{label}</button>)}
    </nav>
    <div className="vh-manual-body" ref={body}>
      <p>O V-Head Hunter é o Departamento de Profissionais da V-WORK. Use o menu lateral para alternar entre as atividades. O que você preencher em uma tela continua lá quando voltar a ela, enquanto a página estiver aberta.</p>

      <section id="manual-primeiros-passos">
        <h3>Primeiros passos</h3>
        <ol>
          <li>Abra <a href="#configuracoes" onClick={onClose}>Configurações</a> e salve sua chave Anthropic. Isso é feito uma única vez em cada navegador.</li>
          <li>No <a href="#radar" onClick={onClose}>Radar de vagas</a>, encontre uma oportunidade e clique em “Analisar com meu CV”. Se já tiver a descrição da vaga, vá direto ao Estúdio.</li>
          <li>No <a href="#estudio" onClick={onClose}>Estúdio de entrevistas</a>, envie seu currículo, escolha os módulos e gere o relatório.</li>
          <li>Baixe o relatório em PDF ou Word.</li>
        </ol>
        <p>Sem chave salva, o Estúdio ainda calcula a aderência por regras locais, sem enviar nada para fora do seu navegador.</p>
      </section>

      <section id="manual-comunidade">
        <h3>Comunidade</h3>
        <p>Escolha uma especialidade: Thinkers, Devs, Project &amp; Delivery Managers ou Master Black Belts. A escolha vale para a busca, a inscrição e a área do departamento.</p>
        <dl>
          <dt>Buscar profissionais</dt>
          <dd>Digite um refinamento, como cidade, setor ou competência, e abra a busca no LinkedIn. Para Devs, há também a busca no GitHub. As buscas abrem na sua própria sessão dessas plataformas.</dd>
          <dt>Participar como…</dt>
          <dd>Inscreve seu perfil na comunidade V-WORK. Informe nome, e-mail, competências e o link do seu perfil ou portfólio, e autorize o contato. Esta inscrição não é uma candidatura a uma vaga.</dd>
          <dt>Área do departamento</dt>
          <dd>Uso interno. Lista os inscritos da especialidade escolhida e exige a credencial do departamento. Cada consulta mostra até 50 perfis; refine por nome ou competência para localizar os demais.</dd>
        </dl>
      </section>

      <section id="manual-radar">
        <h3>Radar de vagas</h3>
        <ol>
          <li>Digite um cargo ou competência e clique em “Buscar na Remotive”.</li>
          <li>Use os atalhos LinkedIn e Indeed para abrir a mesma busca nessas plataformas.</li>
          <li>Em cada vaga encontrada, “Ver anúncio” abre a página original e “Analisar com meu CV” leva a descrição para o Estúdio.</li>
        </ol>
        <dl>
          <dt>Importar relatório JSON do Head Hunter Diário</dt>
          <dd>Carrega de uma vez as vagas de uma rodada. O arquivo precisa conter uma lista chamada <code>vagas</code>. Para uma vaga avulsa, copie a descrição direto para o Estúdio.</dd>
          <dt>Vaga sem descrição completa</dt>
          <dd>Algumas rodadas trazem só título e link. Nesse caso, abra o anúncio e cole o texto completo no campo da vaga, no Estúdio.</dd>
        </dl>
      </section>

      <section id="manual-estudio">
        <h3>Estúdio de entrevistas</h3>
        <ol>
          <li>Marque os módulos que devem entrar no relatório.</li>
          <li>Importe o currículo em PDF, DOCX ou TXT e revise o texto no campo “Currículo revisado”. Se a página avisar que usou OCR ou que há páginas sem texto, confira esses trechos com atenção.</li>
          <li>Cole a descrição completa da vaga.</li>
          <li>Preencha os campos extras que aparecem para os módulos marcados.</li>
          <li>Clique no botão de gerar. O texto do botão informa se o material será enviado à Anthropic ou analisado localmente.</li>
          <li>Baixe o resultado em “Baixar PDF” ou “Baixar Word”.</li>
        </ol>
        <dl>
          <dt>Aderência e palavras-chave</dt>
          <dd>Nota de 0 a 100, requisitos obrigatórios e desejáveis e as evidências do seu currículo. Com a chave salva, marque “Calcular a aderência localmente” se preferir não enviar nada à Anthropic neste módulo.</dd>
          <dt>Preparação para entrevista</dt>
          <dd>Perguntas prováveis sobre a vaga e roteiros STAR baseados em fatos do seu currículo, com indicação dos resultados que você ainda precisa preencher.</dd>
          <dt>Revisão da entrevista</dt>
          <dd>Analisa a sua fala em uma entrevista já realizada. Envie uma gravação autorizada de até 25 MB para transcrever, o que requer a chave OpenAI, ou cole a transcrição. Confira a transcrição antes de gerar.</dd>
          <dt>Resposta ao recrutador</dt>
          <dd>Cole a mensagem recebida e diga o que deseja responder. Dados que o sistema não conhece, como disponibilidade ou salário, aparecem entre colchetes para você completar.</dd>
          <dt>Triangulação: LinkedIn × currículo × vaga</dt>
          <dd>Cole as seções do seu perfil do LinkedIn: título, sobre, experiências, competências e formação. Só o link não basta, porque o LinkedIn exige login para mostrar o perfil.</dd>
        </dl>
        <p>Relatórios longos são gerados em etapas. Se uma etapa falhar, o que já foi gerado continua na tela. Cada módulo pode usar várias chamadas à Anthropic, o que aumenta o consumo da sua chave.</p>
      </section>

      <section id="manual-chaves">
        <h3>Chaves e privacidade</h3>
        <p>As chaves Anthropic e OpenAI são salvas em <a href="#configuracoes" onClick={onClose}>Configurações</a> e ficam guardadas somente neste navegador. O Estúdio as usa sem exibi-las nem pedir de novo. Lá você também pode trocar ou remover cada chave.</p>
        <dl>
          <dt>O que sai do seu navegador</dt>
          <dd>Ao gerar um relatório com a Anthropic: o currículo, a vaga e os campos dos módulos marcados. Ao transcrever: a gravação, enviada à OpenAI. Ao se inscrever na comunidade: os dados do formulário, enviados à V-WORK.</dd>
          <dt>Outro navegador ou dispositivo</dt>
          <dd>As chaves não acompanham você. Salve-as uma vez em cada navegador que usar.</dd>
          <dt>Computador compartilhado</dt>
          <dd>Remova as chaves em Configurações ao terminar.</dd>
        </dl>
      </section>

      <section id="manual-problemas">
        <h3>Problemas comuns</h3>
        <dl>
          <dt>O Estúdio pede para salvar a chave de novo</dt>
          <dd>Você está em outro navegador, em uma janela anônima, ou os dados deste site foram apagados. Salve a chave novamente em Configurações.</dd>
          <dt>“A Anthropic recusou a chave salva (401)”</dt>
          <dd>A chave está incorreta ou foi revogada. Use “Trocar chave” em Configurações.</dd>
          <dt>“Falha no módulo” com código 429 ou 529</dt>
          <dd>Limite de uso atingido ou serviço sobrecarregado. Aguarde alguns minutos e gere de novo; os módulos concluídos permanecem no relatório.</dd>
          <dt>O texto do currículo saiu embaralhado ou incompleto</dt>
          <dd>Acontece com PDFs em colunas ou escaneados. Corrija o texto no campo “Currículo revisado” antes de gerar, ou envie o currículo em DOCX ou TXT.</dd>
          <dt>“Fonte indisponível” no Radar</dt>
          <dd>A Remotive não respondeu. Tente mais tarde ou use os atalhos do LinkedIn e do Indeed.</dd>
          <dt>“Arquivo inválido” ao importar o JSON</dt>
          <dd>O arquivo precisa ser o JSON da rodada do Head Hunter Diário, com a lista <code>vagas</code>.</dd>
          <dt>A gravação tem mais de 25 MB</dt>
          <dd>Divida o arquivo em partes menores ou cole a transcrição pronta.</dd>
        </dl>
      </section>
    </div>
  </dialog>
}
