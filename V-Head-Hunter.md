# V-Head Hunter · Departamento de Profissionais

A rota pública é `/v-head-hunter/`. Depois do deploy do ATS Analyzer no Netlify, use um link para essa rota na porta do Departamento de Profissionais da Tower. O Analyzer continua em `/`.

## Configuração no Netlify

Use o comando `npm run build` e publique `out`, conforme netlify.toml. As funções ficam em `netlify/functions`. Cadastros autorizados usam o store privado `community-applications` do Netlify Blobs. Configure `VWORK_DIRECTORY_TOKEN` como segredo das funções e disponibilize a credencial aos responsáveis pelo departamento. A consulta retorna até 50 perfis por pesquisa. No preview, use apenas inscrições de teste, pois o store é compartilhado entre deploys do mesmo site.

O radar consulta Gupy e Remotive por demanda (função `job-radar`, que responde `{ vagas, fontes }` e segue funcionando quando uma das fontes falha) e importa o JSON do Head Hunter Diário, com a lista `vagas`. Rodadas sem descrição completa pedem o texto na tela de análise.

“Buscar em 42 sites” (`lib/jobSites.ts`) monta, com o cargo e os filtros, um atalho para cada portal, ATS, consultoria e empresa acompanhados. LinkedIn, Indeed, Google for Jobs, Gupy, Vagas.com e Catho abrem a busca do próprio site; os demais abrem uma busca no Google restrita às páginas de vagas do site (`site:`), porque não oferecem endereço de busca estável nem consulta automática. Todos abrem na sessão do próprio usuário.

O radar tem filtros de país, estado, cidade, data de publicação, regime, senioridade, contrato e fonte (`lib/jobFilters.ts`). Eles filtram a lista na página e entram nos atalhos de busca dos sites. Local e data são estritos (vaga sem a informação fica de fora); regime, senioridade e contrato só excluem quando o texto contradiz o filtro. A função `job-radar` devolve até 100 vagas de cada fonte, com regime, tipo de contrato e salário quando a fonte informa. Na rodada importada, `data_publicacao`, `regime`, `tipo_contrato` e `salario` são opcionais. Os filtros ficam salvos no `localStorage` (`vh_radar_filters`).

A página é dividida em telas (Início, Comunidade, Radar de vagas, Engenharia reversa da vaga, Ranking CV × JD, Estúdio de entrevistas, Áudios e transcrições e Banco de perfil), abertas pelo menu lateral esquerdo; o endereço acompanha a tela (`#radar`, `#estudio`…). O último item do menu abre o Manual em pop-up (`#manual`).

## IA para todos os visitantes

As análises com IA (modelo `claude-opus-5-5`, respostas em JSON estruturado desenhadas como cartões) passam pela função de borda `netlify/edge-functions/ai.ts`, servida em `/api/ai`. Ela guarda a chave do site, só executa as tarefas listadas em `lib/aiTasks.ts` (os prompts ficam no servidor, não no navegador) e repassa a resposta da Anthropic em streaming. A chave vai sempre direto para `api.anthropic.com`; o AI Gateway da Netlify não é usado, então o uso da IA é cobrado apenas pela Anthropic.

Variáveis de ambiente na Netlify (escopo Functions; valem a partir de um novo deploy):

- `VWORK_ANTHROPIC_KEY`: chave Anthropic do site. Sem ela, a IA do servidor fica inativa e os visitantes usam apenas o Ranking CV × JD por regras locais.
- `VWORK_ACCESS_CODE` (opcional): quando definida, só quem informar esse código usa a IA. O código fica salvo no navegador do visitante.

Proteções: pedidos aceitos apenas da própria página do site, corpo de até 400 mil caracteres, modelo e limite de resposta fixos no servidor e até 20 pedidos por minuto por visitante (`rateLimit` na configuração da função). Recomenda-se definir um limite de gasto mensal no console da Anthropic.

