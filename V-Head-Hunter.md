# V-Head Hunter · Departamento de Profissionais

A rota pública é `/v-head-hunter/`. Depois do deploy do ATS Analyzer no Netlify, use um link para essa rota na porta do Departamento de Profissionais da Tower. O Analyzer continua em `/`.

## Configuração no Netlify

Use o comando `npm run build` e publique `out`, conforme netlify.toml. As funções ficam em `netlify/functions`. Cadastros autorizados usam o store privado `community-applications` do Netlify Blobs. Configure `VWORK_DIRECTORY_TOKEN` como segredo das funções e disponibilize a credencial aos responsáveis pelo departamento. A consulta retorna até 50 perfis por pesquisa. No preview, use apenas inscrições de teste, pois o store é compartilhado entre deploys do mesmo site.

O radar usa Remotive por demanda e importa o JSON do Head Hunter Diário, com a lista `vagas`. LinkedIn e Indeed abrem buscas na sessão do próprio usuário. Rodadas sem descrição completa pedem o texto na tela de análise.

A página é dividida em telas (Início, Comunidade, Radar de vagas, Engenharia reversa da vaga, Ranking CV × JD, Estúdio de entrevistas e Áudios e transcrições), abertas pelo menu lateral esquerdo; o endereço acompanha a tela (`#radar`, `#estudio`…). O último item do menu abre o Manual em pop-up (`#manual`).

As análises usam a chave Anthropic do responsável pelo site (modelo `claude-opus-5-5`, respostas em JSON estruturado desenhadas como cartões). Sem chave, só o Ranking CV × JD funciona, por regras locais. Transcrição opcional usa uma chave OpenAI. As chaves não têm tela nem item de menu: ficam na área do responsável, um painel oculto no fim da página, aberto por um botão invisível no canto inferior direito do rodapé (alcançável por Tab) ou pelo endereço `#configuracoes`. São salvas uma única vez no `localStorage` do navegador do responsável (`ats_mvp_key` e `vh_openai_key`). Visitantes sem chave veem apenas a aderência local; nada é pedido a eles. O botão informa quando o material será enviado ao provedor. PDF e Word são gerados no navegador.

No Ranking CV × JD, cada termo ausente, ponto de atenção e bloco do currículo diagnosticado pela IA ganha uma caixa de seleção. “Otimizar pontos selecionados para ATS” envia só os itens marcados ao motor de reescrita (`app/v-head-hunter/Optimizer.tsx`, prompt de sistema com as regras de exact-match, métricas, escrita humanizada e formato de texto simples) e mostra a nota estimada, o antes e depois e o currículo completo em texto limpo, com cópia e download em `.txt`.
