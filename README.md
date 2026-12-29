## Conta e backup na nuvem (Supabase)

A integração adiciona cadastro e login por e-mail/senha, confirmação de e-mail, recuperação de senha e backup manual da conta.

- Projeto Supabase: `low-volume-tracker` (região São Paulo, `sa-east-1`).
- A aplicação usa somente a chave pública `sb_publishable_...`; nenhuma chave secreta ou service role é distribuída no navegador.
- A tabela `public.user_backups` tem RLS habilitado. Cada usuário autenticado só pode ler, criar, atualizar ou excluir a própria linha.
- Em Configurações, entre na conta e escolha **Enviar dados deste aparelho** ou **Restaurar dados da nuvem**. Não há sobrescrita automática: enviar sobre um backup existente e restaurar sobre dados locais pedem confirmação.
- As fotos do diário (IndexedDB) ainda ficam apenas no aparelho. Exporte-as separadamente; esta sincronização cobre os dados serializados no backup JSON existente.
- O modo offline e o armazenamento local continuam sendo a base do app. O backup em nuvem exige conexão.

### Configuração de autenticação

No Supabase Dashboard → Authentication → URL Configuration, configure:

- **Site URL:** `https://luizpedro28.github.io/low-volume-tracker/`
- **Redirect URLs:** `https://luizpedro28.github.io/low-volume-tracker/`

O app calcula o redirecionamento com `location.origin + location.pathname`, então o caminho `/low-volume-tracker/` faz parte da URL. Confirme também que o Email provider está habilitado e que as mensagens de confirmação/recuperação estão configuradas.

A chave pública e a URL do projeto ficam em `supabase-sync.js`; são identificadores públicos do cliente, protegidos no banco pelas políticas RLS. Nunca substitua por uma chave `service_role` ou secret.

## Assistente de IA removido

A aba **IA** (chat com Gemini/Anthropic, com chave de API própria) foi **removida** do app, junto com as configurações dela. Ao abrir esta versão, as chaves e a conversa antigas são apagadas do aparelho. O que continua: **Importar treino por arquivo**, em que você gera o plano em qualquer IA externa (botão "Copiar instruções para outra IA") e importa o arquivo aqui. As seções antigas deste README que falam do assistente (changelogs e ideias) descrevem versões anteriores.

## Painel do Histórico (novo)

Na aba **Histórico**, acima da lista de sessões:

- **Visão geral:** meta de treinos por semana (editável), escolha de em que dia a semana começa (domingo ou segunda), sequência de semanas batendo a meta, treinos em 30 dias e variação do volume em 7 dias. Botão para **exportar o histórico em CSV** (abre no Excel/Planilhas).
- **Calendário:** calendário mensal de verdade (D S T Q Q S S, domingo em vermelho). Dias com treino ficam marcados; toque em um dia para ver o treino, a academia, a duração, as séries e abrir o resumo. Navegue pelos meses com ‹ ›.
- **Séries por músculo na semana:** conta as séries de cada grupo muscular (músculo principal do exercício) de segunda a domingo, com uma referência semanal editável e a comparação com a semana passada.
- **Recordes pessoais:** maior carga de cada exercício (com as repetições) e 1RM estimado.
- **Pedindo atenção:** exercícios que não batem o melhor resultado há 3+ sessões, com ideias do que tentar.
- **Conquistas:** 16 conquistas com barra de progresso (treinos, sequência de semanas, recordes, evolução de carga, volume, variedade etc.).
- **Em números:** totais do seu histórico (treinos, séries, volume, tempo, dia da semana favorito, exercício e academia mais frequentes).
- **Pedindo atenção** também sugere um deload quando 2 ou mais exercícios estagnam juntos.
- **Peso corporal:** registro com data, gráfico e variação em 30 dias. O registro mais recente atualiza o peso usado no IMC. Entra no backup (`lvt_bodylog`).

## Backup do progresso (novo)

- **Configurações → Backup do progresso**: salva tudo (histórico, metas, planos, faixas de repetição, academias e preferências) em um único arquivo `.json`.
- **Trocar de celular**: abra o app no aparelho novo → *Restaurar de um arquivo* → escolha o backup. Os dados do aparelho são substituídos, e dá para **desfazer** logo depois.
- **Backup automático 1x por semana**: roda sozinho na primeira vez que o app é aberto depois de 7 dias sem backup (navegadores não permitem salvar arquivos com o app fechado). O arquivo vai para a pasta Downloads. Pode ser desligado.
- **Enviar / compartilhar**: manda o arquivo direto para o Google Drive, e-mail, WhatsApp etc. (onde o aparelho permitir).

