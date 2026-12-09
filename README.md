# PLAYTV — Streaming e IPTV multiplataforma

## 🔗 Acesso online (mobile · desktop · web)

**https://tardinnnn.github.io/playtv/**

Abra esse link em qualquer navegador — celular, computador, tablet ou Smart TV
com navegador. Nenhuma instalação necessária. Para instalar como app (PWA),
use "Adicionar à tela inicial" / "Instalar app" no menu do navegador.

Repositório: https://github.com/tardinnnn/playtv

---

App responsivo para **Smart TV, celular e notebook** (PWA instalável, sem build).
Visual estilo Netflix/Prime Video: banners em destaque, fileiras por categoria,
busca, favoritos e capas personalizadas com a marca PLAYTV.

## Categorias
Filmes · Séries · Documentários · GL (Girls' Love) · Animes · Desenhos · **Canais ao Vivo (IPTV)**

## Como abrir
- **Online (recomendado):** https://tardinnnn.github.io/playtv/ — funciona em mobile, desktop e web.
- **Local rápido:** abra `index.html` no navegador.
- **Recomendado (PWA + offline):** sirva a pasta com qualquer servidor estático, ex.:
  `npx serve playtv` ou `python -m http.server 8000` dentro de `playtv/`.
  Depois instale como app pelo navegador se desejar.

## Catálogo real (TMDB) + reprodução real (Xtream/M3U)
- **TMDB:** a chave do criador já vem embutida (`js/config.js`) — visitante abre
  o link e o catálogo real carrega sozinho, sem inserir nada. Em **＋ Conectar → TMDB**
  é possível colar outra chave gratuita de
  [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) (v3 ou token v4) para substituir a padrão.
  O app carrega filmes, séries, documentários, GL, animes e desenhos **reais**
  (pt-BR) com pôsteres/backdrops oficiais, notas, sinopses, elenco e trailers
  do YouTube. Sem chave, usa o catálogo de demonstração.
- **Xtream Codes:** **＋ Conectar → Xtream** — servidor/usuário/senha do painel.
  Carrega canais ao vivo, filmes e séries do provedor; títulos iguais aos do
  TMDB são casados automaticamente e passam a tocar o conteúdo completo.
- **M3U:** aba Lista M3U (URL ou arquivo) — canais em Canais ao Vivo.

## Recursos
- **Player:** HLS (canais) e MP4, tela cheia, busca ±10s, volume, retoma de onde parou
  ("Continuar assistindo") e próximo episódio automático.
- **Áudio e legenda multilíngues (PT · EN · ES · FR):** seletores no player e na
  página do título. Em canais HLS usa as trilhas reais do stream; em MP4 as
  trilhas de legenda são geradas nos 4 idiomas.
- **Qualidade:** menu no player (nos canais HLS troca a resolução na hora:
  1080p/720p/480p/automática) e vale para o download nos demais.
- **Downloads:** baixa o arquivo de verdade (IndexedDB) com progresso, pausa e
  continuar. Fica na aba exclusiva **Meus Downloads**, com "Assistir offline" e
  "Salvar arquivo". Se um stream bloquear download, o item é registrado para
  assistir na aba (via stream).
- **IPTV:** botão **＋ Conectar** → cole a URL M3U ou envie/arraste um `.m3u` (aba Lista M3U).
  Os canais da sua lista aparecem em *Canais ao Vivo* (salvos no dispositivo).
- **Modo TV:** botão 📺 amplia a interface; setas do teclado/controle remoto
  navegam pela grade de foco, Enter abre, Esc volta.
- **Favoritos e progresso** salvos no dispositivo (localStorage).

## Trocar o conteúdo
- Catálogo: edite `js/catalog.js` (`CATALOG` / `DEFAULT_CHANNELS`) — cada título
  tem `src` (MP4 ou HLS), `category` e opções de `audio`.
- Canais: importe sua própria lista M3U pelo app (recomendado).

## Nota
O catálogo incluído usa trechos/trailers públicos de demonstração (media.w3.org,
samplelib, MDN) para validar o app — o antigo bucket de amostras do Google
passou a retornar 403. Use somente conteúdo/listas às quais você tem direito de acesso.

## Auditoria de reprodução (2026-12-09)
Varredura automatizada dos **252 títulos** do catálogo TMDB (Filmes 49 · Séries 52 ·
Documentários 40 · GL 40 · Animes 40 · Desenhos 31): cada título foi aberto pela
ficha e o botão **Assistir** foi acionado, conferindo o título exibido no player,
o arquivo carregado e o estado do vídeo. Resultado: **0 incompatibilidades** —
nenhum título toca outro filme sob a própria capa. Sem fonte conectada, títulos
sem arquivo próprio abrem a **prévia pública rotulada** (cabeçalho mostra o nome
real do arquivo + "não tem fonte conectada"); o trailer oficial fica apenas no
botão secundário **Trailer**. Também testados: busca TMDB, favoritos, download
(baixa → Meus Downloads → Assistir), episódios de série, hero, canais ao vivo
demo (HLS), Modo TV e layout mobile (324px, sem overflow horizontal).
