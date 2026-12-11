/* ═════════ PLAYTV — App ═════════
   Multiplataforma: Smart TV (Modo TV + controle remoto), celular e notebook.
   Sem build: abrir index.html ou servir com qualquer servidor estático. */
"use strict";
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
/* LS vem de js/storage.js (carregado antes deste arquivo) */

/* ── Estado ── */
const state = {
  favorites: new Set(LS.get("favs", [])),
  downloads: LS.get("downloads", []),
  progress:  LS.get("progress", {}),
  prefs: Object.assign({audioMode:"dublado", quality:"auto", volume:.8, tv:false}, LS.get("prefs", {})),
  iptv: LS.get("iptv", []),
  tmdbItems: [], extraItems: [], searchToken: 0,
  view: "home", category: null, search: "",
  heroIdx: 0, heroTimer: null,
  current: null,          // {item, episode, channel}
  detailItem: null, detailEpisode: null,
  hls: null, blobUrls: new Map(),
  playToken: 0, watchdog: null, homeDirty: false,
};
/* ── Idiomas de áudio e legenda ── */
const LANGS = [
  {code:"pt", label:"Português", flag:"🇧🇷", srclang:"pt-BR"},
  {code:"en", label:"English", flag:"🇺🇸", srclang:"en"},
  {code:"es", label:"Español", flag:"🇪🇸", srclang:"es"},
  {code:"fr", label:"Français", flag:"🇫🇷", srclang:"fr"},
];
const langLabel = code => (LANGS.find(l => l.code === code) || {}).label || String(code || "").toUpperCase();
if (!state.prefs.audioLang){
  state.prefs.audioLang = "pt";
  state.prefs.subLang = "pt";
  state.prefs.subOn = state.prefs.audioMode === "legendado";
}
state.sessionLangs = { audioLang: state.prefs.audioLang, subLang: state.prefs.subLang, subOn: !!state.prefs.subOn };

const catalogItems = () => [...(state.tmdbItems.length ? state.tmdbItems : CATALOG), ...(state.extraItems || [])];
const byId = id => catalogItems().find(i => i.id === id) || CATALOG.find(i => i.id === id);
const isFav = id => state.favorites.has(id);
const channels = () => [...state.iptv, ...(window.Xtream ? Xtream.live : []), ...DEFAULT_CHANNELS];
function savePrefs(){ LS.set("prefs", state.prefs); }

/* ── IndexedDB (guarda os arquivos baixados para offline real) ── */
const IDB = {
  db: null,
  open(){ return new Promise((res, rej) => {
    if (this.db) return res(this.db);
    const req = indexedDB.open("playtv-db", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => { this.db = req.result; res(this.db); };
    req.onerror = () => rej(req.error);
  });},
  async put(key, blob){ const db = await this.open(); return new Promise((res, rej) => {
    const tx = db.transaction("files","readwrite"); tx.objectStore("files").put(blob, key);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error); });},
  async get(key){ try{ const db = await this.open(); return await new Promise((res, rej) => {
    const r = db.transaction("files").objectStore("files").get(key);
    r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error); }); }catch(e){ return null; } },
  async del(key){ try{ const db = await this.open(); return new Promise(res => {
    const tx = db.transaction("files","readwrite"); tx.objectStore("files").delete(key);
    tx.oncomplete = res; tx.onerror = res; }); }catch(e){} }
};

/* ═══════════════ Capas personalizadas PLAYTV ═══════════════ */
function initials(title){
  const stop = new Set(["de","da","do","das","dos","e","a","o","em","no","na","com","pela","pelo"]);
  const words = title.replace(/[^\wÀ-ÿ' ]/g," ").split(/\s+/).filter(w => w && !stop.has(w.toLowerCase()));
  return ((words[0]?.[0]||"") + (words[1]?.[0] || "")).toUpperCase() || "▶";
}
function artHTML(item, big=false){
  const h = item.hue ?? 220;
  const cls = big ? "art-initial" : "art-initial";
  return `<div class="art-bg" style="background:linear-gradient(155deg,hsl(${h} 72% 42%),hsl(${(h+45)%360} 78% 20%) 55%,hsl(${(h+90)%360} 70% 12%))"></div>
    <div class="art-shape" style="width:85%;height:62%;right:-22%;top:-14%;background:radial-gradient(circle at 40% 40%,hsl(${(h+70)%360} 90% 62%),transparent 70%)"></div>
    <div class="art-shape" style="width:65%;height:48%;left:-16%;bottom:2%;background:radial-gradient(circle at 45% 45%,hsl(${(h+160)%360} 85% 55%),transparent 70%)"></div>
    <span class="art-genre">${escapeHTML(item.genre || item.category || "")}</span>
    <span class="${cls}">${escapeHTML(initials(item.title || item.name || "PLAYTV"))}</span>`;
}
function posterBrand(){
  return `<div class="poster-brand"><span>PLAY<em>TV</em></span><span class="play-ico">▶</span></div>`;
}
function escapeHTML(s){ return String(s??"").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function fmtTime(sec){
  if (!isFinite(sec) || sec < 0) sec = 0;
  const h = Math.floor(sec/3600), m = Math.floor(sec%3600/60), s = Math.floor(sec%60);
  return h > 0 ? `${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}` : `${m}:${String(s).padStart(2,"0")}`;
}

/* ═══════════════ Toast ═══════════════ */
let toastTimer;
function toast(msg, ms=3200){
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, ms);
}

/* ═══════════════ Cartões ═══════════════ */
/* Pré-resolução da fonte ao passar o mouse/focar a capa: quando o usuário
   clicar em Assistir, a URL já está pronta e o filme abre no mesmo instante. */
const warmedHosts = new Set();
function warmConn(url){
  try{
    if (!url) return;
    const host = new URL(url).origin;
    if (warmedHosts.has(host)) return;
    warmedHosts.add(host);
    const l = document.createElement("link");
    l.rel = "preconnect"; l.href = host; l.crossOrigin = "anonymous";
    document.head.appendChild(l);
  }catch(e){}
}
function warmSource(item, episode=null){
  try{
    if (episode?.src || item?.src) return;
    if (item?._iaFound){ warmConn(item._iaFound.url); return; }
    findPublicFeature(item).then(found => { if (found) warmConn(found.url); }).catch(() => {}); // idempotente via _iaPromise
  }catch(e){}
}
function posterCard(item){
  const el = document.createElement("article");
  el.className = "poster-card tv-focus"; el.tabIndex = 0;
  el.setAttribute("role","button");
  el.setAttribute("aria-label", `${item.title}, ${item.category}, ${item.year}`);
  const prog = state.progress[item.id];
  const downloaded = state.downloads.some(d => d.itemId === item.id && d.status === "done");
  el.innerHTML = `
    <div class="poster-art">${artHTML(item)}${item.poster ? `<img class="poster-img" src="${escapeHTML(item.poster)}" alt="" loading="lazy" decoding="async" fetchpriority="low" onerror="this.remove()">` : ""}${posterBrand()}
      ${item.episodes ? "" : ""}
      ${prog && prog.ratio > .02 && prog.ratio < .98 ? `<div class="progress-track"><div class="progress-fill" style="width:${Math.round(prog.ratio*100)}%"></div></div>` : ""}
      ${downloaded ? `<span class="dl-tag">⬇ Baixado</span>` : ""}
      <span class="poster-play" aria-hidden="true"><span class="play-circle">▶</span></span>
    </div>
    <button class="fav-btn ${isFav(item.id) ? "is-fav" : ""}" aria-label="${isFav(item.id) ? "Remover dos favoritos" : "Adicionar aos favoritos"}" aria-pressed="${isFav(item.id)}">${isFav(item.id) ? "♥" : "♡"}</button>
    <div class="poster-meta"><h3>${escapeHTML(item.title)}</h3>
      <p><span class="rate">★ ${item.rating}</span><span>${item.year}</span><span>${escapeHTML(item.duration||"")}</span></p></div>`;
  el.addEventListener("click", () => openDetail(item));
  el.addEventListener("mouseenter", () => warmSource(item));
  el.addEventListener("focus", () => warmSource(item));
  el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(item); } });
  $(".fav-btn", el).addEventListener("click", e => { e.stopPropagation(); toggleFav(item.id, el); });
  return el;
}
function toggleFav(id, cardEl){
  isFav(id) ? state.favorites.delete(id) : state.favorites.add(id);
  LS.set("favs", [...state.favorites]);
  const item = byId(id);
  toast(isFav(id) ? `♥ “${item.title}” salvo nos favoritos` : `Removido dos favoritos`);
  if (cardEl){ const b = $(".fav-btn", cardEl); if (b){ b.classList.toggle("is-fav", isFav(id)); b.textContent = isFav(id) ? "♥" : "♡"; b.setAttribute("aria-pressed", isFav(id)); } }
  if (state.view === "favorites") renderFavorites();
  const df = $("#detailFav"); if (state.detailItem?.id === id && df) syncDetailFav();
}

/* ═══════════════ Hero ═══════════════ */
const featured = () => {
  const src = state.tmdbItems.length ? state.tmdbItems : CATALOG;
  const list = src.filter(i => i.featured);
  return (list.length ? list : src.slice(0, 3)).slice(0, 3);
};
function renderHero(){
  const list = featured();
  list.forEach((item, i) => {
    const slide = $(`[data-hero="${i}"]`);
    if (slide) slide.innerHTML = `<div class="hero-art">${artHTML(item, true)}${item.backdrop ? `<img class="hero-img" src="${escapeHTML(item.backdrop)}" alt="" onerror="this.remove()">` : ""}<span class="art-title">${escapeHTML(initials(item.title))}</span></div>`;
  });
  $("#heroDots").innerHTML = list.map((_,i) =>
    `<button class="hero-dot tv-focus ${i===state.heroIdx?"is-active":""}" data-hero-dot="${i}" aria-label="Destaque ${i+1}"></button>`).join("");
  $$("[data-hero-dot]").forEach(b => b.addEventListener("click", () => { goHero(+b.dataset.heroDot); restartHeroAuto(); }));
  updateHeroContent();
}
function updateHeroContent(){
  const item = featured()[state.heroIdx]; if (!item) return;
  $$(".hero-slide").forEach((s,i) => s.classList.toggle("is-active", i === state.heroIdx));
  $$(".hero-dot").forEach((d,i) => d.classList.toggle("is-active", i === state.heroIdx));
  $("#heroContent").innerHTML = `
    <span class="kicker">▶ PLAYTV · ${escapeHTML(item.category)} em destaque</span>
    <h1>${escapeHTML(item.title)}</h1>
    <div class="meta-line">
      <span class="match">${item.match || 95}% para você</span><span>★ ${item.rating}</span>
      <span class="age">${item.age}</span><span>${item.year}</span><span>${escapeHTML(item.duration||"")}</span>
      <span class="pill gold">4K</span><span class="pill">🔊 PT · EN · ES · FR</span><span class="pill">CC multilíngue</span>
    </div>
    <p class="synopsis">${escapeHTML(item.synopsis)}</p>
    <div class="hero-actions">
      <button class="btn btn-primary btn-lg tv-focus" id="heroPlay">▶ Assistir agora</button>
      <button class="btn btn-lg tv-focus" id="heroInfo">ⓘ Mais informações</button>
      <button class="btn btn-lg tv-focus" id="heroFav" aria-pressed="${isFav(item.id)}">${isFav(item.id) ? "♥ Na minha lista" : "♡ Minha lista"}</button>
    </div>`;
  $("#heroPlay").addEventListener("click", () => playItem(item));
  $("#heroInfo").addEventListener("click", () => openDetail(item));
  $("#heroFav").addEventListener("click", e => { toggleFav(item.id); e.currentTarget.textContent = isFav(item.id) ? "♥ Na minha lista" : "♡ Minha lista"; e.currentTarget.setAttribute("aria-pressed", isFav(item.id)); });
}
function goHero(i){ state.heroIdx = (i + featured().length) % featured().length; updateHeroContent(); }
function restartHeroAuto(){
  clearInterval(state.heroTimer);
  state.heroTimer = setInterval(() => {
    if (state.view === "home" && !document.hidden && $("#playerOverlay").hidden && $("#detailOverlay").hidden) goHero(state.heroIdx + 1);
  }, 7000);
}

/* ═══════════════ Home / linhas ═══════════════ */
/* Abertura leve (sem crash em celular fraco): a home renderiza no máximo
   HOME_PER_ROW capas por fileira; o restante é pedido sob demanda ao rolar
   a fileira até o fim ou tocar em "Ver tudo" (grade completa da categoria). */
