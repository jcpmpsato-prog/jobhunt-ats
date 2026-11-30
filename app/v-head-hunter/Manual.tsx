'use client'
import { useEffect, useRef } from 'react'

const chapters = [
  ['primeiros-passos', 'Primeiros passos'],
  ['comunidade', 'Comunidade'],
  ['radar', 'Radar de vagas'],
  ['engenharia', 'Engenharia reversa'],
  ['ranking', 'Ranking CV × JD'],
  ['estudio', 'Estúdio de entrevistas'],
  ['audios', 'Áudios e transcrições'],
  ['perfil', 'Banco de perfil'],
  ['chaves', 'Privacidade'],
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
          <li>No <a href="#radar" onClick={onClose}>Radar de vagas</a>, encontre uma oportunidade e clique em “Analisar com meu CV”. Se já tiver o texto da vaga, cole-o direto na atividade desejada.</li>
          <li>Em <a href="#engenharia" onClick={onClose}>Engenharia reversa da vaga</a>, entenda o que a vaga realmente pede.</li>
          <li>Em <a href="#ranking" onClick={onClose}>Ranking CV × JD</a>, veja o quanto seu currículo adere à vaga e o que ajustar.</li>
          <li>No <a href="#estudio" onClick={onClose}>Estúdio de entrevistas</a>, prepare-se e, depois da entrevista, revise o seu desempenho.</li>
          <li>Em <a href="#audios" onClick={onClose}>Áudios e transcrições</a>, analise a transcrição de uma entrevista gravada.</li>
        </ol>
        <p>O currículo, a vaga e a transcrição que você informar em uma atividade aparecem nas outras, enquanto a página estiver aberta. Cada resultado é exibido na tela e pode ser baixado em PDF ou Word.</p>
        <p>Os relatórios são feitos para leitura rápida: cada seção abre com uma frase-resumo, mostra indicadores de 0 a 100 em barras, traz cartões curtos e termina com um próximo passo. O PDF e o Word baixados seguem o mesmo formato visual da tela.</p>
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
          <li>Digite um cargo ou competência e clique em “Buscar vagas”. A lista traz as vagas da Gupy e da Remotive, e a página informa quantas vieram de cada fonte.</li>
          <li>Ajuste os filtros: país, estado, cidade, data de publicação, regime, senioridade e contrato. A lista se atualiza na hora.</li>
          <li>Em “Buscar em 42 sites”, clique no site desejado para abrir a mesma busca, com os mesmos filtros, em uma nova aba.</li>
          <li>Em cada vaga encontrada, “Ver anúncio” abre a página original e “Analisar com meu CV” leva a descrição para o Ranking CV × JD.</li>
        </ol>
        <dl>
          <dt>Como os filtros funcionam</dt>
          <dd>Local e data usam os campos da vaga: se ela não informa, fica de fora quando o filtro está ativo, e a página diz quantas ficaram sem data. Regime e senioridade são lidos do título e da descrição; quando o texto não informa, a vaga continua na lista. Os filtros escolhidos ficam lembrados neste navegador.</dd>
          <dt>Buscar em 42 sites</dt>
          <dd>Há um atalho para cada portal de vagas, sistema de recrutamento (ATS), consultoria e empresa acompanhados. Os botões escuros abrem a busca do próprio site (LinkedIn, Indeed, Google for Jobs, Gupy, Vagas.com e Catho). Os botões claros abrem uma busca no Google restrita às páginas de vagas daquele site, porque cada empresa tem a sua página dentro do ATS. Esses sites não permitem consulta automática; por isso as vagas deles aparecem no próprio site, e não na lista desta página.</dd>
          <dt>Vagas remotas abertas a qualquer país</dt>
          <dd>A Remotive só lista vagas remotas, muitas restritas a um país ou região. Com a caixa marcada, as vagas “Worldwide” aparecem mesmo com um país escolhido. Para o Brasil, entram também as vagas abertas à América Latina e às Américas.</dd>
          <dt>Importar relatório JSON do Head Hunter Diário</dt>
          <dd>Carrega de uma vez as vagas de uma rodada. O arquivo precisa conter uma lista chamada <code>vagas</code>. Se cada vaga trouxer <code>data_publicacao</code>, o filtro de data vale para a rodada. Para uma vaga avulsa, cole a descrição direto na atividade desejada.</dd>
          <dt>Vaga sem descrição completa</dt>
          <dd>Algumas rodadas trazem só título e link. Nesse caso, abra o anúncio e cole o texto completo no campo da vaga.</dd>
        </dl>
      </section>

      <section id="manual-engenharia">
        <h3>Engenharia reversa da vaga</h3>
        <p>Cole o texto completo de um Job Description real, com título, descrição da empresa, responsabilidades e requisitos, e clique em “Gerar análise”. A vaga é decomposta em quatro camadas:</p>
        <dl>
          <dt>Mapa de Pesos ATS</dt><dd>As 10 a 15 palavras-chave críticas, separadas em Must-Have, Verbos de Ação e Diferenciais.</dd>
          <dt>Diagnóstico da Dor do Gestor</dt><dd>O problema real que motivou a abertura da cadeira, lido nas entrelinhas do texto.</dd>
          <dt>Scorecard Oculto</dt><dd>Os 3 ou 4 critérios exatos que os entrevistadores vão pontuar nas fases técnica e executiva.</dd>
          <dt>Armadilhas e Red Flags</dt><dd>O que pode eliminar um perfil sênior na triagem ou na primeira entrevista.</dd>
        </dl>
      </section>

      <section id="manual-ranking">
        <h3>Ranking CV × JD</h3>
        <ol>
          <li>Importe o currículo em PDF, DOCX ou TXT e revise o texto no campo “Currículo revisado”. Cada bullet do arquivo deve aparecer em uma linha começando com hífen. Se a página avisar que usou OCR ou que há páginas sem texto, confira esses trechos.</li>
          <li>Cole a descrição completa da vaga e clique em “Gerar ranking”.</li>
        </ol>
        <dl>
          <dt>Métricas de Aderência</dt><dd>A compatibilidade de 0 a 100%, quantos pontos faltam para a próxima faixa e as barras de Requisitos, Experiência, Termos e Formação.</dd>
          <dt>O que já joga a seu favor</dt><dd>Os pontos do seu currículo que mais contam para esta vaga.</dd>
          <dt>Termos presentes e ausentes</dt><dd>O vocabulário da vaga encontrado no currículo, em verde, e o que falta, em vermelho.</dd>
          <dt>Pontos de atenção</dt><dd>O que pode reprovar o currículo na triagem, em ordem de gravidade.</dd>
        </dl>
        <p>Onde a IA não está ativa, o ranking é calculado por regras locais, sem enviar nada para fora do navegador; o resultado indica isso abaixo da nota.</p>
        <p>Depois do ranking, você ajusta o currículo à vaga. O seu currículo é preservado: só as linhas necessárias mudam.</p>
        <ol>
          <li>Em “Você já desempenhou estas atribuições?”, responda Sim, Em parte ou Não para o que a vaga pede e o currículo não mostra, e diga onde e com que resultado. As perguntas aparecem em maior número quando a nota fica abaixo de 75%.</li>
          <li>Marque as caixas dos termos ausentes, dos pontos de atenção e dos blocos que deseja ajustar, ou use “Selecionar todos”.</li>
          <li>Clique em “Otimizar pontos selecionados para ATS”.</li>
          <li>Confira a projeção da nova nota, os contadores (itens atendidos, linhas ajustadas, bullets, palavras e páginas), o antes e depois de cada linha e o CV completo atualizado.</li>
          <li>Preencha os campos entre colchetes, como [X%] ou [N], com os seus números reais. Eles aparecem quando o currículo original não trazia o resultado.</li>
          <li>Baixe o currículo em Word, PDF ou texto, ou copie o conteúdo. “Usar esta versão no ranking” leva o texto para o campo do currículo, para você gerar o ranking de novo e conferir a nota. “Guardar no banco de perfil” mantém esta versão para as próximas vagas.</li>
        </ol>
        <dl>
          <dt>O que muda e o que não muda</dt><dd>A IA devolve apenas as linhas que precisam mudar para receber as palavras-chave e se alinhar à vaga; o site aplica essas linhas sobre o seu currículo. Tudo o que não foi alterado fica idêntico. Nenhum bullet é removido, unido ou criado, e cada linha ajustada mantém o tamanho e os números da original.</dd>
          <dt>Proteções automáticas</dt><dd>O site descarta qualquer alteração que apague um número do currículo, encurte o trecho ou o deixe muito mais longo. Se um item marcado ficar sem alteração, o site pede a correção à IA sozinho, uma vez; o que ainda restar aparece em “Sem alteração nesta rodada”.</dd>
          <dt>Respostas às perguntas</dt><dd>O que você confirma entra no currículo com as palavras da vaga, no bullet da experiência indicada. O que você nega nunca é afirmado. As respostas ficam no banco de perfil e a mesma atribuição volta preenchida em outras vagas.</dd>
          <dt>Palavra-chave que o currículo não cita</dt><dd>Ela entra na linha de competências e, havendo experiência relacionada, no bullet mais próximo. A IA não inventa empresa, cargo, data, certificação nem número; confira se cada termo incluído corresponde à sua experiência antes de enviar.</dd>
          <dt>Arquivos do currículo</dt><dd>Word e PDF saem em uma coluna, com fonte padrão, títulos em negrito e marcadores com hífen, sem tabelas, linhas, ícones, cabeçalho ou rodapé. O espaçamento e a fonte (de 12 a 9) são ajustados para o currículo ocupar até 2 páginas sem cortar conteúdo: um currículo de 2 páginas continua com 2 páginas. Na maioria dos ATS, envie o Word; use o PDF quando a vaga pedir PDF.</dd>
          <dt>Novo score estimado</dt><dd>É uma projeção da IA, não uma garantia de aprovação em nenhum sistema. Gere o ranking de novo com o currículo atualizado para medir.</dd>
        </dl>
      </section>

      <section id="manual-estudio">
        <h3>Estúdio de entrevistas</h3>
        <dl>
          <dt>Preparação</dt><dd>Perguntas prováveis sobre a vaga e roteiros STAR baseados em fatos do seu currículo, com os resultados que você ainda precisa preencher.</dd>
          <dt>Revisão</dt><dd>Analisa a sua fala em uma entrevista já realizada. Entra no relatório quando o campo de transcrição estiver preenchido; a transcrição informada em Áudios e transcrições aparece ali automaticamente.</dd>
        </dl>
      </section>

      <section id="manual-audios">
        <h3>Áudios e transcrições</h3>
        <ol>
          <li>Transcreva a gravação autorizada da entrevista com a ferramenta de sua preferência e cole o texto no campo “Transcrição da entrevista”.</li>
          <li>Confira e corrija a transcrição.</li>
          <li>Se quiser, cole a vaga relacionada para dar contexto, e clique em “Gerar análise”.</li>
        </ol>
        <dl>
          <dt>Núcleo da Função</dt><dd>O problema central da posição, as entregas esperadas e como o sucesso será medido.</dd>
          <dt>Espectros de Atuação</dt><dd>Onde a vaga e a sua fala se posicionam entre o operacional e o estratégico, a execução e a liderança, entre outros eixos.</dd>
          <dt>Framework e Diagnóstico</dt><dd>Os métodos citados na conversa e um diagnóstico estruturado das suas respostas.</dd>
          <dt>Evolução AI</dt><dd>Como a IA aparece e tende a transformar a função, e como você pode se posicionar.</dd>
        </dl>
      </section>

      <section id="manual-perfil">
        <h3>Banco de perfil</h3>
        <p>É o seu acervo profissional: todos os currículos que você já criou, as respostas sobre atribuições e anotações livres. No ranking e na reescrita, a IA consulta esse material como fonte de fatos, para trazer termos, números e experiências reais em vez de inventar.</p>
        <ol>
          <li>Em “Currículos”, envie os arquivos em PDF, Word ou texto, ou cole o texto. “Usar nas atividades” torna uma versão o currículo em uso.</li>
          <li>Em “O que mais a IA deve saber sobre você”, escreva conquistas, números e contexto. Se você já conversa com o Claude sobre a sua carreira, peça a ele um resumo completo do seu perfil e cole ali.</li>
          <li>Baixe a cópia de segurança de tempos em tempos.</li>
        </ol>
        <dl>
          <dt>Onde o banco fica guardado</dt><dd>Só neste navegador, neste computador. Ele não vai para o servidor do site e não aparece para outras pessoas. Para usar em outro computador, baixe a cópia de segurança e restaure nela. Limpar os dados do navegador apaga o banco.</dd>
          <dt>O que a IA do site sabe sobre você</dt><dd>Apenas o que estiver na tela e no banco de perfil. A IA do site não tem acesso às suas conversas no aplicativo do Claude nem à memória dele; por isso vale colar aqui o resumo do seu perfil.</dd>
          <dt>Desligar</dt><dd>Desmarque “Usar o banco de perfil nas análises com IA” para que nada do banco seja enviado.</dd>
        </dl>
      </section>

      <section id="manual-chaves">
        <h3>Privacidade</h3>
        <p>O site não pede chaves de API a quem o utiliza. A chave que alimenta as análises com IA é configurada pelo responsável pelo site, fica guardada no servidor e não é exibida nem compartilhada com visitantes.</p>
        <dl>
          <dt>O que sai do seu navegador</dt>
          <dd>Ao gerar uma análise com IA: o currículo, a vaga e a transcrição usados na atividade, enviados ao servidor do site e dele à Anthropic, que produz a análise. No ranking e na reescrita, seguem também as suas respostas e o conteúdo do banco de perfil, enquanto ele estiver ligado. Ao se inscrever na comunidade: os dados do formulário, enviados à V-WORK.</dd>
          <dt>O que fica guardado no seu navegador</dt>
          <dd>Os filtros do Radar e o banco de perfil (currículos, respostas e anotações). Nada disso é guardado no servidor do site.</dd>
        </dl>
      </section>

      <section id="manual-problemas">
        <h3>Problemas comuns</h3>
        <dl>
          <dt>“Esta atividade usa IA, que ainda não foi ativada neste site”</dt>
          <dd>O responsável ainda não configurou a chave da IA no servidor. O Ranking CV × JD continua funcionando por regras locais; para as demais atividades, fale com o responsável pelo site.</dd>
          <dt>O site pede um código de acesso</dt>
          <dd>O responsável restringiu o uso da IA a quem tem o código. Peça o código a ele; depois de informado, fica salvo neste navegador.</dd>
          <dt>“A Anthropic recusou a chave configurada no servidor”</dt>
          <dd>A chave do site está incorreta ou foi revogada. O responsável pelo site precisa trocá-la.</dd>
          <dt>“Limite de uso da IA atingido” ou “serviço sobrecarregado”</dt>
          <dd>Foram muitas análises em pouco tempo, ou o serviço de IA está ocupado. Aguarde alguns minutos e gere de novo; as seções concluídas permanecem na tela.</dd>
          <dt>Os bullets do currículo não aparecem com hífen depois de importar</dt>
          <dd>O arquivo usa um marcador que o site não reconheceu. No campo “Currículo revisado”, comece cada bullet com um hífen e um espaço. A reescrita preserva exatamente os bullets que estiverem nesse campo.</dd>
          <dt>O texto do currículo saiu embaralhado ou incompleto</dt>
          <dd>Acontece com PDFs em colunas ou escaneados. Corrija o texto no campo “Currículo revisado” antes de gerar, ou envie o currículo em DOCX ou TXT.</dd>
          <dt>“As fontes não responderam” ou “sem resposta agora” no Radar</dt>
          <dd>A Gupy ou a Remotive não respondeu naquele momento. Busque de novo em instantes ou use os atalhos de “Buscar em 42 sites”.</dd>
          <dt>“Arquivo inválido” ao importar o JSON</dt>
          <dd>O arquivo precisa ser o JSON da rodada do Head Hunter Diário, com a lista <code>vagas</code>.</dd>
        </dl>
      </section>
    </div>
  </dialog>
}
