/* ═════════ PLAYTV — Catálogo ═════════
   Trechos/trailers públicos de demonstração (media.w3.org, samplelib,
   test-videos.co.uk, MDN) — leves para abrir rápido. O antigo bucket do
   Google (gtv-videos-bucket) passou a retornar 403 e foi substituído.
   Para trocar o conteúdo, edite `src` de cada título ou importe IPTV.
   `hue` gera a capa personalizada PLAYTV; `audio` lista as opções disponíveis. */
const SRC = {
  sintelTrailer: "https://media.w3.org/2010/05/sintel/trailer.mp4",
  bunnyTrailer: "https://media.w3.org/2010/05/bunny/trailer.mp4",
  movie300: "https://media.w3.org/2010/05/video/movie_300.mp4",
  sintel10: "https://test-videos.co.uk/vids/sintel/mp4/h264/720/Sintel_720_10s_1MB.mp4",
  bunny10: "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4",
  sample30: "https://download.samplelib.com/mp4/sample-30s.mp4",
  sample20: "https://download.samplelib.com/mp4/sample-20s.mp4",
  sample15: "https://download.samplelib.com/mp4/sample-15s.mp4",
  sample10: "https://download.samplelib.com/mp4/sample-10s.mp4",
  flower: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
};
const HLS_TEST = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