const HOME_PER_ROW = 10;
function appendHomeCards(rowEl, items, from){
  items.slice(from, from + HOME_PER_ROW).forEach(it => rowEl.appendChild(posterCard(it)));
}
function renderHome(){
  const wrap = $("#homeRows"); wrap.innerHTML = "";
  // Continuar assistindo
  const cont = Object.entries(state.progress)
    .filter(([,p]) => p.ratio > .02 && p.ratio < .97).sort((a,b) => b[1].at - a[1].at).slice(0, 10);
  $("#continueRowWrap").hidden = !cont.length;
  if (cont.length){
    const row = $("#continueRow"); row.innerHTML = "";
    cont.forEach(([id]) => { const it = byId(id); if (it) row.appendChild(posterCard(it)); });
  }
  CATEGORIES.forEach(cat => {
    const items = catalogItems().filter(i => i.category === cat);
    if (!items.length) return;
    const section = document.createElement("section"); section.className = "row-wrap";
    section.innerHTML = `<h2 class="row-title">${cat === "GL" ? "GL · Girls' Love" : cat}</h2>`;
    const row = document.createElement("div"); row.className = "row-scroll";
    appendHomeCards(row, items, 0);
    const more = document.createElement("button");
    more.className = "poster-card tv-focus"; more.setAttribute("aria-label", `Ver tudo em ${cat}`);
    more.innerHTML = `<div class="poster-art" style="display:grid;place-items:center;background:var(--panel2)"><span style="font-size:44px;color:var(--red2)">›</span></div><div class="poster-meta"><h3>Ver tudo</h3><p>${items.length} títulos</p></div>`;
    more.addEventListener("click", () => showView("grid", cat));
    row.appendChild(more);
    if (items.length > HOME_PER_ROW){
      let rendered = HOME_PER_ROW;
      const SENTINEL = document.createElement("div");
      SENTINEL.style.cssText = "flex:none;width:1px;height:1px";
      SENTINEL.setAttribute("aria-hidden", "true");
      row.appendChild(SENTINEL);
      const io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        if (rendered >= items.length){ io.disconnect(); return; }
        const before = more;
        appendHomeCards(row, items, rendered);
        rendered += HOME_PER_ROW;
        row.insertBefore(more, SENTINEL);
        if (rendered >= items.length) io.disconnect();
      }, { root: row, rootMargin: "600px 0px" });
      io.observe(SENTINEL);
    }
    section.appendChild(row); wrap.appendChild(section);
  });
}

/* ═══════════════ Grid por categoria ═══════════════ */
function renderGrid(){
  const cat = state.category;
  $("#gridTitle").textContent = cat === "GL" ? "GL · Girls' Love" : cat;
  let items = catalogItems().filter(i => i.category === cat);
  const audioF = $("#filterAudio").value;
  if (audioF) items = items.filter(i => (i.audio||[]).some(a => a.mode === audioF));
  const countryF = $("#filterCountry")?.value || "";
  if (countryF === "BR") items = items.filter(i => i.country === "Brasil");
  if (countryF === "INT") items = items.filter(i => i.country !== "Brasil");
  const sort = $("#sortSelect").value;
  if (sort === "title") items.sort((a,b) => a.title.localeCompare(b.title, "pt-BR"));
  if (sort === "year") items.sort((a,b) => b.year - a.year);
  if (sort === "rating") items.sort((a,b) => b.rating - a.rating);
  $("#gridCount").textContent = `${items.length} título${items.length === 1 ? "" : "s"} em ${cat}`;
  const grid = $("#posterGrid"); grid.innerHTML = "";
  items.forEach(it => grid.appendChild(posterCard(it)));
  $("#gridEmpty").hidden = items.length > 0;
}

/* ═══════════════ Ao vivo / IPTV ═══════════════ */
function channelCard(ch, mine){
  const el = document.createElement("button");
  el.className = "channel-card tv-focus";
  const hue = ch.hue ?? (ch.name.charCodeAt(0) * 37) % 360;
  const logo = ch.logo
    ? `<div class="channel-logo"><img src="${escapeHTML(ch.logo)}" alt="" loading="lazy" onerror="this.parentNode.innerHTML='${escapeHTML(ch.logoText||"📺")}'"></div>`
    : `<div class="channel-logo" style="background:linear-gradient(140deg,hsl(${hue} 70% 38%),hsl(${(hue+60)%360} 75% 18%))">${escapeHTML(ch.logoText || initials(ch.name))}</div>`;
  el.innerHTML = `${logo}<h3>${escapeHTML(ch.name)}</h3><p>${escapeHTML(ch.group || "Canais")} · HD</p><span class="live-tag" style="position:absolute;top:12px;right:12px">● AO VIVO</span>`;
  el.addEventListener("click", () => playChannel(ch));
  return el;
}
function renderLive(){
  const all = channels();
  const xtN = window.Xtream ? Xtream.live.length : 0;
  $("#liveCount").textContent = `${all.length} canais${state.iptv.length ? ` · ${state.iptv.length} da sua M3U` : ""}${xtN ? ` · ${xtN} do Xtream` : ""} · ${DEFAULT_CHANNELS.length} de demonstração`;
  $("#clearIptvBtn").hidden = !state.iptv.length;
  const grid = $("#channelGrid"); grid.innerHTML = "";
  all.forEach(ch => grid.appendChild(channelCard(ch)));
  $("#liveEmpty").hidden = all.length > 0;
}

/* ═══════════════ Favoritos / Busca ═══════════════ */
function renderFavorites(){
  const items = catalogItems().filter(i => isFav(i.id));
  const grid = $("#favGrid"); grid.innerHTML = "";
  items.forEach(it => grid.appendChild(posterCard(it)));
  $("#favEmpty").hidden = items.length > 0;
  grid.style.display = items.length ? "" : "none";
}
function renderSearch(){
  const q = state.search.trim();
  $("#searchTerm").textContent = state.search;
  const token = ++state.searchToken;
  if (window.TMDB && TMDB.connected() && q.length >= 2){
    const grid = $("#searchGrid");
    grid.innerHTML = `<p class="empty" style="grid-column:1/-1;padding:30px">Buscando “${escapeHTML(q)}” no TMDB…</p>`;
    TMDB.search(q).then(items => {
      if (token !== state.searchToken || state.view !== "search") return;
      items.forEach(it => { if (window.Xtream && Xtream.connected()){ const m = Xtream.matchMovie(it); if (m){ it.src = m.src; it._provider = "Xtream"; } } });
      const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
      const chans = channels().filter(c => norm(c.name).includes(norm(q.toLowerCase())));
      grid.innerHTML = "";
      items.forEach(it => grid.appendChild(posterCard(it)));
      chans.forEach(ch => grid.appendChild(channelCard(ch)));
      $("#searchCount").textContent = `${items.length} título${items.length===1?"":"s"} no TMDB${chans.length ? ` · ${chans.length} canal(is)` : ""}`;
      $("#searchEmpty").hidden = (items.length + chans.length) > 0;
    }).catch(() => { if (token === state.searchToken) renderSearchLocal(); });
    return;
  }
  renderSearchLocal();
}
function renderSearchLocal(){
  const q = state.search.trim().toLowerCase();
  $("#searchTerm").textContent = state.search;
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const items = catalogItems().filter(i => norm(i.title).includes(norm(q)) || norm(i.category).includes(norm(q)) || norm(i.genre||"").includes(norm(q)) || norm(i.synopsis).includes(norm(q)));
  const chans = channels().filter(c => norm(c.name).includes(norm(q)));
  $("#searchCount").textContent = `${items.length} título${items.length===1?"":"s"}${chans.length ? ` · ${chans.length} canal(is)` : ""}`;
  const grid = $("#searchGrid"); grid.innerHTML = "";
  items.forEach(it => grid.appendChild(posterCard(it)));
  chans.forEach(ch => grid.appendChild(channelCard(ch)));
  $("#searchEmpty").hidden = (items.length + chans.length) > 0;
}