## Atualização visual e faixas de repetição

- 10 temas completos, com paletas próprias para fundo, cartões, textos e destaques.
- Faixa geral de repetições em Configurações; deixe em branco para manter as faixas originais do plano.
- Faixa específica por exercício em Treino → Editar exercícios. A faixa específica tem prioridade sobre a geral.
- As faixas são aplicadas às metas e à progressão automática.

# Low Volume Tracker

Tracker de musculação feito com HTML, CSS e JavaScript puro — agora também é
um **PWA (Progressive Web App)**: instalável no celular/computador e funciona
offline depois da primeira visita.

## O que mudou nesta versão

- **🏁 Resumo do treino + tempo de treino**: ao finalizar, o app abre um
  resumo com o **tempo de treino**, séries, volume (com % em relação ao último
  treino do mesmo dia) e, exercício por exercício, se houve **progresso de
  carga ou de repetições** em relação à última vez (mais carga, ou a mesma
  carga com mais reps por série), além de recordes (🏆) e se a "meta de hoje"
  foi batida (🎯). Quando nada progrediu, ele diz isso sem drama e a meta
  continua valendo no próximo treino.
  - O tempo começa a contar na primeira atividade do treino (digitar uma
    carga, marcar uma série, concluir um passo do aquecimento ou abrir o modo
    foco) e termina quando você finaliza. Se você esquecer de finalizar (mais
    de 30 min sem nenhuma atividade), o tempo termina na última atividade em
    vez de contar até o momento em que você tocou em finalizar. Uma sessão
    parada há mais de 6 h é tratada como um treino novo.
  - O modo foco mostra o tempo decorrido enquanto você treina.
  - Cada treino no histórico mostra o tempo (⏱) e tem um botão "📊 Ver
    resumo" para rever a comparação depois. Treinos salvos antes desta versão
    não têm tempo registrado ("—").
- **🎯 Modo foco**: tela cheia, um exercício por vez, pensada para usar no
  meio do treino. Mostra a meta de hoje e o que você fez da última vez, campos
  grandes de carga/reps/RIR (com botões −/+ de 2,5 kg e de 1 rep), as bolinhas
  das séries, as anilhas por lado e, ao concluir cada série, inicia o descanso
  automaticamente (com +30 s e "Pular"). Mantém a tela ligada enquanto está
  aberto. Ao terminar a última série pede uma nota e salva o treino no
  histórico. Tudo o que você registra ali aparece normalmente na lista de
  exercícios.
- **🧮 Calculadora de anilhas**: botão "🧮 Anilhas" na tela de Treino, nos
  exercícios com barra, no modo foco e no guia de aquecimento. Diz quais
  anilhas colocar de cada lado (com desenho), e avisa quando o peso não fecha
  exato com as anilhas que você tem. Em Configurações → "Anilhas e barra" dá
  para definir o peso da barra e as anilhas disponíveis na sua academia.
- **📂 Importar treino por arquivo**: gere um plano em outra IA, escolha o
  arquivo em Configurações → "Importar / exportar treino" e os dias e
  exercícios entram sozinhos (substituindo ou adicionando aos que você já
  tem). Nomes quase certos são ajustados para a biblioteca, exercícios
  desconhecidos entram como personalizados, e dá para **desfazer** a
  importação. Também dá para exportar seu plano atual no mesmo formato.
  - `instrucoes-para-ia.txt` (e o botão "🤖 Copiar instruções para outra IA"):
    texto pronto para colar em qualquer IA; ele descreve o formato, as regras e
    a lista de exercícios da biblioteca, e pede à IA que responda só com o JSON.
  - `modelo-treino.json`: exemplo do formato aceito.
  - Formato: `{"formato":"low-volume-tracker/treino","versao":1,"dias":[{"aba",
    "titulo","subtitulo","descanso","exercicios":[{"nome","series","reps"}]}]}`.
