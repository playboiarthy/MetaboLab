// Lecture des lignes collées : #REPAS {...} et #GARMIN {...}, plusieurs par saisie.
const Parse = (() => {
  const TYPES = ['petit-dejeuner', 'dejeuner', 'diner', 'autre'];

  // Accepte 12, "12" ou "12,5"
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (typeof v === 'string' && v.trim() !== '') return Number(v.trim().replace(',', '.'));
    return NaN;
  }

  // Guillemets typographiques (clavier iPhone, notes…) remis en guillemets droits
  const nettoyer = s => s
    .replace(/[“”„«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[  ]/g, ' ');

  function json(brut) {
    const a = brut.indexOf('{'), b = brut.lastIndexOf('}');
    if (a < 0 || b < a) return null;
    const s = brut.slice(a, b + 1);
    for (const essai of [s, nettoyer(s)]) {
      try {
        const o = JSON.parse(essai);
        if (o && typeof o === 'object' && !Array.isArray(o)) return o;
      } catch { /* essai suivant */ }
    }
    return null;
  }

  function lireDate(o, auj, avert, absente) {
    if (o.date === undefined || o.date === null || o.date === '') { if (absente) avert.push(absente); return auj; }
    if (Calc.dateValide(o.date)) return o.date;
    avert.push(`date « ${o.date} » invalide : aujourd'hui retenu`);
    return auj;
  }

  function repas(o, auj) {
    const avert = [];
    if (o.v !== undefined && o.v !== 1) avert.push(`version ${o.v} inconnue, lue comme v1`);
    if (!Array.isArray(o.items) || !o.items.length) throw new Error('aucun aliment (items).');
    const items = o.items.map((it, k) => {
      if (!it || typeof it !== 'object') throw new Error(`aliment ${k + 1} illisible.`);
      const nom = String(it.nom || `Aliment ${k + 1}`).trim();
      const kcal = num(it.kcal);
      if (!(kcal >= 0)) throw new Error(`calories manquantes pour « ${nom} ».`);
      const val = c => { const x = num(it[c]); return x >= 0 ? x : 0; };
      return { nom, qte: it.qte != null ? String(it.qte) : '', kcal, prot: val('prot'), gluc: val('gluc'), fib: val('fib'), alcool: it.alcool === true };
    });
    let pct = o.pct === undefined || o.pct === null ? 100 : num(o.pct);
    if (!(pct > 0 && pct <= 500)) { avert.push('pourcentage invalide : 100 % retenu'); pct = 100; }
    let type = o.repas;
    if (!TYPES.includes(type)) {
      if (type) avert.push(`repas « ${type} » inconnu : « autre » retenu`);
      type = 'autre';
    }
    const titre = String(o.titre || '').trim() || items.slice(0, 2).map(i => i.nom).join(', ');
    return { repas: type, titre, pct, date: lireDate(o, auj, avert), items, avert };
  }

  function garmin(o, auj) {
    const avert = [];
    const actives = num(o.actives), repos = num(o.repos);
    if (!(actives >= 0)) throw new Error('calories actives manquantes.');
    if (!(repos >= 0)) throw new Error('calories au repos manquantes.');
    if (repos > 4500 || actives > 8000) avert.push('valeur inhabituelle, vérifie');
    const date = lireDate(o, auj, avert, "date absente : aujourd'hui retenu");
    return { date, actives: Math.round(actives), repos: Math.round(repos), avert };
  }

  function lire(texte, auj) {
    const res = { repas: [], garmin: [], erreurs: [] };
    const marques = [...texte.matchAll(/#(REPAS|GARMIN)\b/gi)];
    if (!marques.length) {
      if (texte.trim()) res.erreurs.push('Aucune ligne #REPAS ou #GARMIN trouvée.');
      return res;
    }
    const compte = { REPAS: 0, GARMIN: 0 };
    marques.forEach((m, i) => {
      const type = m[1].toUpperCase();
      const n = ++compte[type];
      const fin = i + 1 < marques.length ? marques[i + 1].index : texte.length;
      const obj = json(texte.slice(m.index + m[0].length, fin));
      if (!obj) { res.erreurs.push(`#${type} n° ${n} : texte illisible (JSON).`); return; }
      try {
        if (type === 'REPAS') res.repas.push(repas(obj, auj));
        else res.garmin.push(garmin(obj, auj));
      } catch (e) { res.erreurs.push(`#${type} n° ${n} : ${e.message}`); }
    });
    return res;
  }

  return { lire, num, TYPES };
})();