const CATALOG = [
  /* ── FILMES ── */
  {id:"f1", title:"Sintel — A Busca pela Amizade", category:"Filmes", year:2010, rating:7.9, age:"10", duration:"14min",
   synopsis:"Uma jovem guerreira atravessa desertos e montanhas geladas em busca do dragão que um dia salvou. Uma aventura de fantasia sobre coragem, solidão e o tempo.",
   src:SRC.sintelTrailer, hue:205, genre:"Fantasia", featured:true, match:98,
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Original + Legenda PT"}]},
  {id:"f2", title:"Lágrimas de Aço", category:"Filmes", year:2012, rating:7.4, age:"12", duration:"12min",
   synopsis:"Quarenta anos após uma revolta de máquinas, um grupo de cientistas revive o passado para tentar salvar o futuro da humanidade.",
   src:SRC.movie300, hue:215, genre:"Ficção", featured:true, match:95,
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}]},
  {id:"f3", title:"O Grande Coelho", category:"Filmes", year:2008, rating:8.1, age:"L", duration:"10min",
   synopsis:"Uma aventura animada e divertida no campo: um coelho desajeitado, uma raposa faminta e uma floresta inteira em polvorosa.",
   src:SRC.bunnyTrailer, hue:120, genre:"Animação", match:93,
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Original + Legenda PT"}]},
  {id:"f4", title:"Cidade dos Sonhos", category:"Filmes", year:2006, rating:7.7, age:"10", duration:"12min",
   synopsis:"Quatro viajantes surrealistas cruzam paisagens improváveis numa jornada poética entre sonho e realidade.",
   src:SRC.sample30, hue:265, genre:"Surreal", match:91,
   audio:[{mode:"legendado",label:"Original + Legenda PT"}]},
  {id:"f5", title:"Horizonte Vermelho", category:"Filmes", year:2015, rating:7.2, age:"12", duration:"2min",
   synopsis:"A estrada infinita, o motor ronca e o pôr do sol pinta o deserto de vermelho. Um petardo de adrenalina sobre rodas.",
   src:SRC.sample20, hue:18, genre:"Ação", match:88,
   audio:[{mode:"dublado",label:"Português (Dublado)"}]},
  {id:"f6", title:"Grandes Chamas", category:"Filmes", year:2014, rating:6.9, age:"10", duration:"1min",
   synopsis:"Heróis de verdade não usam capa: usam mangueira. Ação rápida e humor em meio às chamas da cidade.",
   src:SRC.sintel10, hue:32, genre:"Ação", match:86,
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Original + Legenda PT"}]},
  {id:"f7", title:"Grandes Emoções", category:"Filmes", year:2014, rating:7.0, age:"L", duration:"1min",
   synopsis:"Pequenos momentos, grandes emoções: um mergulho rápido em cenas que ficam na cabeça o dia inteiro.",
   src:SRC.sample15, hue:160, genre:"Drama", match:84,
   audio:[{mode:"legendado",label:"Original + Legenda PT"}]},
  {id:"f8", title:"Grandes Aventuras", category:"Filmes", year:2014, rating:7.3, age:"L", duration:"1min",
   synopsis:"Um fim de semana, uma mochila e nenhum plano. Aventura é o que acontece quando o mapa acaba.",
   src:SRC.bunny10, hue:45, genre:"Aventura", match:85,
   audio:[{mode:"dublado",label:"Português (Dublado)"}]},

  /* ── SÉRIES ── */
  {id:"s1", title:"Reino Partido", category:"Séries", year:2023, rating:8.6, age:"16", duration:"3 temporadas", featured:true, match:97,
   synopsis:"Intrigas, alianças e traições em um reino à beira da guerra. Cada episódio, um novo giro no tabuleiro do poder.",
   src:SRC.movie300, hue:225, genre:"Drama histórico",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}],
   episodes:[
     {title:"A Coroação", duration:"52min", src:SRC.movie300},
     {title:"O Juramento Quebrado", duration:"54min", src:SRC.sintelTrailer},
     {title:"Fumaça sobre o Vale", duration:"49min", src:SRC.sample30},
     {title:"A Queda do Conselho", duration:"57min", src:SRC.sintelTrailer},
     {title:"Sangue e Cinzas", duration:"55min", src:SRC.movie300}]},
  {id:"s2", title:"Noite Infinita", category:"Séries", year:2024, rating:8.3, age:"14", duration:"2 temporadas", match:94,
   synopsis:"Mistérios se acumulam quando a cidade inteira perde o sono. Suspense psicológico em noites que nunca terminam.",
   src:SRC.sample30, hue:255, genre:"Suspense",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}],
   episodes:[
     {title:"A Primeira Noite", duration:"47min", src:SRC.sample30},
     {title:"Olhos Abertos", duration:"50min", src:SRC.sample15},
     {title:"O Terceiro Dia Sem Dormir", duration:"52min", src:SRC.sample30}]},
  {id:"s3", title:"Cozinha de Bairro", category:"Séries", year:2022, rating:8.8, age:"L", duration:"4 temporadas", match:96,
   synopsis:"Receitas, histórias e vizinhos: cada episódio abre a porta de uma cozinha de bairro e senta à mesa com a família.",
   src:SRC.bunny10, hue:35, genre:"Variedades",
   audio:[{mode:"dublado",label:"Português (Dublado)"}],
   episodes:[
     {title:"O Almoço de Domingo", duration:"28min", src:SRC.bunny10},
     {title:"Receita da Vovó", duration:"26min", src:SRC.flower},
     {title:"Feira Livre", duration:"29min", src:SRC.bunny10}]},
  {id:"s4", title:"Linha de Frente", category:"Séries", year:2021, rating:8.1, age:"14", duration:"2 temporadas", match:90,
   synopsis:"Bastidores de quem salva vidas todos os dias: drama intenso, escolhas difíceis e coragem sem holofote.",
   src:SRC.sintel10, hue:8, genre:"Drama",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Original + Legenda PT"}],
   episodes:[
     {title:"Primeiro Plantão", duration:"44min", src:SRC.sintel10},
     {title:"Sobreviventes", duration:"46min", src:SRC.sample10},
     {title:"De Volta ao Quartel", duration:"43min", src:SRC.sintel10}]},

  /* ── DOCUMENTÁRIOS ── */
  {id:"d1", title:"Planeta Vivo", category:"Documentários", year:2023, rating:9.1, age:"L", duration:"58min", featured:true, match:99,
   synopsis:"Das profundezas do mar às copas mais altas: uma viagem visual pela vida selvagem em imagens de tirar o fôlego.",
   src:SRC.sample30, hue:150, genre:"Natureza",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}]},
  {id:"d2", title:"Mentes que Mudaram o Mundo", category:"Documentários", year:2020, rating:8.7, age:"10", duration:"45min", match:93,
   synopsis:"As ideias que viraram o mundo de cabeça para baixo — e as pessoas por trás delas, em suas próprias palavras.",
   src:SRC.movie300, hue:200, genre:"Biografia",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}]},
  {id:"d3", title:"Oceano Profundo", category:"Documentários", year:2019, rating:8.5, age:"L", duration:"50min", match:92,
   synopsis:"Mergulhe onde a luz do sol não chega: criaturas luminosas, correntes invisíveis e um mundo inteiro por descobrir.",
   src:SRC.bunnyTrailer, hue:195, genre:"Natureza",
   audio:[{mode:"dublado",label:"Português (Dublado)"}]},
  {id:"d4", title:"Ecos da Terra", category:"Documentários", year:2024, rating:8.9, age:"10", duration:"52min", match:95,
   synopsis:"Fotógrafos e cientistas registram paisagens que estão mudando — e as histórias de quem vive nelas.",
   src:SRC.sintelTrailer, hue:95, genre:"Meio ambiente",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}]},

  /* ── GL (GIRLS' LOVE) ── */
  {id:"g1", title:"Corações em Sintonia", category:"GL", year:2024, rating:8.8, age:"12", duration:"1 temporada", featured:true, match:98,
   synopsis:"Duas musicistas, um festival de verão e uma melodia que nenhuma das duas consegue esquecer. Romance GL delicado e luminoso.",
   src:SRC.flower, hue:335, genre:"Romance GL",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Coreano + Legenda PT"}],
   episodes:[
     {title:"O Primeiro Acorde", duration:"32min", src:SRC.flower},
     {title:"Ensaio a Dois", duration:"31min", src:SRC.bunny10},
     {title:"Palco Principal", duration:"35min", src:SRC.sample15}]},
  {id:"g2", title:"Café da Manhã com Ela", category:"GL", year:2023, rating:8.5, age:"12", duration:"Filme · 1h48", match:94,
   synopsis:"Ela serve o melhor café da cidade. A outra acaba de se mudar para a rua de cima. Um romance GL leve, divertido e cheio de química.",
   src:SRC.bunny10, hue:25, genre:"Romance GL",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Tailandês + Legenda PT"}]},
  {id:"g3", title:"Entre Livros e Cartas", category:"GL", year:2022, rating:9.0, age:"12", duration:"2 temporadas", match:97,
   synopsis:"Uma livraria escondida, cartas sem remetente e duas corações que se encontram capítulo a capítulo. GL dramático e emotivo.",
   src:SRC.sample15, hue:280, genre:"Drama GL",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Japonês + Legenda PT"}],
   episodes:[
     {title:"Capítulo Um", duration:"36min", src:SRC.sample15},
     {title:"A Carta Sem Remetente", duration:"34min", src:SRC.bunny10},
     {title:"Página Virada", duration:"38min", src:SRC.flower}]},
  {id:"g4", title:"Rivais no Ringue", category:"GL", year:2024, rating:8.2, age:"14", duration:"1 temporada", match:90,
   synopsis:"Rivais no esporte, parceiras na vida. Entre treinos, vitórias e derrotas, nasce uma história GL cheia de faísca.",
   src:SRC.sintel10, hue:350, genre:"Esporte GL",
   audio:[{mode:"legendado",label:"Coreano + Legenda PT"}],
   episodes:[
     {title:"Primeiro Round", duration:"29min", src:SRC.sintel10},
     {title:"Treino em Dupla", duration:"30min", src:SRC.sample10}]},

  /* ── ANIMES ── */
  {id:"a1", title:"Guardião das Estrelas", category:"Animes", year:2024, rating:9.2, age:"12", duration:"2 temporadas", featured:true, match:99,
   synopsis:"Um jovem guardião protege as últimas estrelas do céu enquanto uma tempestade de trevas se aproxima. O anime sensação da temporada.",
   src:SRC.sintelTrailer, hue:240, genre:"Shounen",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Japonês + Legenda PT"}],
   episodes:[
     {title:"A Última Estrela", duration:"24min", src:SRC.sintelTrailer},
     {title:"O Juramento do Guardião", duration:"24min", src:SRC.movie300},
     {title:"Tempestade de Trevas", duration:"25min", src:SRC.sintelTrailer}]},
  {id:"a2", title:"Clube do Chá das Seis", category:"Animes", year:2023, rating:8.4, age:"L", duration:"1 temporada", match:92,
   synopsis:"Slice of life aconchegante: amizade, chá da tarde e pequenos milagres do cotidiano entre estudantes.",
   src:SRC.bunny10, hue:45, genre:"Slice of Life",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Japonês + Legenda PT"}],
   episodes:[
     {title:"Bem-vinda ao Clube", duration:"23min", src:SRC.bunny10},
     {title:"O Bolo de Chuva", duration:"23min", src:SRC.flower}]},
  {id:"a3", title:"Lâmina do Amanhecer", category:"Animes", year:2022, rating:8.9, age:"14", duration:"3 temporadas", match:96,
   synopsis:"Espadas, honra e batalhas ao nascer do sol. Ação intensa e animação premiada em cada duelo.",
   src:SRC.movie300, hue:210, genre:"Ação",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Japonês + Legenda PT"}],
   episodes:[
     {title:"O Primeiro Duelo", duration:"24min", src:SRC.movie300},
     {title:"Amanhecer Partido", duration:"24min", src:SRC.sintelTrailer}]},
  {id:"a4", title:"Estação Sakura", category:"Animes", year:2021, rating:8.6, age:"10", duration:"Filme · 1h35", match:94,
   synopsis:"Primaveras se repetem, sentimentos também. Um filme de anime delicado sobre recomeços na estação das flores.",
   src:SRC.bunnyTrailer, hue:330, genre:"Romance",
   audio:[{mode:"legendado",label:"Japonês + Legenda PT"}]},

  /* ── DESENHOS ── */
  {id:"c1", title:"As Aventuras do Coelho Bruno", category:"Desenhos", year:2023, rating:8.0, age:"L", duration:"3 temporadas", featured:true, match:95,
   synopsis:"Bruno apronta todas na floresta — e sempre acaba salvando o dia. Diversão garantida para a família inteira.",
   src:SRC.bunnyTrailer, hue:110, genre:"Infantil",
   audio:[{mode:"dublado",label:"Português (Dublado)"}],
   episodes:[
     {title:"O Piquenique Maluco", duration:"11min", src:SRC.bunnyTrailer},
     {title:"Bruno e a Raposa", duration:"11min", src:SRC.bunnyTrailer},
     {title:"Corrida na Floresta", duration:"12min", src:SRC.flower}]},
  {id:"c2", title:"Turma da Mata", category:"Desenhos", year:2022, rating:8.3, age:"L", duration:"2 temporadas", match:93,
   synopsis:"Uma turma de bichinhos curiosos aprende uma lição nova a cada episódio — sempre com muita música e risada.",
   src:SRC.bunny10, hue:85, genre:"Infantil",
   audio:[{mode:"dublado",label:"Português (Dublado)"}],
   episodes:[
     {title:"Dia de Chuva", duration:"11min", src:SRC.bunny10},
     {title:"A Festa da Colheita", duration:"11min", src:SRC.sample15}]},
  {id:"c3", title:"Robô Amigo", category:"Desenhos", year:2024, rating:8.7, age:"L", duration:"1 temporada", match:94,
   synopsis:"Um robozinho com coração gigante descobre o mundo ao lado de uma menina inventora. Fofura e engenhoca em cada episódio.",
   src:SRC.sintel10, hue:190, genre:"Família",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}],
   episodes:[
     {title:"Ligando o Robô", duration:"12min", src:SRC.sintel10},
     {title:"Primeiro Voo", duration:"12min", src:SRC.flower}]},

  /* ── FILMES (nacionais e internacionais) ── */
  {id:"f9", title:"Quase Deuses do Sertão", category:"Filmes", country:"Brasil", year:2024, rating:8.4, age:"12", duration:"1h52min",
   synopsis:"Dois amigos do interior decidem enriquecer vendendo milagres inventados — até o sertão inteiro acreditar. Comédia dramática brasileira premiada.",
   src:SRC.movie300, hue:38, genre:"Comédia BR", match:93,
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Original + Legenda PT"}]},
  {id:"f10", title:"Operação Baía Azul", category:"Filmes", country:"Brasil", year:2023, rating:7.8, age:"14", duration:"2h05min",
   synopsis:"Uma operação policial no litoral desmonta uma rede de contrabando. Ação brasileira com perseguições reais na costa.",
   src:SRC.sintelTrailer, hue:200, genre:"Ação BR", match:90,
   audio:[{mode:"dublado",label:"Português (Dublado)"}]},
  {id:"f11", title:"A Última Órbita", category:"Filmes", country:"Estados Unidos", year:2024, rating:8.1, age:"12", duration:"2h18min", featured:true, match:95,
   synopsis:"A tripulação de uma estação orbital precisa decidir quem fica quando o retorno à Terra é cancelado. Ficção científica internacional.",
   src:SRC.sample30, hue:230, genre:"Ficção", match:95,
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}]},
  {id:"f12", title:"Noites de Tóquio", category:"Filmes", country:"Japão", year:2023, rating:8.6, age:"14", duration:"2h01min",
   synopsis:"Um fotógrafo brasileiro perdido em Tóquio encontra uma violinista que toca sempre na mesma estação. Drama internacional delicado.",
   src:SRC.sample20, hue:320, genre:"Drama", match:92,
   audio:[{mode:"legendado",label:"Japonês + Legenda PT"}]},

  /* ── SÉRIES (nacionais e internacionais) ── */
  {id:"s5", title:"Delegacia do Bairro", category:"Séries", country:"Brasil", year:2024, rating:8.7, age:"12", duration:"2 temporadas", featured:true, match:96,
   synopsis:"Casos hilários e emocionantes na delegacia mais querida do país, onde todo mundo se conhece pelo nome.",
   src:SRC.bunny10, hue:160, genre:"Comédia BR",
   audio:[{mode:"dublado",label:"Português (Dublado)"}],
   episodes:[
     {title:"O Caso da Galinha", duration:"32min", src:SRC.bunny10},
     {title:"Furto na Feira", duration:"31min", src:SRC.sample15},
     {title:"Aniversário da Delegada", duration:"34min", src:SRC.movie300}]},
  {id:"s6", title:"Maré Alta", category:"Séries", country:"Portugal", year:2023, rating:8.2, age:"14", duration:"1 temporada", match:90,
   synopsis:"Uma família de pescadores no Alentejo luta para manter o barco — e a família — à tona. Série europeia emocionante.",
   src:SRC.sample20, hue:190, genre:"Drama",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Português (PT-PT) + Legenda"}],
   episodes:[
     {title:"A Primeira Rede", duration:"48min", src:SRC.sample20},
     {title:"Tempestade", duration:"50min", src:SRC.sample30}]},

  /* ── DOCUMENTÁRIOS (nacionais e internacionais) ── */
  {id:"d5", title:"Amazônia Viva", category:"Documentários", country:"Brasil", year:2024, rating:9.3, age:"L", duration:"58min", featured:true, match:98,
   synopsis:"Uma expedição inédita pelo coração da floresta, filmada com comunidades ribeirinhas e cientistas brasileiros.",
   src:SRC.sample30, hue:140, genre:"Natureza BR",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Original + Legenda PT"}]},
  {id:"d6", title:"Desertos do Mundo", category:"Documentários", country:"Estados Unidos", year:2022, rating:8.6, age:"10", duration:"52min", match:91,
   synopsis:"Do Saara ao Atacama: como a vida floresce onde quase nada deveria sobreviver. Documentário internacional premiado.",
   src:SRC.sample20, hue:30, genre:"Natureza",
   audio:[{mode:"legendado",label:"Inglês + Legenda PT"}]},

  /* ── GL (nacionais e internacionais) ── */
  {id:"g5", title:"Corações na Praia Grande", category:"GL", country:"Brasil", year:2024, rating:8.6, age:"12", duration:"1 temporada", match:94,
   synopsis:"Uma surfista e uma chef de praia disputam a mesma vaga no campeonato… e acabam dividindo muito mais. GL brasileiro ensolarado.",
   src:SRC.flower, hue:320, genre:"Romance GL BR",
   audio:[{mode:"dublado",label:"Português (Dublado)"}],
   episodes:[
     {title:"Primeira Onda", duration:"30min", src:SRC.flower},
     {title:"O Campeonato", duration:"32min", src:SRC.sample15}]},
  {id:"g6", title:"Amor em Bangkok", category:"GL", country:"Tailândia", year:2023, rating:8.9, age:"12", duration:"1 temporada", match:95,
   synopsis:"Duas colegas de universidade, um tuk-tuk velho e toda a cidade como cenário. GL tailandês que conquistou o mundo.",
   src:SRC.bunny10, hue:345, genre:"Romance GL",
   audio:[{mode:"legendado",label:"Tailandês + Legenda PT"}],
   episodes:[
     {title:"O Tuk-tuk Amarelo", duration:"33min", src:SRC.bunny10},
     {title:"Chuva em Bangkok", duration:"31min", src:SRC.sample10}]},

  /* ── ANIMES ── */
  {id:"a5", title:"Ronin das Flores", category:"Animes", country:"Japão", year:2024, rating:9.0, age:"14", duration:"2 temporadas", match:96,
   synopsis:"Um ronin sem senhor protege uma vila de flores de guerreiros mecânicos. Ação e poesia em cada corte de espada.",
   src:SRC.sintel10, hue:350, genre:"Ação",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Japonês + Legenda PT"}],
   episodes:[
     {title:"A Vila das Flores", duration:"24min", src:SRC.sintel10},
     {title:"O Ronin Chega", duration:"24min", src:SRC.sintelTrailer}]},
  {id:"a6", title:"Clube de Astronomia", category:"Animes", country:"Japão", year:2023, rating:8.5, age:"10", duration:"1 temporada", match:92,
   synopsis:"Estudantes montam um telescópio no telhado da escola e descobrem que as estrelas também contam histórias.",
   src:SRC.flower, hue:215, genre:"Slice of Life",
   audio:[{mode:"legendado",label:"Japonês + Legenda PT"}],
   episodes:[
     {title:"Primeira Observação", duration:"23min", src:SRC.flower},
     {title:"A Chuva de Meteoros", duration:"23min", src:SRC.sample15}]},

  /* ── DESENHOS / ANIMAÇÕES (nacionais e internacionais) ── */
  {id:"c4", title:"Turma do Sítio Verde", category:"Desenhos", country:"Brasil", year:2024, rating:8.8, age:"L", duration:"2 temporadas", featured:true, match:95,
   synopsis:"Crianças e bichinhos do sítio vivem aventuras e aprendem lições no meio da roça. Animação brasileira para toda a família.",
   src:SRC.bunnyTrailer, hue:100, genre:"Infantil BR",
   audio:[{mode:"dublado",label:"Português (Dublado)"}],
   episodes:[
     {title:"O Milho Gigante", duration:"11min", src:SRC.bunnyTrailer},
     {title:"Festa Junina", duration:"12min", src:SRC.bunny10}]},
  {id:"c5", title:"Capitão Pipa", category:"Desenhos", country:"Brasil", year:2023, rating:8.3, age:"L", duration:"1 temporada", match:91,
   synopsis:"Um menino com uma pipa mágica sobrevoa a cidade e resolve problemas de quem ninguém vê. Desenho brasileiro cheio de coração.",
   src:SRC.sample10, hue:45, genre:"Aventura BR",
   audio:[{mode:"dublado",label:"Português (Dublado)"}],
   episodes:[
     {title:"O Primeiro Voo da Pipa", duration:"12min", src:SRC.sample10},
     {title:"O Resgate no Telhado", duration:"12min", src:SRC.flower}]},
  {id:"c6", title:"Robôs Dançarinos", category:"Desenhos", country:"Estados Unidos", year:2024, rating:8.0, age:"L", duration:"1 temporada", match:89,
   synopsis:"Robozinhos que só se comunicam dançando precisam salvar a fábrica de ritmos. Animação musical internacional.",
   src:SRC.sample20, hue:280, genre:"Musical",
   audio:[{mode:"dublado",label:"Português (Dublado)"},{mode:"legendado",label:"Inglês + Legenda PT"}],
   episodes:[
     {title:"A Fábrica Parou", duration:"11min", src:SRC.sample20},
     {title:"O Baile Final", duration:"12min", src:SRC.sample15}]},
];

/* Só streams HLS com CORS liberado (Access-Control-Allow-Origin) — sem isso o
   hls.js é bloqueado pelo navegador. BipBop da Apple (sem CORS) e o teste da
   Akamai (403) foram removidos: travavam o player no "Preparando o stream". */
const DEFAULT_CHANNELS = [
  {name:"Mux Test TV", group:"Teste", src:HLS_TEST, hue:230, logoText:"MUX"},
  {name:"Mux Cinema Teste", group:"Teste", src:"https://test-streams.mux.dev/test_001/stream.m3u8", hue:270, logoText:"🎬"},
  {name:"Canal Demo 24h", group:"Teste", src:"https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8", hue:200, logoText:"DEMO"},
  {name:"Demo Filmes — Tears of Steel", group:"Teste", src:"https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.mp4/.m3u8", hue:20, logoText:"▶"},
];

const CATEGORIES = ["Filmes","Séries","Documentários","GL","Animes","Desenhos"];
const QUALITIES = [
  {value:"auto", label:"Automática", note:"Recomendada"},
  {value:"1080", label:"1080p Full HD"},
  {value:"720", label:"720p HD"},
  {value:"480", label:"480p"},
  {value:"360", label:"360p · economiza dados"},
];