- **Meta de hoje (progressão automática)**: cada exercício mostra o que você
  fez na última sessão (carga × reps, RIR, data e academia) e *quanto tentar
  a mais*, em carga ou em reps, pela regra da dupla progressão: bateu o topo
  da faixa de reps em todas as séries do topo — ou sobrou muita reserva (RIR
  médio ≥ 3) — a meta é subir a carga (~3%, em passos de 2,5 kg / 5 lb), com
  as reps esperadas na carga nova; no meio da faixa, mesma carga e +1 rep;
  abaixo do mínimo, mantém a carga e busca o mínimo. Prioriza o histórico da
  academia atual (e avisa quando usou o de outra). O botão "Usar meta"
  preenche as séries, e os campos já mostram a meta como sugestão.
  Exercícios sem histórico mostram só uma orientação; os de tempo (prancha
  etc.) não têm meta.
- **Aquecimento automático a partir dos treinos passados**: o aquecimento
  guiado agora usa a *meta de hoje* como carga de trabalho (ex.: se a meta
  é 82,5 kg, a rampa é calculada sobre 82,5 kg), e o resumo do card lista, em
  cada exercício a aquecer, a meta correspondente.
- **Aquecimento guiado**: na tela de Treino o app mostra *em quais exercícios*
  aquecer e *com quais cargas*. Regra: aquecimento completo (2–3 séries
  progressivas, ex.: 50% × 8, 70% × 5, 85% × 2) no 1º exercício de cada
  região do corpo do dia; os demais, que usam músculos já aquecidos, pedem
  só um feeder (~65% × 5). As cargas saem de uma porcentagem da sua carga de
  trabalho — a que você ajustar ali, a digitada hoje ou a da sua última
  sessão (priorizando a academia atual) — arredondada de 2,5 em 2,5 kg
  (5 em 5 lb). O botão "▶ Iniciar guia" leva você passo a passo, com
  cronômetro de descanso entre as séries (não altera o seu descanso padrão).
  Exercícios por tempo (prancha etc.) ficam de fora; os passos feitos ficam
  salvos até você finalizar o treino.
- **Academia**: escolha onde está treinando direto na tela de Treino (lista
  que você mesmo monta). Em Histórico, filtre por academia para comparar sua
  evolução separadamente em cada lugar que você treina.
- **% de evolução**: cada sessão no histórico mostra um selo comparando o
  volume (carga × repetições) com a sessão anterior do mesmo dia de treino.
  O gráfico por exercício também ganhou um indicador "desde o treino
  anterior".
- **Nota do treino**: dê de 1 a 5 estrelas antes de finalizar a sessão —
  fica salva junto no histórico.
- **Correção importante no assistente de IA (Gemini)**: o app parou de
  "chutar" nomes de modelo fixos no código (o Google descontinuou vários
  seguidos: `gemini-2.0-flash` e depois até `gemini-1.5-flash`). Agora ele
  consulta a lista real de modelos disponíveis direto na API do Google,
  tanto no botão de teste em Configurações quanto automaticamente durante a
  conversa se o modelo parar de funcionar.
- **Novo botão "Testar chave e buscar modelos"** em Configurações →
  Assistente de IA, para confirmar se a chave do Gemini está certa e ver
  exatamente quais modelos ela pode usar.
- **Correção**: os campos de Provedor/Chave/Modelo do assistente de IA
  estavam sem estilo (apareciam com a aparência padrão do navegador) — agora
  seguem o visual do resto do app.
- **Resiliência de modelo (Gemini)**: se o modelo configurado for
  descontinuado pelo Google (já aconteceu com o `gemini-2.0-flash` durante o
  desenvolvimento), o app agora tenta modelos alternativos automaticamente e
  se autocorrige, em vez de simplesmente parar de funcionar.
- **150 exercícios** na biblioteca (antes 108), cobrindo mais variações de
  peito, costas, ombros, braços, pernas, glúteos, core e condicionamento.
- **Busca ao adicionar exercício**: em vez de um dropdown gigante, agora abre
  uma janela com campo de busca (por nome ou grupo muscular) tanto no "+
  Exercício" quanto em "Editar exercícios".
- **Gráfico de evolução por exercício**: na aba Histórico, escolha um
  exercício e veja um gráfico da carga máxima ao longo das sessões, com a
  variação total desde o primeiro registro.