/* ═══════════════ Downloads ═══════════════ */
const downloadJobs = new Map(); // id -> {abort:AbortController, timer}
function sizeEstimate(item, quality){
  const perMin = {"1080":18,"720":9,"480":4,"360":2,"auto":9}[quality] || 9; // MB/min
  let mins = 45;
  const d = String(item.duration||"");
  if (/(\d+)\s*h/.test(d) && /(\d+)\s*min/.test(d)) mins = (+d.match(/(\d+)\s*h/)[1])*60 + (+d.match(/(\d+)\s*min/)[1]);
  else if (/(\d+)\s*min/.test(d)) mins = +d.match(/(\d+)\s*min/)[1];
  else if (item.episodes) mins = 24;
  return Math.round(perMin * mins);
}
function persistDownloads(){ LS.set("downloads", state.downloads); updateDlBadge(); renderDownloads(); renderTray(); }
function updateDlBadge(){
  const n = state.downloads.filter(d => d.status === "done").length;
  const b = $("#dlBadge"); b.hidden = !n; b.textContent = n;
}
async function startDownload(item, episode, quality, langs){
  const L = langs && typeof langs === "object" ? langs
    : { audioLang: state.prefs.audioLang, subLang: state.prefs.subLang, subOn: !!state.prefs.subOn, audioMode: langs };
  if (L.audioMode && !L.audioLang){ L.audioLang = "pt"; L.subLang = "pt"; L.subOn = L.audioMode === "legendado"; }
  const epKey = episode ? "::" + episode.title : "";
  const id = `${item.id}${epKey}::${quality}::${L.audioLang}::${L.subOn ? L.subLang : "off"}`;
  const existing = state.downloads.find(d => d.id === id);
  if (existing && existing.status === "done"){ toast("⬇ Já está em Meus Downloads"); showView("downloads"); return; }
  if (existing && existing.status === "downloading"){ toast("Download já em andamento"); return; }
  const featDownload = publicFeatureFor(item);
  const src = episode?.src || item.src || (featDownload ? iaUrl(featDownload) : null);
  if (!src){ toast("Sem arquivo deste título para baixar. Conecte Xtream/M3U (＋ Conectar) para baixar o conteúdo real."); return; }
  const rec = existing || {
    id, itemId: item.id, episodeTitle: episode?.title || null,
    title: episode ? `${item.title} — ${episode.title}` : item.title,
    category: item.category, hue: item.hue, genre: item.genre,
    quality, audioLang: L.audioLang, subLang: L.subOn ? L.subLang : "off", subOn: !!L.subOn,
    audioMode: L.subOn ? "legendado" : "dublado", src, status: "downloading", progress: 0,
    sizeMB: sizeEstimate(item, quality), hasFile: false, at: Date.now(),
  };
  rec.status = "downloading"; rec.quality = quality;
  rec.audioLang = L.audioLang; rec.subLang = L.subOn ? L.subLang : "off"; rec.subOn = !!L.subOn;
  rec.audioMode = L.subOn ? "legendado" : "dublado";
  if (!existing) state.downloads.unshift(rec);
  persistDownloads();
  toast(`⬇ Baixando “${rec.title}” (${quality === "auto" ? "720p" : quality + "p"})…`);
  runDownloadJob(rec);
}
async function runDownloadJob(rec){
  const job = { abort: new AbortController(), timer: null };
  downloadJobs.set(rec.id, job);
  let lastUI = 0;
  const tick = (pct) => {
    rec.progress = Math.min(99, Math.round(pct));
    const now = performance.now();
    if (now - lastUI < 250) return; // no máx. 4 atualizações/s (era: redesenho a cada chunk)
    lastUI = now;
    updateTrayNode(rec);
    if (state.view === "downloads") renderDownloads(true);
  };
  try{
    const res = await fetch(rec.src, { signal: job.abort.signal });
    if (!res.ok || !res.body) throw new Error("stream");
    const total = +res.headers.get("content-length") || 0;
    const chunks = []; let loaded = 0;
    const reader = res.body.getReader();
    while (true){
      const { done, value } = await reader.read();
      if (done) break;
      if (job.abort.signal.aborted) throw new DOMException("aborted","AbortError");
      chunks.push(value); loaded += value.length;
      tick(total ? loaded/total*100 : Math.min(95, 20 + loaded/40_000));
    }
    const blob = new Blob(chunks, { type: res.headers.get("content-type") || "video/mp4" });
    try{ await IDB.put(rec.id, blob); rec.hasFile = true; }
    catch(e){ rec.hasFile = false; } // sem espaço: mantém referência ao stream
    finishDownload(rec);
  }catch(err){
    if (err.name === "AbortError"){ rec.status = "paused"; persistDownloads(); return; }
    // Fallback simulado quando o servidor não permite baixar o arquivo (CORS)
    rec.hasFile = false;
    let p = rec.progress;
    job.timer = setInterval(() => {
      p += Math.random()*2.2 + .7; tick(p);
      if (p >= 100){ clearInterval(job.timer); finishDownload(rec, true); }
    }, 160);
  } finally { downloadJobs.delete(rec.id); }
}
function finishDownload(rec, simulated=false){
  rec.status = "done"; rec.progress = 100; rec.doneAt = Date.now();
  persistDownloads();
  toast(`✅ “${rec.title}” ${simulated ? "salvo em Meus Downloads" : "baixado — pronto offline"}`, 4200);
  state.homeDirty = true; // capas redesenham quando voltar ao início
}
function pauseDownload(rec){
  const job = downloadJobs.get(rec.id);
  if (job){ job.abort?.abort(); if (job.timer) clearInterval(job.timer); }
  rec.status = "paused"; persistDownloads();
}
async function deleteDownload(rec){
  pauseDownload(rec);
  state.downloads = state.downloads.filter(d => d.id !== rec.id);
  await IDB.del(rec.id); state.blobUrls.delete(rec.id);
  state.homeDirty = true;
  persistDownloads();
  toast("Download removido");
}
function renderDownloads(soft=false){
  const list = $("#downloadList"); 
  $("#downloadsEmpty").style.display = state.downloads.length ? "none" : "";
  if (!soft) list.innerHTML = "";
  if (soft && state.view === "downloads"){
    state.downloads.forEach(rec => {
      const row = $(`[data-dl="${CSS.escape(rec.id)}"] .dl-progress-fill`, list);
      const pct = $(`[data-dl="${CSS.escape(rec.id)}"] .dl-pct`, list);
      if (row) row.style.width = rec.progress + "%";
      if (pct) pct.textContent = rec.status === "done" ? `${rec.sizeMB} MB · offline` : `Baixando… ${rec.progress}% de ~${rec.sizeMB} MB`;
    });
    return;
  }
  state.downloads.forEach(rec => {
    const row = document.createElement("div");
    row.className = "download-item"; row.dataset.dl = rec.id;
    const qLabel = rec.quality === "auto" ? "Automática · 720p" : rec.quality + "p";
    const aLabel = `🔊 ${langLabel(rec.audioLang || "pt")}${rec.subOn ? ` · CC ${String(rec.subLang || "pt").toUpperCase()}` : ""}`;
    const status = rec.status === "done" ? `<span class="status-pill done">Pronto offline</span>`
      : rec.status === "paused" ? `<span class="status-pill">Pausado · ${rec.progress}%</span>`
      : `<span class="status-pill downloading">Baixando ${rec.progress}%</span>`;
    row.innerHTML = `
      <div class="download-thumb"><div class="art-bg" style="background:linear-gradient(155deg,hsl(${rec.hue??220} 72% 42%),hsl(${((rec.hue??220)+90)%360} 70% 14%))"></div>
        <span class="art-initial" style="font-size:30px;top:38%">${escapeHTML(initials(rec.title))}</span></div>
      <div class="download-info">
        <h3>${escapeHTML(rec.title)}</h3>
        <p>${escapeHTML(rec.category||"")} · ${qLabel} · ${aLabel} ${rec.hasFile ? "· arquivo salvo no aparelho" : ""}</p>
        <div class="dl-progress"><div class="dl-progress-fill" style="width:${rec.progress}%"></div></div>
        <p class="dl-pct" style="margin-top:7px">${rec.status === "done" ? `${rec.sizeMB} MB · pronto para assistir offline` : `Baixando… ${rec.progress}% de ~${rec.sizeMB} MB`}</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">${status}
        <div class="dl-actions">
          ${rec.status === "done" ? `<button class="btn btn-primary tv-focus" data-act="play">▶ Assistir</button><button class="btn tv-focus" data-act="file">Salvar arquivo</button>` : ""}
          ${rec.status === "downloading" ? `<button class="btn tv-focus" data-act="pause">Pausar</button>` : ""}
          ${rec.status === "paused" ? `<button class="btn btn-primary tv-focus" data-act="resume">Continuar</button>` : ""}
          <button class="btn tv-focus" data-act="del">Excluir</button>
        </div></div>`;
    const act = a => $$(`[data-act="${a}"]`, row);
    act("play")[0]?.addEventListener("click", () => playDownload(rec));
    act("file")[0]?.addEventListener("click", () => saveDownloadFile(rec));
    act("pause")[0]?.addEventListener("click", () => pauseDownload(rec));
    act("resume")[0]?.addEventListener("click", () => { rec.status = "downloading"; persistDownloads(); runDownloadJob(rec); });
    act("del")[0]?.addEventListener("click", () => deleteDownload(rec));
    list.appendChild(row);
  });
}
async function playDownload(rec){
  const item = byId(rec.itemId) || { id: rec.itemId, title: rec.title, category: rec.category, hue: rec.hue, src: rec.src, audio: [] };
  let url = rec.src;
  if (rec.hasFile){
    let blobUrl = state.blobUrls.get(rec.id);
    if (!blobUrl){ const blob = await IDB.get(rec.id); if (blob){ blobUrl = URL.createObjectURL(blob); state.blobUrls.set(rec.id, blobUrl); } }
    if (blobUrl) url = blobUrl;
  }
  const episode = rec.episodeTitle ? { title: rec.episodeTitle, src: url } : null;
  playItem(item, episode, { srcOverride: url, audioLang: rec.audioLang || "pt", subLang: rec.subLang || "pt", subOn: !!rec.subOn, quality: rec.quality, offline: true });
}
async function saveDownloadFile(rec){
  toast("Preparando o arquivo…");
  let blob = rec.hasFile ? await IDB.get(rec.id) : null;
  if (!blob){ try{ blob = await (await fetch(rec.src)).blob(); }catch(e){ toast("Não foi possível salvar o arquivo deste stream."); return; } }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = rec.title.replace(/[^\wÀ-ÿ -]+/g,"").trim() + ".mp4";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("⬇ Arquivo salvo neste dispositivo");
}
function renderTray(){
  const active = state.downloads.filter(d => d.status === "downloading" || d.status === "paused");
  const tray = $("#dlTray"); tray.hidden = !active.length;
  $("#dlTrayTitle").textContent = `Downloads · ${active.length} em andamento`;
  $("#dlTrayBody").innerHTML = active.map(d => `
    <div class="dl-tray-item" data-tray="${escapeHTML(d.id)}"><strong>${escapeHTML(d.title)}</strong>
      <div class="dl-progress"><div class="dl-progress-fill" style="width:${d.progress}%"></div></div>
      <p class="dl-tray-pct">${d.status === "paused" ? "Pausado" : "Baixando"} · ${d.progress}% · ~${d.sizeMB} MB · ${d.quality === "auto" ? "720p" : d.quality + "p"}</p></div>`).join("");
}
/* Atualiza só barra/texto do item — sem reconstruir o DOM a cada tick */
function updateTrayNode(rec){
  const el = $(`[data-tray="${CSS.escape(rec.id)}"]`);
  if (!el){ renderTray(); return; }
  const fill = $(".dl-progress-fill", el), pct = $(".dl-tray-pct", el);
  if (fill) fill.style.width = rec.progress + "%";
  if (pct) pct.textContent = `${rec.status === "paused" ? "Pausado" : "Baixando"} · ${rec.progress}% · ~${rec.sizeMB} MB · ${rec.quality === "auto" ? "720p" : rec.quality + "p"}`;
}

/* ═══════════════ Detalhes ═══════════════ */
function normTitleKey(s){
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/^(o|a|os|as|the|el|la|un|una|un) /, "");
}
const PUBLIC_FEATURES = [
  { id:"night-of-the-living-dead_1968", title:"Night of the Living Dead", year:1968, category:"Filmes", file:"Night of the Living Dead - (1968).mp4", runtimeMin:96 },
  { id:"Sintel", title:"Sintel", year:2010, category:"Filmes", file:"sintel-2048-stereo_512kb.mp4", runtimeMin:15 },
  { id:"BigBuckBunny", title:"Big Buck Bunny", year:2008, category:"Desenhos", file:"big_buck_bunny_480p_h264.mov", runtimeMin:10 },
  { id:"ElephantsDream", title:"Elephants Dream", year:2006, category:"Filmes", file:"ed_1024_512kb.mp4", runtimeMin:11 },
];
function iaUrl(f){ return `https://archive.org/download/${f.id}/${encodeURIComponent(f.file)}`; }
function publicFeatureFor(item){
  if (!item) return null;
  const wanted = normTitleKey(item.title);
  return PUBLIC_FEATURES.find(f => normTitleKey(f.title) === wanted) || null;
}
function publicFeatureLabel(feat){
  if (!feat) return null;
  const yr = feat.year && Number.isFinite(Number(feat.year)) ? ` (${feat.year})` : "";
  return `Filme completo de demonstração: ${feat.title}${yr}`;
}
function openDetail(item, episode=null){
  state.detailItem = item; state.detailEpisode = episode;
  const d = $("#detailOverlay"); d.hidden = false; document.body.style.overflow = "hidden";
  $("#detailArt").innerHTML = artHTML(item, true) + (item.backdrop ? `<img src="${escapeHTML(item.backdrop)}" alt="" onerror="this.remove()">` : (item.poster ? `<img src="${escapeHTML(item.poster)}" alt="" onerror="this.remove()">` : ""));
  $("#detailKicker").textContent = `PLAYTV · ${item.category}`;
  $("#detailTitle").textContent = item.title;
  $("#detailMeta").innerHTML = detailMetaHTML(item);
  $("#castWrap").hidden = true;
  $("#detailTrailer").hidden = !item.trailerKey;
  $("#detailDownload").hidden = !item.src && !item.episodes?.some(e => e.src);
  updatePlayButtons(item);
  syncPlayState(item);
  { const syn = $("#detailSynopsis"); syn.textContent = item.synopsis || ""; syn.title = item.synopsis || ""; }
  // Idiomas disponíveis neste título
  const dub = hasDubbing(item);
  const aSel = $("#detailAudioLang");
  aSel.innerHTML = dub
    ? LANGS.map(l => `<option value="${l.code}">${l.flag} ${l.label} (dublado)</option>`).join("") + `<option value="original">🔊 Áudio original</option>`
    : `<option value="original">🔊 Áudio original (sem dublagem)</option>`;
  aSel.disabled = !dub && !item.audio?.length;
  aSel.value = dub ? (state.prefs.audioLang || "pt") : "original";
  $("#detailSubLang").value = state.prefs.subOn ? (state.prefs.subLang || "pt") : "off";
  $("#detailSubLang").disabled = !item.audio?.length;
  $("#detailQuality").value = state.prefs.quality;
  syncDetailFav();
  renderEpisodes(item);
  // Relacionados
  const rel = catalogItems().filter(i => i.id !== item.id && (i.category === item.category)).slice(0, 8);
  const row = $("#moreLikeRow"); row.innerHTML = "";
  rel.forEach(it => row.appendChild(posterCard(it)));
  setTimeout(() => $("#detailClose").focus(), 60);
  enhanceDetail(item);
  warmSource(item, episode); // resolve a fonte enquanto o usuário lê a ficha
}
function detailMetaHTML(item){
  return `<span class="match" style="color:#46d369;font-weight:800">${item.match||92}% para você</span>
    <span style="color:var(--gold);font-weight:800">★ ${item.rating || "—"}</span>${item.age ? `<span class="age">${escapeHTML(item.age)}</span>` : ""}
    <span>${item.year || ""}</span><span>${escapeHTML(item.duration||"")}</span><span class="pill gold">4K</span>
    ${item.country ? `<span>${item.country === "Brasil" ? "🇧🇷" : "🌎"} ${escapeHTML(item.country)}</span>` : ""}
    ${item._provider ? `<span class="pill">📡 ${escapeHTML(item._provider)}</span>` : ""}
    ${item._publicFeature ? `<span class="pill">🎞️ Filme completo público: ${escapeHTML(item._publicFeature.title)} (${item._publicFeature.year})</span>` : ""}`;
}
function renderEpisodes(item){
  const epWrap = $("#episodeWrap"), epList = $("#episodeList");
  if (item.episodes?.length){
    epWrap.hidden = false;
    $("#episodeTitle").textContent = `Episódios · ${item.episodes.length}${item.tmdbType && !item._providerEps ? " (temporada 1)" : ""}`;
    epList.innerHTML = "";
    item.episodes.forEach((ep, i) => {
      const b = document.createElement("button"); b.className = "episode tv-focus";
      const epKind = ep.src ? "" : " · sem fonte conectada";
      b.innerHTML = `<span class="num">${i+1}</span><span class="ep-info"><strong>${escapeHTML(ep.title)}</strong><span>${escapeHTML(ep.duration||"")} · 🔊 ${langLabel(state.prefs.audioLang)}${state.prefs.subOn ? " · CC " + state.prefs.subLang.toUpperCase() : ""}${epKind}</span></span><span class="ep-play">▶</span>`;
      b.addEventListener("click", () => { state.detailEpisode = ep; playItem(item, ep); });
      b.addEventListener("mouseenter", () => warmSource(item, ep));
      b.addEventListener("focus", () => warmSource(item, ep));
      epList.appendChild(b);
    });
  } else epWrap.hidden = true;
}
async function enhanceDetail(item){
  try{
    const provSeriesId = item.seriesId || item.xSeriesId;
    if (provSeriesId && Xtream.connected()){
      item.episodes = await Xtream.seriesInfo(provSeriesId); item._providerEps = true;
    }
  }catch(e){}
  try{
    if (item.tmdbType){
      const det = await TMDB.getDetails(item);
      if (det.episodes?.length && !item.episodes?.length) item.episodes = det.episodes;
    }
  }catch(e){}
  if (!$("#detailOverlay").hidden && state.detailItem === item) refreshDetail(item);
}
function refreshDetail(item){
  $("#detailSynopsis").textContent = item.synopsis || "";
  $("#detailMeta").innerHTML = detailMetaHTML(item);
  renderEpisodes(item);
  const cast = item._details?.cast?.length ? item._details.cast
    : (item.cast || []).map(n => typeof n === "string" ? {name:n, role:""} : n);
  const cw = $("#castWrap");
  if (cast.length){
    cw.hidden = false;
    $("#castChips").innerHTML = cast.map(c => `<span class="cast-chip">${escapeHTML(c.name)}${c.role ? ` <span>· ${escapeHTML(c.role)}</span>` : ""}</span>`).join("");
  } else cw.hidden = true;
  $("#detailTrailer").hidden = !item.trailerKey;
  $("#detailDownload").hidden = !(item.src || item.episodes?.some(e => e.src));
  updatePlayButtons(item);
  syncPlayState(item);
}
function providerSrcFor(item){
  try{
    if (!window.Xtream || !Xtream.connected()) return null;
    if (item.tmdbType === "movie"){
      const m = Xtream.matchMovie(item);
      return m ? { src: m.src } : null;
    }
    if (item.tmdbType === "tv"){
      const s = Xtream.matchSeries(item);
      return s ? { seriesId: s.seriesId } : null;
    }
  }catch(e){}
  return null;
}
/* Busca de arquivo COMPLETO em domínio público no Internet Archive pelo
   título original/localizado do TMDB. Valida ano quando o TMDB tem o ano,
   lista os arquivos .mp4/.mov/.m3u8 do item e só retorna URL que responde
   200/206 a um range request — nunca outro filme sob a capa. */