Nenhuma chave de API fica no navegador. A área do responsável, um painel oculto no fim da página (botão invisível no canto inferior direito do rodapé, alcançável por Tab, ou endereço `#configuracoes`), apenas mostra se a IA do servidor está ativa e como configurá-la. As chaves que versões anteriores salvavam no `localStorage` (`ats_mvp_key`, `vh_openai_key`) são apagadas ao abrir o site. Em Áudios e transcrições o usuário cola a transcrição pronta; o site não transcreve gravações. PDF e Word são gerados no navegador.

No Ranking CV × JD, cada termo ausente, ponto de atenção e bloco do currículo diagnosticado pela IA ganha uma caixa de seleção. “Otimizar pontos selecionados para ATS” envia só os itens marcados ao motor de reescrita (tarefa `otimizacao` em `lib/aiTasks.ts`, com as regras de exact-match, métricas, escrita humanizada e formato de texto simples) e mostra a nota estimada, o antes e depois e o currículo completo em texto limpo.

Reescrita por linhas: a IA recebe o currículo com as linhas numeradas (`curriculo_numerado`) e devolve só as alterações (`alteracoes`: `linha`, `acao` `substituir` ou `inserir_abaixo`, `texto`, `itens`, `justificativa_ats`). `applyEdits` em `lib/cvText.ts` aplica cada uma sobre o texto original: o que não foi citado fica idêntico, uma linha continua sendo uma linha e um bullet continua sendo um bullet, então a quantidade de bullets não muda por construção. São recusadas as alterações que apagam um número do currículo, encurtam o trecho (menos de 70% das palavras), passam muito do tamanho original ou apontam uma linha inexistente; no máximo 2 linhas novas, nunca bullets. Se um item selecionado ficar sem alteração ou houver recusas, a tela pede uma única rodada de correção (`correcao_necessaria`). Essa abordagem substituiu a devolução do currículo inteiro pela IA, que encurtava o texto e perdia bullets.

Importação de arquivos (`lib/fileExtraction.ts`): o Word é lido com estrutura (`mammoth.convertToHtml` + `htmlToCvText`), para cada item de lista virar uma linha com hífen; o PDF passa por `joinWrappedLines`, que junta as linhas quebradas, e `cleanForAts` reconhece os marcadores de fontes de símbolos (área de uso privado do Unicode). Antes disso os bullets chegavam sem marcador.

Perguntas sobre atribuições: o ranking devolve `perguntas` (de 4 a 8 com nota abaixo de 75; até 3 acima disso) sobre o que a vaga pede e o currículo não comprova. As respostas (sim, em parte, não, com detalhes) seguem para a reescrita em `respostas_do_candidato`; as afirmativas contam como itens a atender e o “não” nunca é afirmado no currículo.

Banco de perfil (`lib/profileBank.ts`, `useProfileBank.ts`, `Profile.tsx`, tela `#perfil`): currículos, respostas e anotações do profissional, guardados no `localStorage` do navegador (`vh_profile_bank`), com cópia de segurança em JSON. `bankEvidence` monta o contexto `banco_de_perfil` (anotações, fatos confirmados e currículos mais recentes, até 45 mil caracteres) enviado ao ranking e à reescrita enquanto o banco estiver ligado. Não há banco no servidor: o site não tem login, e guardar currículos de visitantes no servidor exigiria autenticação.

`app/v-head-hunter/cvFile.ts` gera o currículo em Word, PDF e `.txt`, em uma coluna. Os formatos vão do mais arejado (fonte 12, margens de 25 mm) ao mais compacto (fonte 9); vale o primeiro em que o currículo cabe em até 2 páginas, de modo que um currículo de 2 páginas continua com 2 páginas e nada é cortado.

Os relatórios das atividades seguem um formato de leitura rápida (`sectionSchema` em `lib/aiTasks.ts`): `resumo` em uma frase, `indicadores` de 0 a 100, `cartoes` curtos e `proximo_passo`. O ranking traz também `resumo`, `pontos_fortes` e a distância para a próxima faixa. `app/v-head-hunter/report.ts` gera o PDF e o Word no mesmo formato visual da tela.
