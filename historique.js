// Historique : courbe « dépense − apport » sur 7 jours, 1, 3, 6 mois ou 1 an.
// Un jour compte seulement s'il a une dépense ET au moins un repas (sinon il n'est pas mesuré).
const Histo = (() => {
  const PERIODES = {
    '7J': { jours: 7, grain: 'jour', nom: '7 jours' },
    '1M': { jours: 30, grain: 'jour', nom: '30 jours' },
    '3M': { jours: 91, grain: 'semaine', nom: '3 mois' },
    '6M': { jours: 182, grain: 'semaine', nom: '6 mois' },
    '1A': { jours: 365, grain: 'mois', nom: '1 an' },
  };
  const fmt = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
  const signe = n => { const r = Math.round(n); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0'); };
  const courte = s => { const [y, m, d] = s.split('-'); return `${d}·${m}${y === Calc.aujourdhui().slice(0, 4) ? '' : '·' + y.slice(2)}`; };

  // Mesures quotidiennes de la période, du plus ancien au plus récent
  function mesures(per, auj) {
    const jours = Store.tout().jours, out = [];
    for (let k = PERIODES[per].jours - 1; k >= 0; k--) {
      const date = Calc.decaler(auj, -k), j = jours[date];
      const dep = j ? Calc.depense(j) : null;
      const ok = !!(dep && j.repas.length);
      out.push({ date, dep: dep ? dep.totale : null, app: ok ? Calc.apports(j).kcal : null, v: ok ? dep.totale - Calc.apports(j).kcal : null });
    }
    return out;
  }

  // Regroupe en points : jour, semaine (7 jours glissants) ou mois civil
  function points(per, m) {
    const g = PERIODES[per].grain, groupes = [];
    if (g === 'jour') m.forEach(x => groupes.push([x]));
    else if (g === 'semaine') for (let debut = 0; debut < m.length; debut += 7) groupes.push(m.slice(debut, debut + 7)); // 91 et 182 jours = semaines pleines
    else {
      const parMois = new Map();
      m.forEach(x => { const k = x.date.slice(0, 7); if (!parMois.has(k)) parMois.set(k, []); parMois.get(k).push(x); });
      parMois.forEach(v => groupes.push(v));
    }
    return groupes.map(gr => {
      const ok = gr.filter(x => x.v !== null);
      return { date: gr[0].date, v: ok.length ? ok.reduce((a, x) => a + x.v, 0) / ok.length : null };
    });
  }

  function courbe(pts) {
    const W = 350, haut = 16, bas = 214, n = pts.length;
    const vals = pts.filter(p => p.v !== null).map(p => Math.abs(p.v));
    const max = Math.max(150, ...vals) * 1.15;
    const zero = (haut + bas) / 2;
    const X = i => n === 1 ? W / 2 : 8 + i * (W - 16) / (n - 1);
    const Y = v => zero - v / max * (zero - haut);
    // Segments continus (une absence de mesure coupe la courbe)
    const segs = []; let cur = [];
    pts.forEach((p, i) => { if (p.v === null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([X(i), Y(p.v)]); });
    if (cur.length) segs.push(cur);
    const f = n => n.toFixed(1);
    let aires = '', lignes = '', ronds = '';
    segs.forEach(s => {
      const l = 'M' + s.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L');
      if (s.length > 1) {
        aires += `${l} L${f(s[s.length - 1][0])} ${zero} L${f(s[0][0])} ${zero} Z `;
        lignes += l + ' ';
      }
      if (s.length === 1 || n <= 31) s.forEach(([x, y]) => { ronds += `<circle cx="${f(x)}" cy="${f(y)}" r="${n <= 7 ? 4.5 : 2.5}" fill="#0C0D0E"/>`; });
    });
    const graduation = v => `<text x="${W - 2}" y="${f(Y(v) - 4)}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="9" fill="#52574F" stroke="#F3F4EF" stroke-width="3" paint-order="stroke">${signe(v)}</text>`;
    const pas = max > 1500 ? 1000 : max > 700 ? 500 : 200;
    const reperes = [pas, -pas].filter(v => Math.abs(v) < max * .95);
    return `<svg viewBox="0 0 ${W} 230" role="img" aria-label="Courbe dépense moins apport">
      <defs><clipPath id="c-haut"><rect x="0" y="0" width="${W}" height="${zero}"/></clipPath>
      <clipPath id="c-bas"><rect x="0" y="${zero}" width="${W}" height="${230 - zero}"/></clipPath></defs>
      ${reperes.map(v => `<line x1="0" x2="${W}" y1="${f(Y(v))}" y2="${f(Y(v))}" stroke="#D3D6CC" stroke-dasharray="3 4"/>`).join('')}
      <path d="${aires}" fill="#C6FF1A" clip-path="url(#c-haut)"/>
      <path d="${aires}" fill="#FF2E7E" clip-path="url(#c-bas)"/>
      <line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="#0C0D0E" stroke-width="1.5"/>
      <path d="${lignes}" fill="none" stroke="#0C0D0E" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${ronds}
      ${reperes.map(graduation).join('')}
    </svg>`;
  }

  function rendu(per) {
    const auj = Calc.aujourdhui(), m = mesures(per, auj), P = PERIODES[per];
    const ok = m.filter(x => x.v !== null);
    const avecDep = m.filter(x => x.dep !== null);
    const depMoy = avecDep.length ? avecDep.reduce((a, x) => a + x.dep, 0) / avecDep.length : null;
    if (!ok.length) {
      return `<div class="carte"><p class="etiq">Pas encore de mesure · ${P.nom}</p>
        <p class="sous">Un jour apparaît ici dès qu'il a une dépense (ligne #GARMIN ou saisie à la main) et au moins un repas.</p></div>
        ${depMoy !== null ? `<div class="stats"><div class="stat"><p class="etiq">Dépense moy.</p><b style="color:var(--elec)">${fmt(depMoy)}</b></div></div>` : ''}`;
    }
    const cumul = ok.reduce((a, x) => a + x.v, 0);
    const moy = cumul / ok.length;
    const kg = cumul / 7700;
    const appMoy = ok.reduce((a, x) => a + x.app, 0) / ok.length;
    const exces = ok.filter(x => x.v < 0).length;
    const grainTxt = { jour: 'un point par jour', semaine: 'un point par semaine (moyenne)', mois: 'un point par mois (moyenne)' }[P.grain];
    return `
      <section class="hero-histo">
        <div><p class="etiq">Moyenne · ${P.nom}</p><p class="chiffre">${signe(moy)}</p></div>
        <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          <span class="puce ${kg < 0 ? 'exces' : ''}">≈ ${kg > 0 ? '−' : '+'}${Math.abs(kg).toFixed(1).replace('.', ',')} kg</span>
          <p class="etiq">Cumul ${signe(cumul)} kcal</p>
        </div>
      </section>
      <figure class="graph" style="margin:0">${courbe(points(per, m))}
        <figcaption><span>${courte(m[0].date)}</span><span>Au-dessus : déficit · dessous : excès</span><span>Auj.</span></figcaption>
      </figure>
      <div class="stats">
        <div class="stat"><p class="etiq">Dépense moy.</p><b style="color:var(--elec)">${fmt(depMoy)}</b></div>
        <div class="stat"><p class="etiq">Apport moy.</p><b>${fmt(appMoy)}</b></div>
        <div class="stat"><p class="etiq">Jours en excès</p><b style="color:var(--signal-texte)">${exces}</b></div>
      </div>
      <p class="etiq gris">${ok.length} jour${ok.length > 1 ? 's' : ''} mesuré${ok.length > 1 ? 's' : ''} sur ${P.jours} · ${grainTxt}</p>`;
  }

  return { rendu, PERIODES };
})();