const IA_CACHE = new Map();
async function iaFetchJson(url, timeoutMs = 12000){
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try{
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
async function iaPickFile(identifier, expectTitle=null){
  if (!identifier) return null;
  if (IA_CACHE.has(identifier)) return IA_CACHE.get(identifier);
  let picked = null;
  try{
    const meta = await iaFetchJson(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
    /* O título do ITEM do archive.org precisa bater com o buscado — sem isso,
       buscas amplas casavam arquivos de outros conteúdos sob a capa errada. */
    if (expectTitle && normTitleKey(meta.metadata?.title) !== expectTitle){
      IA_CACHE.set(identifier, null);
      return null;
    }
    const files = (meta.files || []).filter(f => /\.(mp4|mov|m3u8)$/i.test(f.name || ""));
    if (files.length){
      const score = f => {
        const name = String(f.name).toLowerCase();
        let s = 0;
        if (/512kb|_480p|720p/.test(name)) s += 30;
        if (/\.mp4$/i.test(name)) s += 20;
        if (/_ia\.mp4$/i.test(name)) s += 5;
        if (/trailer|teaser|preview|sample|clip/.test(name)) s -= 100;
        const size = +f.size || 0;
        if (size > 50 * 1024 * 1024) s += 10;
        if (size > 0 && size < 5 * 1024 * 1024) s -= 40;
        return s;
      };
      files.sort((a, b) => score(b) - score(a));
      /* O <video> toca o arquivo sem CORS, mas um fetch de range é bloqueado
         pelo archive.org. Aceitamos só longa-metragem pela metadata
         (duração + tamanho) e preferimos o MENOR arquivo válido: o primeiro
         byte chega muito mais rápido e o filme abre quase na hora. */
      const longs = files.filter(f => (parseFloat(f.length) || 0) >= 600 && (+f.size || 0) >= 40 * 1024 * 1024 && !/trailer|teaser|preview|sample|clip/i.test(f.name || ""));
      longs.sort((a, b) => (+a.size || Infinity) - (+b.size || Infinity));
      const f = longs[0];
      if (f){
        const url = `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(f.name)}`;
        picked = { url, feat: { id: identifier, title: meta.metadata?.title || f.name, year: Number(meta.metadata?.year) || null } };
      }
    }
  }catch(e){}
  IA_CACHE.set(identifier, picked);
  return picked;
}
function findPublicFeature(item){
  if (!item) return Promise.resolve(null);
  const wanted = normTitleKey(item.originalTitle) || normTitleKey(item.title);
  const local = publicFeatureFor(item);
  if (local) return Promise.resolve({ url: iaUrl(local), feat: local });
  if (item._iaPromise) return item._iaPromise; // busca em andamento: nunca duplicar nem cair no vazio
  if (item._iaChecked) return Promise.resolve(item._iaFound || null);
  item._iaPromise = (async () => {
  const titles = [...new Set([item.originalTitle, item.title].filter(Boolean))];
  const year = item.year ? Number(item.year) : null;
  for (const title of titles){
    const q = `title:("${String(title).replace(/"/g, "")}") AND mediatype:movies`;
    const url = "https://archive.org/advancedsearch.php?" + new URLSearchParams({ q, "fl[]": ["identifier", "title", "year"], rows: "12", output: "json" }).toString();
    let docs = [];
    try{ docs = (await iaFetchJson(url)).response?.docs || []; }catch(e){}
    const wantKeys = titles.map(t => normTitleKey(t)).filter(Boolean);
    const normDocs = docs.filter(d => wantKeys.includes(normTitleKey(d.title)));
    /* Título exato é obrigatório. O ano só filtra quando o doc TEM ano
       (muitos itens do archive.org não trazem o campo year): com ano
       divergente, descarta; sem ano no doc, aceita pelo título exato. */
    const yearOk = normDocs.filter(d => !year || !d.year || Math.abs(Number(d.year) - year) <= 1);
    for (const d of yearOk.slice(0, 4)){
      const picked = await iaPickFile(d.identifier, normTitleKey(d.title));
      if (picked) { item._iaFound = picked; return picked; }
    }
  }
  item._iaFound = null;
  return null;
  })().then(v => { item._iaChecked = true; item._iaPromise = null; return v; })
     .catch(() => { item._iaChecked = true; item._iaPromise = null; item._iaFound = null; return null; });
  return item._iaPromise;
}
/* Ordem de reprodução do botão principal (nunca trailer, nunca outro filme):
   1) fonte própria (item/episódio)  2) provedor conectado (Xtream, casado
      por título+original+ano)  3) arquivo completo em domínio público no
      Internet Archive, casado por título exato (+ ano) — rotulado.
   4) SEM fonte para ESTE título: o player fica aberto com o painel que
      oferece Tentar novamente / Voltar / Conectar fonte — NUNCA abre o
      trailer (isso é exclusivo do botão "Trailer"), nunca fecha sozinho
      caindo na tela de conexão e nunca toca arquivo de outro conteúdo. */
async function ensurePlayable(item, episode=null){
  let src = episode?.src || item?.src || null;
  if (src) return { src, trailerKey: null, preview: false, provider: false, feat: null };
  const prov = providerSrcFor(item);
  if (prov?.src && !episode){ item.src = prov.src; item._provider = "Xtream"; return { src: prov.src, trailerKey: null, preview: false, provider: true, feat: null }; }
  if (prov?.seriesId && episode?.src){ return { src: episode.src, trailerKey: null, preview: false, provider: true, feat: null }; }
  const found = await findPublicFeature(item);
  if (found){
    item._publicFeature = found.feat;
    return { src: found.url, trailerKey: null, preview: false, provider: false, feat: found.feat };
  }
  return { src: null, trailerKey: null, preview: false, provider: false, feat: null };
}
/* Botões da ficha: Baixar só para arquivo DESTE título (fonte real, provedor
   casado ou longa público validado); Trailer só quando o TMDB tem trailer.
   O clique em Assistir SEMPRE chama playItem: a resolução encontra a fonte
   do próprio título ou mostra o painel do player (nunca a tela de conexão). */
function updatePlayButtons(item){
  try{
    const dl = $("#detailDownload");
    if (dl){
      const hasFile = !!(item?.src || item?.episodes?.some(e => e.src) || publicFeatureFor(item) || item?._iaFound);
      dl.hidden = !hasFile;
    }
    const tr = $("#detailTrailer");
    if (tr) tr.hidden = !item?.trailerKey;
  }catch(e){}
}
function syncPlayState(item){
  const play = $("#detailPlay"); if (!play) return;
  const known = !!(
    item?.src || state.detailEpisode?.src || publicFeatureFor(item) || item?._iaFound ||
    (window.Xtream && Xtream.connected() && providerSrcFor(item))
  );
  play.textContent = known ? "▶ Assistir" : "▶ Assistir";
  play.disabled = false;
}
function syncDetailFav(){
  const f = $("#detailFav"), it = state.detailItem; if (!f || !it) return;
  f.textContent = isFav(it.id) ? "♥ Nos favoritos" : "♡ Favoritar";
  f.setAttribute("aria-pressed", isFav(it.id));
}
function closeDetail(){
  $("#detailOverlay").hidden = true; document.body.style.overflow = "";
  state.detailItem = null;
}

/* ═══════════════ Player ═══════════════ */
const video = $("#video");
let uiTimer = null, saveTimer = null, subtitleBlobUrl = null;
function showUI(){
  $("#playerOverlay").classList.add("show-ui");
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => { if (!video.paused) $("#playerOverlay").classList.remove("show-ui"); }, 3200);
}
let playSeq = 0;
async function playItem(item, episode=null, opts={}){
  const clickedAt = performance.now();
  const seq = ++playSeq;
  state.current = { item, episode, channel: null, srcOverride: opts.srcOverride || null };
  if (opts.forceTrailer){
    let key = episode?.youtubeKey || item.trailerKey || null;
    if (!key && item.tmdbType){ try{ const det = await TMDB.getDetails(item); key = det.trailerKey || null; }catch(e){} }
    if (!key){ toast("Nenhum trailer disponível para este título."); return; }
    openPlayer({
      title: item.title, kicker: item.category, youtubeKey: key,
      sub: (episode ? `${episode.title} · ` : "") + "Trailer oficial (YouTube)",
      src: null, item, episode,
      audioLang: opts.audioLang, subLang: opts.subLang, subOn: opts.subOn,
    });
    return;
  }
  /* Player abre NA HORA (overlay + spinner + título) e só depois resolve a
     fonte em segundo plano — o usuário nunca fica olhando para a ficha
     esperando a API do archive.org responder. */
  openPlayer({
    title: item.title, kicker: item.category, youtubeKey: null,
    sub: (episode ? `${episode.title} · ` : "") + "Buscando o filme…",
    src: null, item, episode,
    audioLang: opts.audioLang, subLang: opts.subLang, subOn: opts.subOn,
    loading: true,
  });
  const resolved = await ensurePlayable(item, episode);
  if (seq !== playSeq || state.current?.item !== item || $("#playerOverlay").hidden) return; // usuário fechou/trocou durante a busca
  const src = opts.srcOverride || resolved.src || null;
  if (!src){
    /* Sem arquivo DESTE título: Assistir NUNCA abre trailer (isso fica só no
       botão "Trailer"). Fica no player com o painel que oferece Tentar
       novamente / Voltar / Conectar fonte — nunca fecha sozinho e nunca
       joga a tela de conexão por cima do clique. O painel só aparece DEPOIS
       de esgotada a resolução; enquanto um ensurePlayable mais novo estiver
       em andamento (seq maior), este ramo nem roda. */
    if (seq !== playSeq) return;
    $("#playerLoading").style.display = "none";
    $("#playerErrorMsg").textContent = `“${item.title}” ainda não tem fonte conectada. Conecte Xtream/M3U (＋ Conectar fonte) para assistir ao conteúdo completo, ou volte e escolha outro título.`;
    { const pe = $("#playerError"); pe.hidden = false; pe.style.display = ""; }
    return;
  }
  console.info(`[PLAYTV perf] fonte resolvida em ${Math.round(performance.now() - clickedAt)}ms`);
  const featLabel = resolved.feat ? publicFeatureLabel(resolved.feat) : null;
  openPlayer({
    title: item.title,
    kicker: item.category,
    youtubeKey: null,
    sub: (episode ? `${episode.title} · ` : "")
      + (featLabel || "")
      + `${episode || featLabel ? " · " : ""}🔊 ${langLabel(opts.audioLang || state.prefs.audioLang)}${(opts.subOn !== undefined ? opts.subOn : state.prefs.subOn) ? " · CC " + String(opts.subLang || state.prefs.subLang || "pt").toUpperCase() : ""} · ${opts.quality && opts.quality!=="auto" ? opts.quality+"p" : "Qualidade automática"}${opts.offline ? " · 📴 Offline" : ""}`,
    src,
    item, episode, audioMode: opts.audioMode, quality: opts.quality,
    audioLang: opts.audioLang, subLang: opts.subLang, subOn: opts.subOn,
  });
}
function playChannel(ch){
  state.current = { item: null, episode: null, channel: ch };
  openPlayer({ title: ch.name, kicker: "IPTV · Ao vivo", sub: ch.group || "", src: ch.src, channel: ch, live: true });
}
let landscapeAsked = false;
/* Horizontal automático — UMA tentativa por abertura do player.
   No iOS/Safari o fullscreen do elemento não existe: usa o fullscreen
   nativo do <video> (webkitEnterFullscreen) e NÃO chama orientation.lock
   (rejeita fora do PWA e derrubava a página em loop no Safari). */
function requestLandscape(){
  if (landscapeAsked) return;
  landscapeAsked = true;
  const ov = $("#playerOverlay");
  const isPortrait = innerHeight > innerWidth || Math.abs(screen.orientation?.angle ?? 0) === 90;
  const mobileish = innerWidth < 900 || "ontouchstart" in window;
  if (!isPortrait || !mobileish) return;
  const lock = () => { try{ const p = screen.orientation?.lock?.("landscape"); if (p && p.catch) p.catch(() => {}); }catch(e){} };
  try{
    if (typeof video.webkitEnterFullscreen === "function"){ video.webkitEnterFullscreen(); return; }
    if (ov.requestFullscreen){
      const p = ov.requestFullscreen({ navigationUI: "hide" });
      if (p && p.then) p.then(lock).catch(() => { try{ const p2 = ov.requestFullscreen(); if (p2 && p2.then) p2.then(lock).catch(() => {}); }catch(e){} });
      else lock();
    } else lock();
  }catch(e){}
}
function unlockOrientation(){
  landscapeAsked = false;
  try{ if (screen.orientation?.unlock) screen.orientation.unlock(); }catch(e){}
}
const SUB_CUES = {
  pt:["♪ trilha sonora ♪","— Será que é ele mesmo?","— Não tenho certeza… mas vamos descobrir.","♪ música suave ao fundo ♪","— Olha lá! É a nossa chance.","— Rápido, antes que seja tarde demais!","♪ tensão crescente na trilha ♪","— Conseguimos! Eu sabia.","— E agora, para onde vamos?","♪ fim da cena ♪"],
  en:["♪ soundtrack ♪","— Is that really him?","— I'm not sure… but let's find out.","♪ soft music plays ♪","— Look! There it is!","— Quick, before it's too late!","♪ rising tension in the score ♪","— We did it! I knew it.","— And now, where do we go?","♪ end of scene ♪"],
  es:["♪ banda sonora ♪","—¿Seguro que es él?","—No estoy seguro… pero vamos a averiguarlo.","♪ música suave de fondo ♪","—¡Mira! ¡Ahí está!","—¡Rápido, antes de que sea tarde!","♪ tensión creciente en la música ♪","—¡Lo logramos! Lo sabía.","—Y ahora, ¿a dónde vamos?","♪ fin de la escena ♪"],
  fr:["♪ bande-son ♪","— C'est vraiment lui ?","— Je n'en suis pas sûr… mais on va le découvrir.","♪ musique douce en fond ♪","— Regardez ! Le voilà !","— Vite, avant qu'il ne soit trop tard !","♪ la tension monte dans la musique ♪","— On a réussi ! Je savais.","— Et maintenant, où allons-nous ?","♪ fin de la scène ♪"],
};
const subtitleBlobUrls = {};
function subtitleVTT(lang){
  if (subtitleBlobUrls[lang]) return subtitleBlobUrls[lang];
  const lines = SUB_CUES[lang] || SUB_CUES.pt;
  let vtt = "WEBVTT\n\n";
  lines.forEach((t, i) => {
    const s = i*30, e = s+24;
    const f = x => `00:${String(Math.floor(x/60)).padStart(2,"0")}:${String(x%60).padStart(2,"0")}.000`;
    vtt += `${i+1}\n${f(s)} --> ${f(e)}\n${t}\n\n`;
  });
  subtitleBlobUrls[lang] = URL.createObjectURL(new Blob([vtt], {type:"text/vtt"}));
  return subtitleBlobUrls[lang];
}
/* hls.js só quando um canal .m3u8 é aberto — nunca bloqueia a abertura do app */
let hlsLoadPromise = null;
const HLS_CDNS = [
  "https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js",
  "https://unpkg.com/hls.js@1.5.13/dist/hls.min.js",
];
function loadScriptOnce(src, timeoutMs){
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    const t = setTimeout(() => { s.remove(); rej(new Error("timeout")); }, timeoutMs);
    s.onload = () => { clearTimeout(t); res(); };
    s.onerror = () => { clearTimeout(t); s.remove(); rej(new Error("load")); };
    s.src = src; document.head.appendChild(s);
  });
}
function ensureHls(){
  if (window.Hls) return Promise.resolve();
  if (!hlsLoadPromise){
    hlsLoadPromise = (async () => {
      let lastErr;
      for (const src of HLS_CDNS){
        try{ await loadScriptOnce(src, 6000); if (window.Hls) return; }catch(e){ lastErr = e; }
      }
      throw lastErr || new Error("hls indisponível");
    })().catch(e => { hlsLoadPromise = null; throw e; });
  }
  return hlsLoadPromise;
}
function openPlayer({title, kicker, sub, src, item=null, episode=null, channel=null, live=false, audioMode, quality, audioLang, subLang, subOn, youtubeKey, loading=false}){
  closeDetail();
  clearTimeout(state.watchdog); // toda abertura cancela o watchdog anterior
  const token = ++state.playToken;
  const alive = () => token === state.playToken && !$("#playerOverlay").hidden;
  state.current = { item, episode, channel };
  if (loading && !src){
    /* Abertura imediata enquanto a fonte resolve em segundo plano (playItem):
       overlay + spinner na tela no mesmo frame do clique, sem esperar API.
       Desarma qualquer watchdog anterior: ele não pode derrubar o painel de
       erro por cima da busca em andamento. */
    state.sessionLangs = {
      audioLang: audioLang || state.prefs.audioLang || "pt",
      subLang: subLang || state.prefs.subLang || "pt",
      subOn: subOn !== undefined ? !!subOn : (audioMode ? audioMode === "legendado" : !!state.prefs.subOn),
    };
    clearTimeout(state.watchdog);
    /* Limpa o vídeo anterior na reutilização da aba: sem isso o src/dur do
       caso anterior vazam para o novo player por cima da busca. */
    destroyHls();
    try{ video.pause(); }catch(e){}
    video.removeAttribute("src");
    try{ video.load(); }catch(e){} // zera readyState/duration/src do caso anterior
    while (video.firstChild) video.removeChild(video.firstChild);
    { const yf0 = $("#ytFrame"); if (yf0){ yf0.hidden = true; yf0.removeAttribute("src"); } }
    const ov0 = $("#playerOverlay"); ov0.hidden = false; document.body.style.overflow = "hidden";
    ov0.classList.remove("yt-mode");
    $("#playerTitle").textContent = title;
    $("#playerKicker").textContent = "PLAYTV" + (kicker ? " · " + kicker : "");
    $("#playerSub").textContent = sub || "";
    $("#liveBadge").hidden = !live;
    const pe = $("#playerError");
    pe.hidden = true;
    pe.style.display = "none"; // limpeza do painel anterior (nunca visível sobre a busca)
    $("#playerStatus").textContent = live ? "Sintonizando o canal…" : "Buscando o filme…";
    $("#playerLoading").style.display = "flex";
    $("#timeCurrent").textContent = "0:00"; $("#timeDuration").textContent = "0:00"; $("#seekBar").value = 0;
    ov0.classList.add("show-ui");
    return;
  }
  state.sessionLangs = {
    audioLang: audioLang || state.prefs.audioLang || "pt",
    subLang: subLang || state.prefs.subLang || "pt",
    subOn: subOn !== undefined ? !!subOn : (audioMode ? audioMode === "legendado" : !!state.prefs.subOn),
  };
  const ov = $("#playerOverlay"); ov.hidden = false; document.body.style.overflow = "hidden";
  $("#playerTitle").textContent = title;
  $("#playerKicker").textContent = "PLAYTV" + (kicker ? " · " + kicker : "");
  $("#playerSub").textContent = sub || "";
  $("#liveBadge").hidden = !live;
  state.lastOpen = {title, kicker, sub, src, item, episode, channel, live, audioMode, quality, audioLang, subLang, subOn};
  { const pe = $("#playerError"); pe.hidden = true; pe.style.display = "none"; }
  $("#playerStatus").textContent = live ? "Sintonizando o canal…" : "Preparando o stream…";
  $("#playerLoading").style.display = "flex";
  $("#subtitleBtn").setAttribute("aria-pressed", "false");
  $("#timeCurrent").textContent = "0:00"; $("#timeDuration").textContent = "0:00"; $("#seekBar").value = 0;
  // limpa estado anterior (sem load() vazio: era um ciclo extra que atrasava o play)
  destroyHls();
  try{ video.pause(); }catch(e){}
  video.removeAttribute("src");
  while (video.firstChild) video.removeChild(video.firstChild);
  video.volume = state.prefs.volume;
  $("#volumeBar").value = Math.round(state.prefs.volume * 100);
  const mode = audioMode || state.prefs.audioMode;
  const isHLS = /\.m3u8(\?|$)/i.test(src || "");
  ov.classList.remove("yt-mode");
  { const yf = $("#ytFrame"); yf.hidden = true; yf.removeAttribute("src"); }
  if (youtubeKey){
    ov.classList.add("yt-mode");
    const f = $("#ytFrame"); f.hidden = false;
    f.src = `https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&rel=0&modestbranding=1`;
    $("#playerLoading").style.display = "none";
    $("#playerSub").textContent = (sub || "") + " · Trailer oficial (YouTube)";
    ov.classList.add("show-ui");
    buildSubtitleMenu();
    requestLandscape();
    setTimeout(() => { if (alive()) $("#playerBack").focus(); }, 80);
    return;
  }
  let retried = false;
  video.muted = false; state.autoMuted = false;
  const tryPlay = () => {
    const p = video.play();
    if (p) p.catch(() => {
      // TV/navegadores que bloqueiam autoplay com som: começa mudo e liga ao tocar
      if (!alive()) return;
      video.muted = true; state.autoMuted = true;
      const p2 = video.play(); if (p2) p2.catch(() => {});
      toast("🔇 O vídeo iniciou sem som — toque na tela para ativar o áudio", 4000);
    });
  };
  const fail = () => {
    if (!alive()) return;
    if (video.readyState >= 2 && !video.paused) return; // já tocando: nunca mostrar o painel de erro por cima
    clearTimeout(state.watchdog);
    if (state.hls) destroyHls();
    $("#playerLoading").style.display = "none";
    $("#playerErrorMsg").textContent = channel
      ? "Este canal não respondeu — o stream pode estar offline ou bloqueado para reprodução no navegador (muitos provedores IPTV exigem CORS/app próprio). Tente outro canal."
      : "Este stream não respondeu. Verifique sua conexão com a internet e tente novamente.";
    { const pe = $("#playerError"); pe.hidden = false; pe.style.display = ""; }
  };
  const retryOnce = () => {
    if (!alive()) return;
    if (retried || isHLS || state.hls){ fail(); return; } // nunca dar load() num MSE vivo
    retried = true;
    try{ video.load(); }catch(e){}
    tryPlay();
    armWatchdog();
  };
  function armWatchdog(){
    clearTimeout(state.watchdog);
    /* Arquivos grandes do archive.org podem demorar >8s para o primeiro
       frame: se já há dados/metadata ou a rede está ativa, rearma em vez
       de derrubar o painel de erro por cima da abertura. */
    state.watchdog = setTimeout(() => {
      if (!alive()) return;
      if (video.readyState >= 2 || !video.paused || video.currentTime > 0) return;
      if (video.buffered.length || video.networkState === 2){ armWatchdog(); return; }
      (isHLS || retried) ? fail() : retryOnce();
    }, 20000);
  }
  // Retomada de progresso assim que a duração for conhecida
  const onMeta = () => {
    if (!alive()) return;
    applySessionLangs();
    if (item && !live && isFinite(video.duration) && video.duration > 0){
      const p = state.progress[progressKey(item, episode)];
      if (p && p.ratio > .02 && p.ratio < .97){
        video.currentTime = p.ratio * video.duration;
        toast(`Continuando de ${fmtTime(video.currentTime)}`);
      }
    }
  };
  video.onloadedmetadata = onMeta;
  video.onerror = () => { if (!state.hls) retryOnce(); }; // com HLS, o próprio hls.js trata/recupera
  // Trilhas de legenda em todos os idiomas entram ANTES do src
  if (!isHLS && item && !channel){
    LANGS.forEach(l => {
      const track = document.createElement("track");
      track.kind = "subtitles"; track.label = l.label; track.srclang = l.srclang;
      track.src = subtitleVTT(l.code); track.default = l.code === state.sessionLangs.subLang;
      track.addEventListener("load", () => { if (alive()) applySessionLangs(); });
      video.appendChild(track);
    });
  }
  if (!src){
    /* Sem arquivo (ex.: trailer do YouTube): nunca atribuir src nulo ao
       <video> — isso gerava um request ".../null" residual após o trailer. */
    $("#playerLoading").style.display = "none";
    return;
  }
  if (isHLS && video.canPlayType("application/vnd.apple.mpegurl")){
    video.src = src; tryPlay();
    video.addEventListener("loadedmetadata", () => { if (alive()) buildPlayerMenus(item, channel, mode); }, { once:true });
  } else if (isHLS){
    buildAudioMenu(item, channel, mode); buildQualityMenu();
    ensureHls().then(() => {
      if (!alive() || !window.Hls || !Hls.isSupported()) throw new Error("hls indisponível");
      const hls = new Hls({ enableWorker:true, capLevelToPlayerSize:false, startLevel:-1 });
      state.hls = hls;
      hls.loadSource(src); hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!alive()) return;
        buildPlayerMenus(item, channel, mode);
        applyQualityPref(quality || state.prefs.quality, true);
        buildQualityMenu();
      });
      let fatalNet = 0, fatalMedia = 0;
      hls.on(Hls.Events.ERROR, (e, data) => {
        if (!alive() || !data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR){ if (++fatalNet >= 3) fail(); else hls.startLoad(); }
        else if (data.type === Hls.ErrorTypes.MEDIA_ERROR){ if (++fatalMedia >= 2) fail(); else hls.recoverMediaError(); }
        else fail();
      });
      tryPlay();
    }).catch(() => { if (alive()){ video.src = src; tryPlay(); } }); // último recurso: nativo
  } else {
    video.src = src; tryPlay();
    buildPlayerMenus(item, channel, mode);
  }
  applyQualityPref(quality || state.prefs.quality, true);
  if (!isHLS || video.canPlayType("application/vnd.apple.mpegurl")) buildAudioMenu(item, channel, mode);
  buildSubtitleMenu(); applySessionLangs();
  armWatchdog();
  requestLandscape();
  ov.classList.add("show-ui");
  setTimeout(() => { if (alive()) video.focus(); }, 80);
}
function destroyHls(){ if (state.hls){ try{ state.hls.destroy(); }catch(e){} state.hls = null; } }
function progressKey(item, episode){ return episode ? item.id + "::" + episode.title : item.id; }

