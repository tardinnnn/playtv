/* ═════════ PLAYTV — Integração TMDB (The Movie Database) ═════════
   Catálogo REAL: filmes, séries, documentários, GL, animes e desenhos com
   pôsteres/backdrops oficiais, sinopses em pt-BR, notas, elenco e trailers.
   Requer uma chave gratuita (v3) ou token (v4) de themoviedb.org/settings/api
   — configurável em "+ Conectar" → TMDB. Sem chave, o app usa o catálogo demo. */
"use strict";
const TMDB_COUNTRY = {BR:"Brasil",US:"Estados Unidos",JP:"Japão",KR:"Coreia do Sul",TH:"Tailândia",FR:"França",ES:"Espanha",GB:"Reino Unido",CA:"Canadá",AU:"Austrália",DE:"Alemanha",IT:"Itália",IN:"Índia",MX:"México",AR:"Argentina",PT:"Portugal",CN:"China",TW:"Taiwan"};

const TMDB = {
  genres: { movie:{}, tv:{} },
  base(){ return "https://api.themoviedb.org/3"; },
  storedKey(){ try{ return (localStorage.getItem("playtv_tmdb_key") || "").replace(/\s+/g, ""); }catch(e){ return ""; } },
  embeddedKey(){ return String((typeof window !== "undefined" && window.PLAYTV_CONFIG?.tmdbKey) || "").replace(/\s+/g, ""); },
  /* Prioridade: chave colada pelo usuário > chave do criador embutida (js/config.js) */
  key(){
    try{ if (localStorage.getItem("playtv_tmdb_off") === "1") return ""; }catch(e){}
    return this.storedKey() || this.embeddedKey();
  },
  setKey(k){
    try{
      const clean = String(k || "").replace(/\s+/g, "");
      if (clean){ localStorage.setItem("playtv_tmdb_key", clean); localStorage.removeItem("playtv_tmdb_off"); }
      else { localStorage.removeItem("playtv_tmdb_key"); localStorage.setItem("playtv_tmdb_off", "1"); }
    }catch(e){}
  },
  connected(){ return !!this.key(); },
  img(path, size="w500"){ return path ? `https://image.tmdb.org/t/p/${size}${path}` : null; },

  async get(path, params={}){
    const key = this.key();
    if (!key) throw new Error("Chave TMDB não configurada");
    const url = new URL(this.base().replace(/\/$/, "") + path);
    Object.entries(params).forEach(([k,v]) => { if (v !== undefined && v !== null) url.searchParams.set(k, v); });
    const opts = { headers:{ "Accept":"application/json" } };
    if (key.startsWith("eyJ")) opts.headers.Authorization = "Bearer " + key;
    else url.searchParams.set("api_key", key);
    const res = await fetch(url.toString(), opts);
    if (!res.ok) throw new Error(res.status === 401 ? "Chave TMDB inválida (401)" : "TMDB HTTP " + res.status);
    return res.json();
  },
  async test(){ const d = await this.get("/configuration"); return d && d.images ? true : false; },

  async loadGenres(){
    for (const type of ["movie","tv"]){
      try{
        const d = await this.get(`/genre/${type}/list`, { language:"pt-BR" });
        (d.genres || []).forEach(g => this.genres[type][g.id] = g.name);
      }catch(e){}
    }
  },

  mapItem(raw, type, category){
    const gmap = this.genres[type] || {};
    const names = (raw.genre_ids || []).map(id => gmap[id]).filter(Boolean);
    const year = String(raw.release_date || raw.first_air_date || "").slice(0,4);
    const cc = (raw.origin_country || [])[0] || "";
    return {
      id: `tmdb-${type}-${raw.id}`, tmdbType: type, tmdbId: raw.id,
      title: raw.title || raw.name || "Sem título", category,
      country: TMDB_COUNTRY[cc] || cc || "",
      year: /^\d{4}$/.test(year) ? +year : "",
      rating: raw.vote_average ? Math.round(raw.vote_average * 10) / 10 : "",
      age: raw.adult ? "18" : "", duration: "",
      synopsis: raw.overview || "Sem sinopse em português para este título.",
      genre: names.slice(0,2).join(" · "),
      originalTitle: raw.original_title || raw.original_name || raw.title || raw.name || "",
      poster: this.img(raw.poster_path, "w342"),
      backdrop: this.img(raw.backdrop_path, "w780"),
      hue: (raw.id * 0) + ((raw.id || 0) % 360),
      match: raw.vote_average ? Math.min(99, Math.round(raw.vote_average * 10)) : 85,
      featured: false, cast: [], trailerKey: null, src: null,
      audio: [{mode:"dublado",label:"Dublado PT"},{mode:"legendado",label:"Original + Legenda"}],
      _details: null,
    };
  },

  async discover(type, params){
    const d = await this.get(`/discover/${type}`, { language:"pt-BR", include_adult:"false", ...params });
    return (d.results || []).map(r => this.mapItem(r, type, params._cat));
  },
  async searchKeyword(q){
    try{ const d = await this.get("/search/keyword", { query:q }); return (d.results || [])[0] || null; }
    catch(e){ return null; }
  },

  async loadCatalog(){
    await this.loadGenres();
    const L = { language:"pt-BR", include_adult:"false" };
    // GL não é gênero no TMDB: resolve pela palavra-chave ("lesbian").
    const kwPromise = this.searchKeyword("lesbian");
    const groups = [];
    const add = async (label, fn) => { try{ groups.push({label, items: await fn()}); }catch(e){ groups.push({label, items:[], error:e}); } };
    // Específicos primeiro (prioridade no dedupe), genéricos depois.
    await Promise.all([
      add("Documentários", async () => [
        ...(await this.discover("movie", {...L, with_genres:99, sort_by:"popularity.desc", page:1, _cat:"Documentários"})),
        ...(await this.discover("tv",    {...L, with_genres:99, sort_by:"popularity.desc", page:1, _cat:"Documentários"})),
      ]),
      add("GL", async () => {
        const kw = await kwPromise;
        const kid = kw?.id || 1585;
        return [
          ...(await this.discover("movie", {...L, with_keywords:kid, sort_by:"vote_average.desc", "vote_count.gte":30, page:1, _cat:"GL"})),
          ...(await this.discover("tv",    {...L, with_keywords:kid, sort_by:"vote_average.desc", "vote_count.gte":20, page:1, _cat:"GL"})),
        ];
      }),
      add("Animes", async () => [
        ...(await this.discover("tv", {...L, with_genres:16, with_original_language:"ja", sort_by:"popularity.desc", page:1, _cat:"Animes"})),
        ...(await this.discover("tv", {...L, with_genres:16, with_original_language:"ja", sort_by:"popularity.desc", page:2, _cat:"Animes"})),
      ]),
      add("Desenhos", async () => {
        const tv = await this.discover("tv", {...L, with_genres:16, sort_by:"popularity.desc", page:1, _cat:"Desenhos"});
        const mv = await this.discover("movie", {...L, with_genres:16, sort_by:"popularity.desc", page:1, _cat:"Desenhos"});
        return [...tv, ...mv].filter(i => !String(i.country).includes("Japão"));
      }),
      add("Filmes", async () => [
        ...(await this.discover("movie", {...L, sort_by:"popularity.desc", "primary_release_date.lte":new Date().toISOString().slice(0,10), page:1, _cat:"Filmes"})),
        ...(await this.discover("movie", {...L, sort_by:"popularity.desc", "primary_release_date.lte":new Date().toISOString().slice(0,10), page:2, _cat:"Filmes"})),
        ...(await this.discover("movie", {...L, sort_by:"vote_average.desc", "vote_count.gte":300, "primary_release_date.lte":new Date().toISOString().slice(0,10), page:1, _cat:"Filmes"})),
      ]),
      add("Séries", async () => [
        ...(await this.discover("tv", {...L, sort_by:"popularity.desc", "first_air_date.lte":new Date().toISOString().slice(0,10), page:1, _cat:"Séries"})),
        ...(await this.discover("tv", {...L, sort_by:"popularity.desc", "first_air_date.lte":new Date().toISOString().slice(0,10), page:2, _cat:"Séries"})),
        ...(await this.discover("tv", {...L, sort_by:"vote_average.desc", "vote_count.gte":200, "first_air_date.lte":new Date().toISOString().slice(0,10), page:1, _cat:"Séries"})),
      ]),
    ]);
    const seen = new Set(), out = [], errors = [];
    for (const g of groups){
      if (g.error) errors.push(g.label);
      for (const it of g.items){
        if (seen.has(it.id)) continue;
        seen.add(it.id); out.push(it);
      }
    }
    if (!out.length) throw new Error("TMDB não retornou títulos (verifique a chave/conexão)");
    // Destaques do hero: os mais bem avaliados com backdrop
    const rated = out.filter(i => i.backdrop && i.rating).sort((a,b) => b.rating - a.rating).slice(0, 6);
    rated.forEach(i => i.featured = true);
    return { items: out, errors };
  },

  pickTrailer(results){
    const vids = (results || []).filter(v => v.site === "YouTube");
    return vids.find(v => v.type === "Trailer" && v.official)
        || vids.find(v => v.type === "Trailer")
        || vids.find(v => v.type === "Teaser" && v.official)
        || vids.find(v => v.type === "Teaser")
        || vids.find(v => v.type === "Clip" && v.official)
        || vids.find(v => v.type === "Clip")
        || vids.find(v => v.type === "Featurette" && v.official)
        || vids.find(v => v.type === "Featurette")
        || vids[0] || null;
  },
  async getDetails(item){
    if (item._details) return item._details;
    const type = item.tmdbType;
    const d = await this.get(`/${type}/${item.tmdbId}`, {
      language:"pt-BR", append_to_response:"videos,credits,release_dates,content_ratings",
    });
    let trailer = this.pickTrailer(d.videos?.results || []);
    if (!trailer){
      // O TMDB costuma não ter trailer na localização pt-BR: busca em en-US e sem idioma
      for (const lang of ["en-US", undefined]){
        try{
          const vd = await this.get(`/${type}/${item.tmdbId}/videos`, lang ? { language: lang } : {});
          trailer = this.pickTrailer(vd.results || []);
          if (trailer) break;
        }catch(e){}
      }
    }
    let age = item.age || "";
    if (type === "movie"){
      const us = (d.release_dates?.results || []).find(r => r.iso_3166_1 === "US");
      const br = (d.release_dates?.results || []).find(r => r.iso_3166_1 === "BR");
      age = (us?.release_dates?.find(r => r.certification)?.certification) || (br?.release_dates?.find(r => r.certification)?.certification) || age;
    } else {
      const us = (d.content_ratings?.results || []).find(r => r.iso_3166_1 === "US");
      age = us?.rating || age;
    }
    let duration = "";
    if (type === "movie" && d.runtime) duration = fmtRuntime(d.runtime);
    if (type === "tv" && d.episode_run_time?.[0]) duration = d.episode_run_time[0] + "min/ep";
    const det = {
      trailerKey: trailer?.key || null,
      trailerName: trailer?.name || "",
      cast: (d.credits?.cast || []).slice(0, 8).map(c => ({ name:c.name, role:c.character || "" })),
      age, duration,
      synopsis: d.overview || item.synopsis,
      genres: (d.genres || []).map(g => g.name).join(" · "),
    };
    // Episódios da 1ª temporada para séries (nomes reais)
    if (type === "tv"){
      try{
        const s = await this.get(`/tv/${item.tmdbId}/season/1`, { language:"pt-BR" });
        det.episodes = (s.episodes || []).map(ep => ({
          title: `E${ep.episode_number} — ${ep.name || "Episódio " + ep.episode_number}`,
          duration: ep.runtime ? ep.runtime + "min" : "",
          src: null, _season: 1, _ep: ep.episode_number,
        }));
      }catch(e){ det.episodes = []; }
    }
    item._details = det;
    if (det.trailerKey) item.trailerKey = det.trailerKey;
    if (det.age && !item.age) item.age = det.age;
    if (det.duration && !item.duration) item.duration = det.duration;
    if (det.synopsis) item.synopsis = det.synopsis;
    if (det.genres) item.genre = det.genres;
    item.cast = det.cast.map(c => c.name);
    return det;
  },

  async search(q){
    const d = await this.get("/search/multi", { query:q, language:"pt-BR", include_adult:"false", page:1 });
    return (d.results || [])
      .filter(r => r.media_type === "movie" || r.media_type === "tv")
      .map(r => this.mapItem(r, r.media_type, r.media_type === "movie" ? "Filmes" : "Séries"));
  },
};
function fmtRuntime(min){
  const h = Math.floor(min/60), m = min%60;
  return h ? `${h}h${m ? String(m).padStart(2,"0")+"min" : ""}` : `${m}min`;
}

window.TMDB = TMDB;