- **Avaliação física**: em Configurações, informe peso e altura para calcular
  o IMC automaticamente (com a devida ressalva de que IMC não diferencia
  massa muscular de gordura).
- **Assistente de IA**: uma aba de chat onde você pode pedir ajuda para
  montar ou ajustar seus treinos e até enviar fotos do seu físico para
  receber feedback. Funciona com a **sua própria chave de API — Google
  Gemini (grátis) ou Anthropic Claude (pago)**
  (veja a seção específica abaixo — é essencial entender como isso funciona
  antes de usar).
- **Novo visual**, com identidade própria (tipografia condensada nos títulos,
  abas de dia em formato de "etiqueta", grade de séries em estilo caderno de
  treino e uma paleta inspirada em ferro/latão de academia). Inclui modo
  claro/escuro e 5 cores de destaque (Latão, Ferro, Ferrugem, Oliva, Grafite).
- **Edição de dias**: "Editar dias" permite renomear a aba e o título de cada
  dia, reordenar (↑/↓), adicionar, remover e marcar qualquer dia como "dia de
  descanso" — sem mexer em código.
- **Timer de descanso**: botão flutuante com predefinições (30s–3min), alarme
  sonoro, vibração e notificação, com opção de iniciar automaticamente ao
  marcar uma série como feita.
- **App de verdade**: manifest + service worker + ícones, então dá para
  instalar na tela inicial e abrir em tela cheia, sem barra do navegador,
  inclusive sem internet depois de aberto uma vez.
- Indicador de "último registro" de cada dia, no topo da sessão.
- Rascunho de carga/reps/RIR salvo a cada tecla digitada (mais seguro contra
  perda de dados).
- Dados antigos já salvos no navegador são migrados automaticamente para o
  novo formato — nada é perdido ao atualizar o arquivo.

## Recursos

- Treinos organizados por dia, com dias totalmente editáveis
- Registro de carga, repetições e RIR, com timer de descanso
- Histórico de sessões + gráfico de evolução por exercício
- Biblioteca com 150 exercícios, busca, execução e variações
- Avaliação física (IMC)
- Temas de cores e modo claro/escuro
- Instalável (PWA) e funciona offline
- Dados salvos no `localStorage` — sem conta, sem backend
- Responsivo para computador e celular

## Estrutura

```text
low-volume-tracker/
├── index.html         → o app
├── manifest.json       → metadados do PWA (nome, ícone, cor, modo standalone)
├── sw.js                → service worker (cache offline)
├── icons/
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-192.png
│   ├── icon-maskable-512.png
│   ├── apple-touch-icon.png
│   └── favicon-32.png
└── README.md
```

Todos os arquivos ficam na raiz do repositório — isso importa porque o
`manifest.json` e o `sw.js` usam caminhos relativos (`./`), o que é o que
funciona corretamente no GitHub Pages, inclusive quando o site é publicado em
um subcaminho como `https://usuario.github.io/repositorio/`.

## Como rodar localmente

Service workers só funcionam em `https://` ou em `http://localhost`, então
para testar o comportamento de PWA (não só o app em si) use um servidor
local em vez de abrir o arquivo direto com duplo clique:

```bash
python -m http.server 8000
```

Depois abra:

```text
http://localhost:8000
```

## Como colocar no GitHub

No terminal, dentro da pasta que contém `index.html`, `manifest.json`,
`sw.js` e `icons/`:

```bash
git init
git add .
git commit -m "feat: cria low volume tracker (PWA)"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

## GitHub Pages

No repositório do GitHub:

**Settings → Pages → Build and deployment → Source → Deploy from a branch → main → / (root) → Save**

Espere alguns instantes e acesse a URL que o GitHub Pages mostrar
(algo como `https://SEU_USUARIO.github.io/SEU_REPOSITORIO/`).

## Instalando como app

- **Android / Chrome / Edge**: abra o site publicado e vá em Configurações
  dentro do app → "Instalar app" (o botão só aparece quando o navegador
  permite instalação). Também é possível instalar pelo menu do navegador
  (⋮ → "Instalar app" / "Adicionar à tela inicial").
- **iPhone / iPad (Safari)**: abra o site, toque em Compartilhar → "Adicionar
  à Tela de Início". O iOS não expõe um evento de "instalar", por isso não há
  botão automático nesse caso.