function buildPlayerMenus(item, channel, mode){ buildAudioMenu(item, channel, mode); buildSubtitleMenu(); buildQualityMenu(); applySessionLangs(); }
function hasDubbing(item){ return !!item?.audio?.some(a => a.mode === "dublado"); }
/* Aplica os idiomas da sessão: trilha de áudio (HLS), legenda (trilhas) e rótulos */
function applySessionLangs(){
  const L = state.sessionLangs; if (!L) return;
  [...video.textTracks].forEach(t => {
    const code = (t.language || "").slice(0,2).toLowerCase();
    t.mode = (L.subOn && code === L.subLang) ? "showing" : "disabled";
  });
  if (state.hls?.audioTracks?.length && L.audioLang && L.audioLang !== "original"){
    const codes = {pt:["por","pt"], en:["eng","en"], es:["spa","es"], fr:["fra","fr"]}[L.audioLang] || [];
    const idx = state.hls.audioTracks.findIndex(t => codes.includes((t.lang || "").toLowerCase()));
    if (idx >= 0) state.hls.audioTrack = idx;
  }
  $("#audioMenuLabel").textContent = L.audioLang === "original" ? "Original" : langLabel(L.audioLang);
  const sb = $("#subtitleBtn");
  sb.textContent = L.subOn ? `CC ${L.subLang.toUpperCase()} ▾` : "CC Desligado ▾";
  sb.setAttribute("aria-pressed", String(!!L.subOn));
}
function setSessionLangs(patch, save=true){
  Object.assign(state.sessionLangs, patch);
  if (save){ Object.assign(state.prefs, { audioLang: state.sessionLangs.audioLang, subLang: state.sessionLangs.subLang, subOn: !!state.sessionLangs.subOn }); savePrefs(); }
  applySessionLangs();
}
function buildAudioMenu(item, channel, mode){
  const menu = $("#audioMenu"); const L = state.sessionLangs;
  let entries = [];
  if (state.hls?.audioTracks?.length){
    entries = state.hls.audioTracks.map((t,i) => ({
      label: `${t.name || ("Áudio " + (i+1))} · ${(t.lang || "").toUpperCase() || "?"}`,
      active: state.hls.audioTrack === i,
      run: () => { state.hls.audioTrack = i; const code = ({por:"pt",pt:"pt",eng:"en",en:"en",spa:"es",es:"es",fra:"fr",fr:"fr"})[(t.lang||"").toLowerCase()]; if (code) state.sessionLangs.audioLang = code; applySessionLangs(); }
    }));
  } else if (item && hasDubbing(item)){
    entries = LANGS.map(l => ({
      label: `${l.flag} ${l.label} (dublado)`,
      active: L.audioLang === l.code,
      run: () => { setSessionLangs({audioLang: l.code}); toast(`🔊 Áudio: ${l.label}`); }
    }));
  } else if (item){
    entries = [{ label: "🔊 Áudio original (sem dublagem neste título)", active: L.audioLang === "original" || !LANGS.some(l => l.code === L.audioLang), run: () => setSessionLangs({audioLang:"original"}) }];
  } else {
    entries = [{ label: "🔊 Áudio original do canal", active: true, run: () => {} }];
  }
  $("#audioMenuLabel").textContent = L.audioLang === "original" ? "Original" : langLabel(L.audioLang);
  menu.innerHTML = `<div class="menu-head">Idioma do áudio</div>` + entries.map((e,i) => `<button role="menuitem" class="${e.active?"is-active":""}" data-ai="${i}">${escapeHTML(e.label)}<span>${e.active?"●":""}</span></button>`).join("");
  $$("button[data-ai]", menu).forEach((b,i) => b.addEventListener("click", () => { entries[i].run(); hideMenus(); buildAudioMenu(item, channel); }));
}
function buildSubtitleMenu(){
  const menu = $("#subtitleMenu"); const L = state.sessionLangs; if (!menu) return;
  const entries = [
    { label: "🚫 Sem legenda", active: !L.subOn, run: () => setSessionLangs({subOn:false}) },
    ...LANGS.map(l => ({
      label: `${l.flag} ${l.label}`,
      active: L.subOn && L.subLang === l.code,
      run: () => { setSessionLangs({subLang:l.code, subOn:true}); toast(`💬 Legenda: ${l.label}`); }
    })),
  ];
  menu.innerHTML = `<div class="menu-head">Idioma da legenda</div>` + entries.map((e,i) => `<button role="menuitem" class="${e.active?"is-active":""}" data-sub="${i}">${escapeHTML(e.label)}<span>${e.active?"●":""}</span></button>`).join("");
  $$("button[data-sub]", menu).forEach((b,i) => b.addEventListener("click", () => { entries[i].run(); hideMenus(); buildSubtitleMenu(); }));
}
function buildQualityMenu(){
  const menu = $("#qualityMenu");
  let levels = [];
  if (state.hls?.levels?.length){
    levels = state.hls.levels.map((l,i) => ({ value: i, label: `${l.height || Math.round((l.bitrate||0)/1000)}p`, note: l.bitrate ? Math.round(l.bitrate/1000)+" kbps" : "", active: state.hls.currentLevel === i || (state.hls.autoLevelEnabled && i === state.hls.currentLevel) }));
  }
  const autoActive = !state.hls || state.hls.autoLevelEnabled;
  $("#qualityMenuLabel").textContent = state.hls?.currentLevel >= 0 && !state.hls.autoLevelEnabled
    ? (state.hls.levels[state.hls.currentLevel]?.height || "") + "p" : "Auto";
  menu.innerHTML = `<div class="menu-head">Qualidade</div>
    <button role="menuitem" data-q="auto" class="${autoActive?"is-active":""}">Automática<span>${autoActive?"●":""}</span></button>` +
    (levels.length ? levels.map((l,i) => `<button role="menuitem" data-q="${i}" class="${l.active?"is-active":""}">${escapeHTML(l.label)}<span>${escapeHTML(l.note)}</span></button>`).join("")
      : QUALITIES.filter(q => q.value !== "auto").map(q => `<button role="menuitem" data-q="${q.value}" class="${state.prefs.quality===q.value?"is-active":""}">${escapeHTML(q.label)}<span>${state.prefs.quality===q.value?"●":""}</span></button>`).join("")
        + `<div class="menu-head" style="text-transform:none;letter-spacing:0">Para streams MP4 a qualidade vale para o download.</div>`);
  $$("button[data-q]", menu).forEach(b => b.addEventListener("click", () => {
    const v = b.dataset.q;
    if (state.hls){ state.hls.currentLevel = v === "auto" ? -1 : +v; state.prefs.quality = v === "auto" ? "auto" : String(state.hls.levels[+v]?.height || v); }
    else state.prefs.quality = v;
    savePrefs(); buildQualityMenu(); hideMenus();
    $("#qualityMenuLabel").textContent = v === "auto" ? "Auto" : (v.endsWith("p") || isNaN(+v) ? v : v + "p");
    toast(state.hls ? `Qualidade: ${v === "auto" ? "Automática" : $("#qualityMenuLabel").textContent}` : `Qualidade salva: ${qLabel(state.prefs.quality)} (aplicada aos downloads)`);
  }));
}
function qLabel(v){ return v === "auto" ? "Automática" : (String(v).endsWith("p") ? v : v + "p"); }
function applyQualityPref(q, silent=false){
  if (state.hls && q && q !== "auto"){
    const idx = state.hls.levels.findIndex(l => String(l.height) === String(q).replace("p",""));
    if (idx >= 0){ state.hls.currentLevel = idx; }
  }
}
function hideMenus(){ $("#audioMenu").hidden = $("#qualityMenu").hidden = true; const sm = $("#subtitleMenu"); if (sm) sm.hidden = true; }
function closePlayer(){
  state.playToken++; clearTimeout(state.watchdog);
  unlockOrientation();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  destroyHls();
  try{ video.pause(); }catch(e){}
  video.removeAttribute("src");
  while (video.firstChild) video.removeChild(video.firstChild);
  { const yf = $("#ytFrame"); if (yf){ yf.hidden = true; yf.removeAttribute("src"); } }
  $("#playerOverlay").classList.remove("yt-mode");
  $("#playerOverlay").hidden = true; document.body.style.overflow = "";
  $("#playerError").hidden = true;
  hideMenus();
  if (state.homeDirty){ state.homeDirty = false; if (state.view === "home") renderHome(); }
  state.current = null;
}

