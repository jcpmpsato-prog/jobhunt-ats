# V-Head Hunter · Departamento de Profissionais

A rota pública é `/v-head-hunter/`. Depois do deploy do ATS Analyzer no Netlify, use um link para essa rota na porta do Departamento de Profissionais da Tower. O Analyzer continua em `/`.

## Configuração no Netlify

Use o comando `npm run build` e publique `out`, conforme netlify.toml. As funções ficam em `netlify/functions`. Cadastros autorizados usam o store privado `community-applications` do Netlify Blobs. Configure `VWORK_DIRECTORY_TOKEN` como segredo das funções e disponibilize a credencial aos responsáveis pelo departamento. A consulta retorna até 50 perfis por pesquisa. No preview, use apenas inscrições de teste, pois o store é compartilhado entre deploys do mesmo site.

O radar usa Remotive por demanda e importa o JSON do Head Hunter Diário, com a lista `vagas`. LinkedIn e Indeed abrem buscas na sessão do próprio usuário. Rodadas sem descrição completa pedem o texto na tela de análise.

O radar tem filtros de país, estado, cidade, data de publicação, regime, senioridade, contrato e fonte (`lib/jobFilters.ts`). Eles filtram a lista na página e entram nos endereços de busca do LinkedIn e do Indeed. Local e data são estritos (vaga sem a informação fica de fora); regime, senioridade e contrato só excluem quando o texto contradiz o filtro. A função `job-radar` devolve até 100 vagas da Remotive, com tipo de contrato e salário. Na rodada importada, `data_publicacao`, `regime`, `tipo_contrato` e `salario` são opcionais. Os filtros ficam salvos no `localStorage` (`vh_radar_filters`).

A página é dividida em telas (Início, Comunidade, Radar de vagas, Engenharia reversa da vaga, Ranking CV × JD, Estúdio de entrevistas e Áudios e transcrições), abertas pelo menu lateral esquerdo; o endereço acompanha a tela (`#radar`, `#estudio`…). O último item do menu abre o Manual em pop-up (`#manual`).

## IA para todos os visitantes

As análises com IA (modelo `claude-opus-5-5`, respostas em JSON estruturado desenhadas como cartões) passam pela função de borda `netlify/edge-functions/ai.ts`, servida em `/api/ai`. Ela guarda a chave do site, só executa as tarefas listadas em `lib/aiTasks.ts` (os prompts ficam no servidor, não no navegador) e repassa a resposta da Anthropic em streaming. A chave vai sempre direto para `api.anthropic.com`; o AI Gateway da Netlify não é usado, então o uso da IA é cobrado apenas pela Anthropic.

Variáveis de ambiente na Netlify (escopo Functions; valem a partir de um novo deploy):

- `VWORK_ANTHROPIC_KEY`: chave Anthropic do site. Sem ela, a IA do servidor fica inativa e os visitantes usam apenas o Ranking CV × JD por regras locais.
- `VWORK_ACCESS_CODE` (opcional): quando definida, só quem informar esse código usa a IA. O código fica salvo no navegador do visitante.

Proteções: pedidos aceitos apenas da própria página do site, corpo de até 400 mil caracteres, modelo e limite de resposta fixos no servidor e até 20 pedidos por minuto por visitante (`rateLimit` na configuração da função). Recomenda-se definir um limite de gasto mensal no console da Anthropic.

Nenhuma chave de API fica no navegador. A área do responsável, um painel oculto no fim da página (botão invisível no canto inferior direito do rodapé, alcançável por Tab, ou endereço `#configuracoes`), apenas mostra se a IA do servidor está ativa e como configurá-la. As chaves que versões anteriores salvavam no `localStorage` (`ats_mvp_key`, `vh_openai_key`) são apagadas ao abrir o site. Em Áudios e transcrições o usuário cola a transcrição pronta; o site não transcreve gravações. PDF e Word são gerados no navegador.

No Ranking CV × JD, cada termo ausente, ponto de atenção e bloco do currículo diagnosticado pela IA ganha uma caixa de seleção. “Otimizar pontos selecionados para ATS” envia só os itens marcados ao motor de reescrita (tarefa `otimizacao` em `lib/aiTasks.ts`, com as regras de exact-match, métricas, escrita humanizada e formato de texto simples) e mostra a nota estimada, o antes e depois e o currículo completo em texto limpo, com cópia e download em `.txt`.