- **Desktop (Chrome/Edge)**: ícone de instalação na barra de endereço, ou o
  mesmo botão "Instalar app" dentro de Configurações.

Depois de instalado, o app abre em tela cheia (sem a barra do navegador) e
continua funcionando mesmo sem internet, porque o `sw.js` guarda uma cópia do
app no dispositivo na primeira visita.

## Timer de descanso e limitações com a tela apagada

O timer flutuante toca alarme, vibra e manda notificação quando o descanso
termina. Ele tenta continuar funcionando em segundo plano tocando um áudio
quase inaudível em loop (truque que evita que o Android suspenda a aba), mas
nenhum app feito em navegador consegue garantir 100% de precisão com a tela
apagada por muito tempo — isso é uma limitação do sistema operacional, não
do app. Para máxima confiabilidade, ative "Manter a tela ligada" no painel do
timer.

## Atualizando o site depois de publicado

Como o service worker guarda uma cópia offline, navegadores que já instalaram
o app podem continuar vendo a versão antiga por um tempo. Sempre que você
alterar `index.html`, `manifest.json` ou os ícones e publicar de novo, edite
o topo do `sw.js` e mude o número da versão, por exemplo:

```js
const CACHE_NAME = "lvt-cache-v3";
```

para `"lvt-cache-v4"` (e assim por diante). Isso faz o service worker
descartar o cache antigo e buscar os arquivos novos na próxima abertura.

## Observação sobre os dados

O projeto usa `localStorage`. Os treinos, o histórico, a chave de API e a
conversa com o assistente ficam salvos no navegador/aparelho em que foram
registrados. Se você abrir o site em outro computador, navegador ou perfil,
os dados não aparecem automaticamente — não há sincronização entre
dispositivos.

## Observação sobre a fonte

Os títulos usam a fonte Oswald via Google Fonts (carregada pela internet na
primeira vez). Sem conexão, o app funciona normalmente com a fonte de
sistema como alternativa.

## Tecnologias

- HTML5
- CSS3
- JavaScript (gráficos em SVG nativo, sem biblioteca externa)
- Web Storage API (`localStorage`)
- Web App Manifest + Service Worker (PWA)

## Ideias para próximas versões

Nenhuma dessas está implementada ainda — é só um roteiro de possibilidades,
organizado por área, para quando quiser continuar evoluindo o app:

**Treino**
- Superset/circuito: agrupar exercícios para fazer em sequência, sem descanso
- Tempo de descanso configurável por exercício (não só um valor global)
- Calculadora de anilhas: mostrar quais anilhas colocar na barra pra bater o
  peso desejado
- Reordenar exercícios dentro do dia (arrastar ou botões ↑/↓, igual já existe
  para os dias)
- Modelos prontos de treino (push/pull/legs, upper/lower, full body) para
  importar com um toque em vez de montar do zero