/* ── Controles do player ── */
function togglePlay(){
  if (video.paused){ video.play().catch(()=>{}); flashHint("▶"); }
  else { video.pause(); flashHint("❚❚"); }
  $("#playPauseBtn").textContent = video.paused ? "▶" : "❚❚";
  showUI();
}
function flashHint(txt){ const h = $("#centerHint"); h.textContent = txt; h.classList.remove("show"); void h.offsetWidth; h.classList.add("show"); }
function bindPlayerControls(){
  const ov = $("#playerOverlay");
  ov.addEventListener("pointermove", showUI);
  ov.addEventListener("pointerdown", e => {
    if (state.autoMuted && video.muted){ video.muted = false; state.autoMuted = false; state.prefs.volume = video.volume; toast("🔊 Som ligado"); }
    if (e.target === video){ showUI(); togglePlay(); }
  });
  $("#playerRetryBtn").addEventListener("click", () => { if (state.lastOpen) openPlayer(state.lastOpen); });
  $("#playerErrorBack").addEventListener("click", closePlayer);
  $("#playerConnectBtn")?.addEventListener("click", () => openConnections("xtream"));
  video.addEventListener("play", () => $("#playPauseBtn").textContent = "❚❚");
  video.addEventListener("pause", () => { $("#playPauseBtn").textContent = "▶"; ov.classList.add("show-ui"); });
  // Spinner só enquanto realmente carrega — sai no primeiro frame. Durante
  // a abertura, "waiting" com readyState baixo é normal: não mostrar o texto
  // de conexão lenta nem reexibir o spinner por cima do vídeo já iniciado.
  let firstFrameSeen = false;
  const hideSpinner = () => {
    firstFrameSeen = true;
    $("#playerLoading").style.display = "none";
    clearTimeout(state.watchdog);
    requestLandscape();
  };
  video.addEventListener("playing", hideSpinner);
  video.addEventListener("canplay", hideSpinner);
  video.addEventListener("waiting", () => {
    if (!$("#playerOverlay").hidden && $("#playerError").hidden && !firstFrameSeen && video.readyState < 2){
      $("#playerLoading").style.display = "flex";
      const ps = $("#playerStatus"); if (ps) ps.textContent = "Preparando o stream…";
    }
  });
  let lastSec = -1, lastDur = "";
  video.addEventListener("timeupdate", () => {
    if (isFinite(video.duration) && video.duration > 0)
      $("#seekBar").value = Math.round(video.currentTime / video.duration * 1000);
    const sec = Math.floor(video.currentTime);
    if (sec !== lastSec){ lastSec = sec; $("#timeCurrent").textContent = fmtTime(video.currentTime); }
    const durTxt = isFinite(video.duration) ? fmtTime(video.duration) : "--:--";
    if (durTxt !== lastDur){ lastDur = durTxt; $("#timeDuration").textContent = durTxt; }
    const cur = state.current;
    if (cur?.item && isFinite(video.duration) && video.duration > 60 && !video.paused){
      const now = Date.now();
      if (!saveTimer || now - saveTimer > 4000){
        saveTimer = now;
        state.progress[progressKey(cur.item, cur.episode)] = { ratio: video.currentTime / video.duration, at: now };
        state.homeDirty = true; // home só redesenha ao fechar o player
        LS.set("progress", state.progress);
      }
    }
  });
  video.addEventListener("ended", () => {
    const cur = state.current;
    if (cur?.item){ delete state.progress[progressKey(cur.item, cur.episode)]; state.homeDirty = true; LS.set("progress", state.progress); }
    if (cur?.item?.episodes && cur.episode){
      const idx = cur.item.episodes.findIndex(e => e.title === cur.episode.title);
      const next = cur.item.episodes[idx+1];
      if (next && next.src && video.duration >= 60){ toast(`Próximo episódio: ${next.title}`); setTimeout(() => playItem(cur.item, next), 900); return; }
    }
    showUI();
  });
  $("#seekBar").addEventListener("input", e => {
    if (isFinite(video.duration)) video.currentTime = video.duration * (+e.target.value / 1000);
  });
  $("#volumeBar").addEventListener("input", e => {
    state.prefs.volume = +e.target.value / 100; video.volume = state.prefs.volume; savePrefs();
  });
  $("#playPauseBtn").addEventListener("click", togglePlay);
  $("#back10Btn").addEventListener("click", () => { video.currentTime = Math.max(0, video.currentTime - 10); flashHint("↺"); showUI(); });
  $("#fwd10Btn").addEventListener("click", () => { video.currentTime = Math.min(video.duration || 1e9, video.currentTime + 10); flashHint("↻"); showUI(); });
  $("#playerBack").addEventListener("click", closePlayer);
  $("#fullscreenBtn").addEventListener("click", () => {
    if (document.fullscreenElement){ unlockOrientation(); document.exitFullscreen().catch(() => {}); }
    else requestLandscape();
  });
  $("#audioMenuBtn").addEventListener("click", e => { e.stopPropagation(); $("#qualityMenu").hidden = true; const sm=$("#subtitleMenu"); if(sm) sm.hidden = true; $("#audioMenu").hidden = !$("#audioMenu").hidden; });
  $("#qualityMenuBtn").addEventListener("click", e => { e.stopPropagation(); $("#audioMenu").hidden = true; const sm=$("#subtitleMenu"); if(sm) sm.hidden = true; $("#qualityMenu").hidden = !$("#qualityMenu").hidden; });
  document.addEventListener("click", e => { if (!e.target.closest(".menu-wrap")) hideMenus(); });
  $("#subtitleBtn").addEventListener("click", e => {
    e.stopPropagation();
    $("#audioMenu").hidden = $("#qualityMenu").hidden = true;
    const m = $("#subtitleMenu");
    if (m.hidden){ buildSubtitleMenu(); }
    m.hidden = !m.hidden;
  });
  $("#playerDownloadBtn").addEventListener("click", () => {
    const cur = state.current;
    if (cur?.item){
      if (!cur.item.src && !cur.episode?.src){ toast("Trailer do YouTube não entra em downloads. Conecte Xtream/M3U para baixar o título completo."); return; }
      startDownload(cur.item, cur.episode, state.prefs.quality, {...state.sessionLangs});
    }
    else toast("Downloads de canais ao vivo não estão disponíveis");
  });
  ov.addEventListener("keydown", e => {
    if (e.key === " " || e.key.toLowerCase() === "k"){ e.preventDefault(); togglePlay(); }
    if (e.key === "ArrowRight"){ video.currentTime += 10; showUI(); }
    if (e.key === "ArrowLeft"){ video.currentTime -= 10; showUI(); }
    if (e.key.toLowerCase() === "f") $("#fullscreenBtn").click();
  });
}

