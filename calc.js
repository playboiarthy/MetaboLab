// Calculs : dates, totaux (items × pct), dépense, objectif du jour.
const Calc = (() => {
  const zero = () => ({ kcal: 0, prot: 0, gluc: 0, fib: 0, alcool: 0 });

  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const versDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  function dateValide(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    return ymd(versDate(s)) === s;
  }

  function totalItems(items) {
    return items.reduce((t, i) => {
      t.kcal += i.kcal; t.prot += i.prot; t.gluc += i.gluc; t.fib += i.fib;
      if (i.alcool) t.alcool += i.kcal;
      return t;
    }, zero());
  }

  // Portion mangée = recette entière × pct ÷ 100
  function portion(r) {
    const t = totalItems(r.items), f = r.pct / 100;
    for (const k in t) t[k] *= f;
    return t;
  }

  function apports(jour) {
    return jour.repas.map(portion).reduce((a, p) => { for (const k in a) a[k] += p[k]; return a; }, zero());
  }

  function depense(jour) {
    const d = jour.depense;
    return d ? { ...d, totale: d.actives + d.repos } : null;
  }

  // Objectif de J = dépense totale de J-1 (+ écart si l'objectif n'est pas le maintien)
  function objectif(jourVeille, profil) {
    const dv = depense(jourVeille);
    if (!dv) return null;
    const ecart = profil && profil.objectif !== 'maintien' ? (Number(profil.ecart) || 0) : 0;
    return { kcal: dv.totale + ecart, base: dv.totale, ecart };
  }

  return {
    ymd, dateValide, totalItems, portion, apports, depense, objectif,
    aujourdhui: () => ymd(new Date()),
    decaler: (s, n) => { const d = versDate(s); d.setDate(d.getDate() + n); return ymd(d); },
    dateLongue: s => versDate(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
  };
})();