- Sugestão automática de progressão de carga (ex.: "bateu RIR 0 nas duas
  últimas sessões, tente +2,5 kg")

**Histórico e evolução**
- Volume total por grupo muscular por semana, não só carga máxima por
  exercício
- Recordes pessoais (PRs) destacados automaticamente quando batidos
- Exportar/importar os dados em um arquivo (JSON) — útil como backup ou para
  levar o histórico para outro aparelho, já que hoje tudo fica só no
  navegador local
- Calendário estilo "heatmap" mostrando os dias em que você treinou

**Avaliação física**
- Fotos de progresso ao longo do tempo, com comparação lado a lado por data
- Medidas corporais além de peso/altura (braço, cintura, coxa etc.)
- Gráfico do peso corporal ao longo do tempo, junto com o gráfico de carga

**Assistente de IA**
- Geração de um treino completo a partir de um objetivo em uma frase (ex.:
  "monta um ABC de 4 dias focado em hipertrofia") direto para dentro do plano
- O assistente sugerir progressão de carga com base no histórico real
- Mais provedores, incluindo opções que rodam localmente no navegador sem
  precisar de internet ou chave nenhuma (com menos qualidade que os modelos
  em nuvem, mas 100% grátis e privado)

**Geral / PWA**
- Sincronizar entre aparelhos (por exemplo exportando/importando o backup
  em JSON manualmente, já que o app não tem conta nem servidor próprio)
- Lembrete/notificação programada para o dia de treino
- Suporte a mais de um perfil no mesmo aparelho


## Registro de exercício não realizado ("Dane-se")
Na tela de treino, cada exercício possui o botão **Dane-se**. Ele permite registrar um exercício que não pôde ser realizado (por exemplo, equipamento ocupado e nenhuma alternativa disponível), com um motivo opcional/editável no momento do registro. O exercício não é contado como concluído nem entra nos cálculos de carga/volume. Ao finalizar a sessão, a ocorrência é salva no histórico vinculada àquele treino e àquele dia. É possível desfazer o registro antes de finalizar.


## Novidades desta versão

- **Observações por exercício**: registre detalhes como regulagem da máquina, pegada, posição do banco ou execução. A observação aparece no card durante o treino.
- **Variação independente**: transforme o exercício atual em uma variação com nome próprio (por exemplo, "Tríceps na polia — polia pesada"). Como o nome é independente, histórico, gráfico e progressão não são comparados com o exercício convencional.
- **Reordenação durante o treino**: use as setas ↑ e ↓ em cada card para mover o exercício rapidamente. Séries já preenchidas e marcações de indisponibilidade acompanham o exercício ao mudar de posição.


## Correção de compatibilidade (v16)

- Migração automática de planos antigos com dias e exercícios armazenados nos campos `ex`, `exercicios`, `exercises`, `lista` ou `items`.
- Normalização de exercícios salvos como arrays, textos ou objetos, preservando nome, faixa, séries e observações.
- Um dia que contenha exercícios não será marcado como descanso, mesmo que o sinalizador antigo esteja inconsistente.
- A progressão de repetições respeita a prioridade: faixa específica do exercício, faixa geral das configurações e, por último, faixa original.
- Metas de repetições permanecem dentro dos limites mínimo e máximo configurados.


## Versão 6 — Central de desempenho
- Check-in diário de recuperação (sono, disposição, dor muscular e estresse).
- Painel Coach com tendências dos últimos 30 dias e heurística de possível estagnação.
- Distribuição semanal estimada por grupo muscular.
- Registro de peso e medidas corporais.
- Comparador dos últimos 30 dias com os 30 anteriores.
- Consulta de alternativas da biblioteca.
- Exportação CSV dos check-ins e medidas.

Os novos dados ficam em `lvt_insights_v1`, isolados das chaves antigas para preservar compatibilidade. As análises são heurísticas e não substituem avaliação profissional.

## V7 — análise avançada e acompanhamento local

A V7 acrescenta módulos locais para:
- Coach aprofundado com tendências de desempenho, RIR e check-ins de recuperação;
- estimativa de séries diretas e indiretas (1 e 0,5 série equivalente, respectivamente);
- esquema corporal interativo por grupo muscular;
- seletor de substituição integrado a cada exercício do treino;
- gráficos por exercício (1RM estimado por Epley, carga, repetições e volume);
- blocos de periodização com duração, foco e semana atual;
- gráficos de evolução das medidas;
- diário fotográfico armazenado no IndexedDB do navegador;
- metas com progresso e notificações locais mediante permissão;
- escolha dos painéis exibidos na Central de desempenho;
- relatório imprimível para salvar como PDF pelo navegador.

### Dados e privacidade na V7

Os novos registros estruturados usam chaves `lvt_v7_*` no `localStorage`, que entram no sistema de backup JSON já existente. As fotografias ficam no IndexedDB do mesmo navegador/aparelho e não são enviadas a servidores. Baixe as fotos individualmente no Diário Fotográfico para manter uma cópia externa; elas não são incorporadas ao backup JSON nesta versão. O app continua sem API paga e sem dependência de rede para as novas funções. A fonte tipográfica remota existente na V6 mantém fallback local do sistema.

### Limitações importantes

- O volume direto/indireto é uma estimativa operacional baseada nos grupos musculares cadastrados na biblioteca; não representa equivalência fisiológica validada.
- O esquema corporal é ilustrativo e não é um atlas anatômico em escala.
- A demonstração de exercícios usa instruções textuais locais; não inclui vídeos remotos.
- Notificações são verificadas enquanto o app está aberto ou quando ele volta a ficar visível; navegadores podem limitar notificações em segundo plano.
- O PDF é gerado pelo diálogo de impressão do navegador: escolha “Salvar como PDF”.