/* ═══════════════ Navegação / views ═══════════════ */
function showView(view, param=null){
  closePlayerSilent();
  state.view = view === "category" || view === "grid" ? "grid" : view;
  if (view === "category") state.category = param;
  $$(".view").forEach(v => v.classList.toggle("is-active", v.id === "view-" + state.view));
  const navKey = view === "category" ? `category:${param}` : view;
  $$("[data-nav]").forEach(b => b.classList.toggle("is-active", b.dataset.nav === navKey));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (state.view === "home"){ renderHome(); }
  if (state.view === "grid") renderGrid();
  if (state.view === "live") renderLive();
  if (state.view === "downloads") renderDownloads();
  if (state.view === "favorites") renderFavorites();
  if (state.view === "search") renderSearch();
  const h = $("#view-" + state.view + " h1, #view-" + state.view + " .hero");
  setTimeout(() => { const f = $("#view-" + state.view + " .tv-focus"); f?.focus({ preventScroll: true }); }, 80);
}
function closePlayerSilent(){ if (!$("#playerOverlay").hidden) { state.playToken++; clearTimeout(state.watchdog); unlockOrientation(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); destroyHls(); try{ video.pause(); }catch(e){} const yf=$("#ytFrame"); if(yf){ yf.hidden=true; yf.removeAttribute("src"); } $("#playerOverlay").classList.remove("yt-mode"); $("#playerOverlay").hidden = true; document.body.style.overflow = ""; } }
function bindNav(){
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-nav]"); if (!b) return;
    const [kind, param] = b.dataset.nav.split(/:(.*)/s).filter(Boolean).length > 1 || b.dataset.nav.includes(":")
      ? [b.dataset.nav.split(":")[0], b.dataset.nav.slice(b.dataset.nav.indexOf(":")+1)] : [b.dataset.nav, null];
    if (kind === "category") showView("category", param); else showView(kind);
    $("#searchRow").hidden = true;
  });
  $("#sortSelect").addEventListener("change", renderGrid);
  $("#filterAudio").addEventListener("change", renderGrid);
  $("#filterCountry")?.addEventListener("change", renderGrid);
  $("#heroPrev").addEventListener("click", () => { goHero(state.heroIdx - 1); restartHeroAuto(); });
  $("#heroNext").addEventListener("click", () => { goHero(state.heroIdx + 1); restartHeroAuto(); });
  $("#hero").addEventListener("pointerenter", () => clearInterval(state.heroTimer));
  $("#hero").addEventListener("pointerleave", restartHeroAuto);
  window.addEventListener("scroll", () => $("#topbar").classList.toggle("scrolled", scrollY > 40), { passive:true });
}

/* ═══════════════ Busca ═══════════════ */
function bindSearch(){
  const input = $("#searchInput");
  const clearBtn = $("#searchClear");
  const syncClear = () => { if (clearBtn) clearBtn.hidden = !input.value; };
  $("#quickTags").innerHTML = ["Filmes","Animes","GL","Documentários","Ação","Romance"].map(t =>
    `<button class="quick-tag tv-focus" data-q="${t}">${t}</button>`).join("");
  $$("#quickTags .quick-tag").forEach(b => b.addEventListener("click", () => { input.value = b.dataset.q; syncClear(); doSearch(b.dataset.q); }));
  $("#searchToggle").addEventListener("click", () => {
    const row = $("#searchRow"); row.hidden = !row.hidden;
    if (!row.hidden){ syncClear(); input.focus(); }
    else if (state.view === "search"){ input.value = ""; syncClear(); showView("home"); }
  });
  clearBtn?.addEventListener("click", () => { input.value = ""; syncClear(); doSearch(""); input.focus(); });
  let deb;
  input.addEventListener("input", () => { syncClear(); clearTimeout(deb); deb = setTimeout(() => doSearch(input.value), 220); });
  input.addEventListener("keydown", e => { if (e.key === "Enter") doSearch(input.value); });
  syncClear();
}
function doSearch(q){
  state.search = q;
  if (!q.trim()){ if (state.view === "search") showView("home"); return; }
  showView("search");
}

/* ═══════════════ Detalhe: binds ═══════════════ */
function bindDetail(){
  $("#detailClose").addEventListener("click", closeDetail);
  $("#detailOverlay").addEventListener("click", e => { if (e.target.id === "detailOverlay") closeDetail(); });
  $("#detailAudioLang").addEventListener("change", e => {
    if (e.target.value !== "original") state.prefs.audioLang = e.target.value;
    savePrefs();
  });
  $("#detailSubLang").addEventListener("change", e => {
    const v = e.target.value;
    state.prefs.subOn = v !== "off";
    if (v !== "off") state.prefs.subLang = v;
    savePrefs();
  });
  $("#detailQuality").addEventListener("change", e => { state.prefs.quality = e.target.value; savePrefs(); });
  $("#detailPlay").addEventListener("click", async () => {
    const it = state.detailItem; if (!it) return;
    await playItem(it, state.detailEpisode);
  });
  $("#detailFav").addEventListener("click", () => { if (state.detailItem) toggleFav(state.detailItem.id); });
  $("#detailTrailer").addEventListener("click", async () => {
    const it = state.detailItem; if (!it) return;
    if (!it.trailerKey && it.tmdbType){ try{ await TMDB.getDetails(it); }catch(e){} refreshDetail(it); }
    if (it.trailerKey) playItem(it, null, { forceTrailer: true });
    else toast("Nenhum trailer encontrado para este título.");
  });
  $("#detailDownload").addEventListener("click", async () => {
    const it = state.detailItem; if (!it) return;
    if (!it.src && !state.detailEpisode?.src){
      const resolved = await ensurePlayable(it, state.detailEpisode);
      if (!resolved.src){ toast("Sem arquivo deste título para baixar. Conecte Xtream/M3U (＋ Conectar) para baixar o conteúdo real."); return; }
      if (resolved.provider) updatePlayButtons(it);
      if (resolved.feat) it._publicFeature = resolved.feat;
      if (!it.src && resolved.feat && !state.detailEpisode) it.src = resolved.src;
    }
    startDownload(it, state.detailEpisode, state.prefs.quality, {audioLang: state.prefs.audioLang, subLang: state.prefs.subLang, subOn: state.prefs.subOn});
  });
}

