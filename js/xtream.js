/* ═════════ PLAYTV — Xtream Codes ═════════
   Conecta no painel do provedor (player_api.php) e carrega:
   canais ao vivo, filmes (VOD) e séries — com os links reais de reprodução.
   URLs geradas: {server}/{usuario}/{senha}/{stream_id}[.ext]
   A senha fica salva só neste navegador (localStorage). Muitos painéis
   exigem CORS liberado; se o navegador bloquear, use a importação M3U. */
"use strict";
function normalizeTitle(s){
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/^(o|a|os|as|the|el|la|un|una|un) /, "");
}
function titleKeysFor(item){
  const keys = new Set();
  [item?.title, item?.originalTitle, item?.name].forEach(t => {
    const k = normalizeTitle(t);
    if (k) keys.add(k);
    // Variante sem ano/legendas comuns de acervo (ex.: "Nome (2023)", "Nome 1080p")
    const stripped = normalizeTitle(String(t || "").replace(/\((?:19|20)\d{2}\)|\b(?:19|20)\d{2}\b|\b(?:1080p|720p|4k|hd|remux|blu-?ray)\b/gi, " "));
    if (stripped) keys.add(stripped);
  });
  return [...keys];
}
const Xtream = {
  cfg: LS.get("xtreamCfg", null),
  live: [], vod: [], series: [],
  cats: { live:{}, vod:{}, series:{} },
  connected(){ return !!this.cfg?.server; },
  base(){ return (this.cfg?.server || "").replace(/\/$/, ""); },
  authPart(){ return `${this.base()}/${encodeURIComponent(this.cfg.user)}/${encodeURIComponent(this.cfg.pass)}`; },
  apiUrl(action, extra={}){
    const u = new URL(this.base() + "/player_api.php");
    u.searchParams.set("username", this.cfg.user);
    u.searchParams.set("password", this.cfg.pass);
    if (action) u.searchParams.set("action", action);
    Object.entries(extra).forEach(([k,v]) => u.searchParams.set(k, v));
    return u.toString();
  },
  async api(action, extra){
    const res = await fetch(this.apiUrl(action, extra));
    if (!res.ok) throw new Error("Xtream HTTP " + res.status);
    return res.json();
  },
  async connect(server, user, pass){
    server = String(server || "").trim().replace(/\/$/, "");
    if (!/^https?:\/\//i.test(server)) server = "http://" + server;
    if (!user || !pass) throw new Error("Informe servidor, usuário e senha");
    this.cfg = { server, user: String(user).trim(), pass: String(pass) };
    let auth;
    try{ auth = await this.api(""); }
    catch(e){ throw new Error("Não consegui falar com o servidor (rede/CORS). Confira a URL — muitos painéis bloqueiam o navegador; nesse caso use M3U."); }
    const info = auth?.user_info;
    if (!info || (info.status && String(info.status).toLowerCase() !== "active"))
      throw new Error("Credenciais recusadas pelo painel" + (info?.status ? ` (status: ${info.status})` : ""));
    LS.set("xtreamCfg", this.cfg);
    await this.loadAll();
    return { live: this.live.length, vod: this.vod.length, series: this.series.length, user: info.username || this.cfg.user, expiry: info.exp_date ? new Date(+info.exp_date * 1000).toLocaleDateString("pt-BR") : "" };
  },
  disconnect(){ this.cfg = null; this.live = []; this.vod = []; this.series = []; this.cats = {live:{},vod:{},series:{}}; LS.set("xtreamCfg", null); },
  catMap(list){ const m = {}; (list || []).forEach(c => m[c.category_id] = c.category_name || ""); return m; },
  async loadAll(){
    const safe = async (p) => { try{ return await p; }catch(e){ return []; } };
    const [lc, vc, sc] = await Promise.all([
      safe(this.api("get_live_categories")), safe(this.api("get_vod_categories")), safe(this.api("get_series_categories")),
    ]);
    this.cats = { live:this.catMap(lc), vod:this.catMap(vc), series:this.catMap(sc) };
    const [live, vod, series] = await Promise.all([
      safe(this.api("get_live_streams")), safe(this.api("get_vod_streams")), safe(this.api("get_series")),
    ]);
    this.live = (live || []).map(s => ({
      name: s.name || "Canal",
      group: this.cats.live[s.category_id] || "IPTV",
      logo: s.stream_icon || "",
      src: `${this.authPart()}/${s.stream_id}`,
      mine: true,
    }));
    this.vod = (vod || []).map(s => this.mapVod(s))
      .sort((a,b) => (b.rating || 0) - (a.rating || 0)).slice(0, 600);
    this.series = (series || []).map(s => this.mapSeries(s)).slice(0, 300);
  },
  vodUrl(streamId, ext){ return `${this.authPart()}/${streamId}.${(ext || "mp4").replace(/^\./, "")}`; },
  mapVod(s){
    return {
      id: "xt-vod-" + s.stream_id, title: s.name || "Filme", category: "Filmes", country: "",
      year: String(s.releaseYear || s.year || "").slice(0,4),
      rating: parseFloat(s.rating) || "",
      age: "", duration: s.duration || "",
      synopsis: s.plot || "Sem sinopse.",
      genre: s.genre || this.cats.vod[s.category_id] || "Filme",
      poster: s.stream_icon || s.cover || "", backdrop: s.cover && s.cover !== s.stream_icon ? s.cover : "",
      src: this.vodUrl(s.stream_id, s.container_extension),
      cast: s.cast ? String(s.cast).split(",").map(x => x.trim()).filter(Boolean).slice(0,8) : [],
      audio: [{mode:"dublado",label:"Dublado PT"},{mode:"legendado",label:"Original + Legenda"}],
      hue: (parseInt(s.stream_id) || 0) % 360,
    };
  },
  mapSeries(s){
    return {
      id: "xt-ser-" + s.series_id, title: s.name || "Série", category: "Séries", country: "",
      year: String(s.releaseYear || s.year || "").slice(0,4),
      rating: parseFloat(s.rating) || "",
      age: "", duration: s.episode_run_time ? s.episode_run_time + "min/ep" : "",
      synopsis: s.plot || "Sem sinopse.",
      genre: s.genre || this.cats.series[s.category_id] || "Série",
      poster: s.cover || "", backdrop: "",
      src: null, seriesId: s.series_id, episodes: null,
      cast: s.cast ? String(s.cast).split(",").map(x => x.trim()).filter(Boolean).slice(0,8) : [],
      audio: [{mode:"dublado",label:"Dublado PT"},{mode:"legendado",label:"Original + Legenda"}],
      hue: (parseInt(s.series_id) || 0) % 360,
    };
  },
  async seriesInfo(seriesId){
    const d = await this.api("get_series_info", { series_id: seriesId });
    const eps = [];
    Object.entries(d.episodes || {}).forEach(([season, arr]) => {
      (arr || []).forEach(ep => eps.push({
        title: `T${season} E${ep.episode_num} — ${ep.title || "Episódio " + ep.episode_num}`,
        duration: ep.info?.duration || "",
        src: this.vodUrl(ep.id, ep.container_extension),
        _season: +season, _ep: +ep.episode_num,
      }));
    });
    eps.sort((a,b) => a._season - b._season || a._ep - b._ep);
    return eps;
  },
  /* Casa título do TMDB com o acervo do provedor (nome normalizado, com
     variantes de título original/localizado e ano opcional) */
  matchEntry(list, itemOrTitle){
    const keys = typeof itemOrTitle === "string" ? [normalizeTitle(itemOrTitle)] : titleKeysFor(itemOrTitle);
    if (!keys.length) return null;
    return (list || []).find(v => keys.includes(normalizeTitle(v.title))) || null;
  },
  matchMovie(itemOrTitle){
    return this.matchEntry(this.vod, itemOrTitle);
  },
  matchSeries(itemOrTitle){
    return this.matchEntry(this.series, itemOrTitle);
  },
};

window.Xtream = Xtream;
