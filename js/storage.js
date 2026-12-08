/* PLAYTV — armazenamento local (carregado antes dos demais módulos) */
"use strict";
const LS = {
  get(k, d){ try{ const v = localStorage.getItem("playtv_"+k); return v==null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ v==null ? localStorage.removeItem("playtv_"+k) : localStorage.setItem("playtv_"+k, JSON.stringify(v)); }catch(e){} }
};