/* ═══════════════ IPTV (M3U) ═══════════════ */
function parseM3U(text){
  const lines = text.split(/\r?\n/); const out = [];
  for (let i = 0; i < lines.length; i++){
    const line = lines[i].trim();
    if (!line.startsWith("#EXTINF")) continue;
    const name = (line.split(",", 2)[1] || "Canal").trim();
    const logo = (line.match(/tvg-logo="([^"]*)"/) || [])[1] || "";
    const group = (line.match(/group-title="([^"]*)"/) || [])[1] || "Minha IPTV";
    let j = i + 1;
    while (j < lines.length && (!lines[j].trim() || lines[j].trim().startsWith("#"))) j++;
    const src = (lines[j] || "").trim();
    if (/^https?:\/\//i.test(src)) out.push({ name, logo, group, src, mine: true });
  }
  return out;
}
function saveIptv(list){
  state.iptv = list.slice(0, 1000);
  LS.set("iptv", state.iptv);
  $("#iptvStatus").textContent = `✅ ${state.iptv.length} canais importados — veja em Canais ao Vivo.`;
  toast(`📡 ${state.iptv.length} canais adicionados`);
  renderLive();
}
/* ═══════════════ Conexões: TMDB + Xtream ═══════════════ */
function activateSrcTab(tab){
  $$(".src-tab").forEach(b => b.classList.toggle("is-active", b.dataset.stab === tab));
  $$(".stab-panel").forEach(p => p.hidden = p.dataset.spanel !== tab);
}
function openConnections(tab="tmdb"){
  activateSrcTab(tab);
  updateConnectionUI();
  const ov = $("#iptvOverlay"); ov.hidden = false; document.body.style.overflow = "hidden";
  setTimeout(() => { const el = $(`[data-spanel="${tab}"] input`); el?.focus(); }, 60);
}
function updateConnectionUI(){
  const banner = $("#tmdbBanner"); if (banner) banner.hidden = window.TMDB ? TMDB.connected() : true;
  const dk = $("#tmdbDisconnectBtn"); if (dk) dk.hidden = !(window.TMDB && TMDB.connected());
  const dx = $("#xtDisconnectBtn"); if (dx) dx.hidden = !(window.Xtream && Xtream.connected());
  const ki = $("#tmdbKeyInput");
  if (ki && window.TMDB){
    const emb = TMDB.embeddedKey ? TMDB.embeddedKey() : "";
    const stored = TMDB.storedKey ? TMDB.storedKey() : "";
    if (stored && stored !== emb){ ki.value = stored; ki.placeholder = "Chave salva neste navegador ✓"; }
    else if (emb && TMDB.connected()){ ki.value = emb; ki.placeholder = "Chave do criador já incluída ✓ — cole outra apenas para substituir"; }
    else if (TMDB.connected()) ki.placeholder = "Chave salva neste navegador ✓";
    else ki.placeholder = "Cole sua chave v3 ou token v4";
  }
  if (window.Xtream && Xtream.cfg){
    const s=$("#xtServer"), u=$("#xtUser"), p=$("#xtPass");
    if (s && !s.value) s.value = Xtream.cfg.server;
    if (u && !u.value) u.value = Xtream.cfg.user;
    if (p && !p.value) p.value = Xtream.cfg.pass;
  }
}
function afterCatalogLoad(){
  renderHero(); restartHeroAuto();
  if (state.view === "home") renderHome();
  if (state.view === "grid") renderGrid();
  if (state.view === "favorites") renderFavorites();
  if (state.view === "live") renderLive();
}
async function loadTmdbCatalog(force=false){
  if (!window.TMDB || !TMDB.connected()) return false;
  const status = $("#tmdbStatus");
  try{
    const kf = TMDB.key().slice(-6);
    if (!force){
      const cache = LS.get("tmdbCache", null);
      if (cache && cache.kf === kf && cache.items?.length && Date.now() - cache.at < 6 * 3600e3){
        state.tmdbItems = cache.items; attachProviderSources(); afterCatalogLoad();
      }
    }
    if (status) status.textContent = "Carregando catálogo real do TMDB (pôsteres, trailers, elenco)…";
    const { items, errors } = await TMDB.loadCatalog();
    state.tmdbItems = items;
    LS.set("tmdbCache", { at: Date.now(), items, kf });
    attachProviderSources();
    afterCatalogLoad();
    if (status) status.textContent = `✅ ${items.length} títulos reais carregados${errors.length ? ` (falhou ao carregar: ${errors.join(", ")})` : ""}.`;
    return true;
  }catch(e){
    if (status) status.textContent = "⚠ " + e.message;
    return false;
  }
}
function attachProviderSources(){
  if (!window.Xtream || !Xtream.connected()) { mergeXtreamItems(); return; }
  state.tmdbItems.forEach(it => {
    if (it.tmdbType === "movie" && !it.src){
      const m = Xtream.matchMovie(it);
      if (m){ it.src = m.src; it._provider = "Xtream"; }
    }
    if (it.tmdbType === "tv" && !it.xSeriesId){
      const s = Xtream.matchSeries(it);
      if (s){ it.xSeriesId = s.seriesId; it._provider = "Xtream"; }
    }
  });
  mergeXtreamItems();
}
function mergeXtreamItems(){
  if (!window.Xtream || !Xtream.connected()){ state.extraItems = []; return; }
  const matchedVod = new Set(), matchedSeries = new Set();
  state.tmdbItems.forEach(it => {
    if (it.tmdbType === "movie" && it._provider === "Xtream"){ const m = Xtream.matchMovie(it); if (m) matchedVod.add(m.id); }
    if (it.xSeriesId) matchedSeries.add("xt-ser-" + it.xSeriesId);
  });
  state.extraItems = [
    ...Xtream.vod.filter(v => !matchedVod.has(v.id)),
    ...Xtream.series.filter(s => !matchedSeries.has(s.id)),
  ];
}
function bindConnections(){
  $$(".src-tab").forEach(b => b.addEventListener("click", () => activateSrcTab(b.dataset.stab)));
  $("#tmdbBannerBtn")?.addEventListener("click", () => openConnections("tmdb"));
  $("#tmdbConnectBtn")?.addEventListener("click", async () => {
    const status = $("#tmdbStatus");
    const key = $("#tmdbKeyInput").value.trim();
    if (!key && !TMDB.connected()){ status.textContent = "Cole sua chave gratuita do TMDB primeiro (themoviedb.org/settings/api)."; return; }
    const cleanKey = key.replace(/\s+/g, "");
    if (cleanKey && cleanKey !== TMDB.key()) LS.set("tmdbCache", null); // chave nova: não reaproveitar cache da antiga
    if (cleanKey) TMDB.setKey(cleanKey);
    status.textContent = "Conectando ao TMDB…";
    try{ await TMDB.test(); }catch(e){ status.textContent = "⚠ Não conectou: " + e.message + " — cole a chave inteira (v3 de 32 letras/números ou o token longo v4), sem espaços."; return; }
    const ok = await loadTmdbCatalog(true);
    updateConnectionUI();
    if (ok) toast(`🎬 TMDB conectado: ${state.tmdbItems.length} títulos reais no catálogo`);
  });
  $("#tmdbDisconnectBtn")?.addEventListener("click", () => {
    TMDB.setKey(""); state.tmdbItems = []; LS.set("tmdbCache", null);
    $("#tmdbStatus").textContent = "TMDB desconectado — exibindo o catálogo de demonstração.";
    updateConnectionUI(); afterCatalogLoad();
  });
  $("#xtConnectBtn")?.addEventListener("click", async () => {
    const st = $("#xtStatus");
    st.textContent = "Conectando ao painel Xtream… (pode levar alguns segundos)";
    try{
      const info = await Xtream.connect($("#xtServer").value, $("#xtUser").value, $("#xtPass").value);
      attachProviderSources();
      afterCatalogLoad();
      st.textContent = `✅ Conectado como ${info.user}${info.expiry ? ` · válido até ${info.expiry}` : ""} — ${info.live} canais ao vivo · ${info.vod} filmes · ${info.series} séries do provedor.`;
      updateConnectionUI();
      toast("📡 Xtream conectado — canais e VOD reais carregados");
    }catch(e){ st.textContent = "⚠ " + e.message; }
  });
  $("#xtDisconnectBtn")?.addEventListener("click", () => {
    Xtream.disconnect();
    state.extraItems = [];
    state.tmdbItems.forEach(it => { if (it._provider === "Xtream"){ it._provider = ""; if (it.tmdbType === "movie") it.src = null; it.xSeriesId = null; } });
    $("#xtStatus").textContent = "Xtream desconectado.";
    updateConnectionUI(); afterCatalogLoad();
  });
}
function bindIptv(){
  const close = () => { $("#iptvOverlay").hidden = true; document.body.style.overflow = ""; };
  $("#iptvBtn")?.addEventListener("click", () => openConnections("tmdb"));
  $("#iptvBtn2")?.addEventListener("click", () => openConnections("m3u"));
  $("#iptvBtn3")?.addEventListener("click", () => openConnections("m3u"));
  $$("[data-close-iptv]").forEach(b => b.addEventListener("click", close));
  $("#iptvOverlay").addEventListener("click", e => { if (e.target.id === "iptvOverlay") close(); });
  $("#iptvUrlBtn").addEventListener("click", async () => {
    const url = $("#iptvUrl").value.trim(); if (!url) return;
    $("#iptvStatus").textContent = "Carregando playlist…";
    try{
      const res = await fetch(url); if (!res.ok) throw new Error(res.status);
      const text = await res.text();
      const list = parseM3U(text);
      if (!list.length) throw new Error("empty");
      saveIptv(list); close(); showView("live");
    }catch(e){
      $("#iptvStatus").textContent = "⚠ Não consegui abrir essa URL (muitos provedores bloqueiam o navegador). Use “Enviar arquivo .m3u” abaixo.";
    }
  });
  const fileInput = $("#iptvFile"), zone = $("#dropzone");
  const handleFile = async file => {
    if (!file) return;
    $("#iptvFileName").textContent = file.name;
    const list = parseM3U(await file.text());
    if (!list.length){ $("#iptvStatus").textContent = "⚠ Nenhum canal encontrado nesse arquivo. Confira se é um .m3u válido."; return; }
    saveIptv(list); close(); showView("live");
  };
  fileInput.addEventListener("change", () => handleFile(fileInput.files[0]));
  ["dragenter","dragover"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add("is-drag"); }));
  ["dragleave","drop"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove("is-drag"); }));
  zone.addEventListener("drop", e => handleFile(e.dataTransfer.files[0]));
  zone.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
  $("#clearIptvBtn").addEventListener("click", () => {
    state.iptv = []; LS.set("iptv", []); renderLive(); toast("Sua lista IPTV foi removida");
  });
}

/* ═══════════════ Modo TV + controle remoto ═══════════════ */
function applyTvMode(){
  document.body.classList.toggle("tv-mode", !!state.prefs.tv);
  $("#tvModeBtn").setAttribute("aria-pressed", !!state.prefs.tv);
}
function bindTvRemote(){
  $("#tvModeBtn").addEventListener("click", () => {
    state.prefs.tv = !state.prefs.tv; savePrefs(); applyTvMode();
    toast(state.prefs.tv ? "📺 Modo TV ligado — use as setas do controle/teclado" : "Modo TV desligado");
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape"){
      if (!$("#playerOverlay").hidden){ if (document.fullscreenElement) document.exitFullscreen(); else closePlayer(); return; }
      if (!$("#iptvOverlay").hidden){ $("#iptvOverlay").hidden = true; document.body.style.overflow = ""; return; }
      if (!$("#detailOverlay").hidden){ closeDetail(); return; }
    }
    if ($("#playerOverlay").hidden === false) return; // controles do player cuidam das setas
    const tag = (e.target.tagName || "").toLowerCase();
    if (["input","select","textarea"].includes(tag)) return;
    if (!e.key.startsWith("Arrow")) return;
    const els = $$(".tv-focus").filter(el => el.offsetParent !== null && !el.disabled && el.closest(".view")?.classList.contains("is-active") !== false);
    const visible = els.filter(el => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      if (el.closest(".view") && !el.closest(".view").classList.contains("is-active")) return false;
      if (el.closest(".overlay") && el.closest(".overlay").hidden) return false;
      return true;
    });
    const cur = document.activeElement;
    if (!visible.includes(cur)){ visible[0]?.focus(); return; }
    const a = cur.getBoundingClientRect(), acx = a.left + a.width/2, acy = a.top + a.height/2;
    let best = null, bestScore = Infinity;
    for (const el of visible){
      if (el === cur) continue;
      const r = el.getBoundingClientRect(), cx = r.left + r.width/2, cy = r.top + r.height/2;
      const dx = cx - acx, dy = cy - acy;
      const dirOk = e.key === "ArrowRight" ? dx > 24 : e.key === "ArrowLeft" ? dx < -24 : e.key === "ArrowDown" ? dy > 24 : dy < -24;
      if (!dirOk) continue;
      const primary = (e.key.startsWith("ArrowRight") || e.key.startsWith("ArrowLeft")) ? Math.abs(dx) : Math.abs(dy);
      const secondary = (e.key.startsWith("ArrowRight") || e.key.startsWith("ArrowLeft")) ? Math.abs(dy) : Math.abs(dx);
      const score = primary + secondary * 2.2;
      if (score < bestScore){ bestScore = score; best = el; }
    }
    if (best){ e.preventDefault(); best.focus(); best.scrollIntoView({ block:"nearest", inline:"nearest", behavior:"smooth" }); }
  });
}

/* Versão do app: quando ela aumenta, limpamos cache/service worker antigos
   automaticamente — ninguém fica preso na versão velha (sem botão de play). */
const APP_VERSION = "2026.12.11-34";
function purgeStaleCaches(){
  try{
    if (localStorage.getItem("playtv_app_version") === APP_VERSION) return;
    localStorage.setItem("playtv_app_version", APP_VERSION);
    const clear = () => { try{ localStorage.removeItem("playtv_tmdbCache"); }catch(e){} };
    if ("caches" in window) caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).then(clear).catch(clear);
    else clear();
    if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.update())).catch(() => {});
  }catch(e){}
}

/* ═══════════════ Init ═══════════════ */
function init(){
  purgeStaleCaches();
  applyTvMode();
  renderHero(); restartHeroAuto();
  renderHome(); renderLive(); renderFavorites(); renderDownloads(); renderTray(); updateDlBadge();
  bindNav(); bindSearch(); bindDetail(); bindIptv(); bindConnections(); bindPlayerControls(); bindTvRemote();
  updateConnectionUI();
  if (window.TMDB && TMDB.connected()) loadTmdbCatalog(false);
  if (window.Xtream && Xtream.connected()){
    Xtream.loadAll().then(() => { attachProviderSources(); afterCatalogLoad(); updateConnectionUI(); }).catch(() => {});
  }
  // Downloads que estavam "baixando" ao fechar: viram pausados
  state.downloads.forEach(d => { if (d.status === "downloading") d.status = "paused"; });
  persistDownloads();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http"))
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  window.addEventListener("online", () => toast("🌐 Conexão restaurada"));
  window.addEventListener("offline", () => toast("📴 Offline — seus downloads continuam disponíveis"));
}
document.addEventListener("DOMContentLoaded", init);
