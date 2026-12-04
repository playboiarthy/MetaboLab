(() => {
'use strict';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
const signe = n => { const r = Math.round(n); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0'); };
const LIB = { 'petit-dejeuner': 'Petit-déj', dejeuner: 'Déjeuner', diner: 'Dîner', autre: 'Autre' };
const ECART_DEFAUT = { maintien: 0, perte: -400, prise: 300, performance: 200 };

// ---------- Navigation : onglets et sous-écrans ----------
const ONGLETS = ['v-accueil', 'v-histo', 'v-guide', 'v-profil'];
function montrer(id) {
  document.querySelectorAll('.vue').forEach(v => { v.hidden = v.id !== id; });
  // Le menu n'apparaît que sur les 4 onglets ; les sous-écrans ont leur propre barre
  $('#onglets').hidden = !ONGLETS.includes(id);
  document.querySelectorAll('.onglet').forEach(b => b.classList.toggle('actif', b.dataset.onglet === id));
  window.scrollTo(0, 0);
}
function accueil() { renderAccueil(); montrer('v-accueil'); }
function ouvrirOnglet(id) {
  if (id === 'v-accueil') accueil();
  else if (id === 'v-histo') { renderHisto(); montrer('v-histo'); }
  else if (id === 'v-profil') ouvrirProfil();
  else montrer(id);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-onglet]');
  if (b) ouvrirOnglet(b.dataset.onglet);
});
document.querySelectorAll('[data-retour]').forEach(b => b.addEventListener('click', accueil));

let minuteur;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { t.hidden = true; }, 2600);
}

// ---------- Accueil ----------
// Jour affiché sur l'accueil (null = aujourd'hui, suit le passage à minuit)
let vu = null;
const jourVu = () => vu || Calc.aujourdhui();

function renderAccueil() {
  const today = Calc.aujourdhui();
  if (vu && vu >= today) vu = null;
  const auj = jourVu();
  const hier = Calc.decaler(today, -1);
  const [y, m, d] = auj.split('-');
  const jourSem = Calc.dateLongue(auj).slice(0, 3);
  $('#a-date').textContent = `Éch. ${jourSem} · ${d}·${m}·${y}`;
  const titre = auj === today ? "Aujourd'hui" : auj === hier ? 'Hier' : Calc.dateLongue(auj);
  $('#a-titre').textContent = titre[0].toUpperCase() + titre.slice(1);
  $('#b-apres').disabled = auj === today;
  const profil = Store.profil();
  const jour = Store.jour(auj);
  const ap = Calc.apports(jour);
  const dep = Calc.depense(jour);
  const obj = Calc.objectif(Store.jour(Calc.decaler(auj, -1)), profil);
  let h = auj === today ? '' : `<button class="revenir" data-action="aujourdhui">Revenir à aujourd'hui</button>`;

  if (!profil) h += `<button class="bandeau" data-onglet="v-profil"><b>Renseigne ton profil</b><span>Âge, taille, objectif : 30 secondes.</span></button>`;
  h += rappelSauvegarde();

  // Éprouvette : le liquide = apports, le pointillé = objectif
  const echelle = Math.max(600, Math.ceil(Math.max(obj ? obj.kcal * 1.2 : 2400, ap.kcal * 1.05) / 600) * 600);
  const pc = v => Math.min(100, 100 * v / echelle).toFixed(1) + '%';
  const exces = obj && ap.kcal > obj.kcal;
  const grad = [4, 3, 2, 1, 0].map(k => `<span>${fmt(echelle * k / 4)}</span>`).join('');
  let puce, note;
  if (!obj) { puce = `<span class="puce vide">Objectif inconnu</span>`; note = 'Il faut la dépense de la veille (ligne #GARMIN ou saisie).'; }
  else {
    puce = exces ? `<span class="puce exces">+${fmt(ap.kcal - obj.kcal)} au-dessus</span>` : `<span class="puce">Reste ${fmt(obj.kcal - ap.kcal)}</span>`;
    note = obj.ecart ? `Objectif = dépense de la veille ${fmt(obj.base)} ${signe(obj.ecart)}` : 'Objectif = dépense de la veille (maintien)';
  }
  h += `<section class="hero">
    <div class="eprouvette" aria-hidden="true">
      <div class="graduations">${grad}</div>
      <div class="tube"><div class="liquide${exces ? ' exces' : ''}" style="height:${pc(ap.kcal)}"></div>
        ${obj ? `<div class="trait-obj" style="bottom:${pc(obj.kcal)}"></div>` : ''}</div>
    </div>
    <div class="hero-texte">
      <div><p class="etiq">Apports · kcal</p><p class="chiffre">${fmt(ap.kcal)}</p>
        <p class="etiq" style="margin-top:6px">${obj ? `/ ${fmt(obj.kcal)} objectif` : '&nbsp;'}</p></div>
      ${puce}
      <p class="note">${esc(note)}</p>
    </div>
  </section>`;

  // Lectures : apport − dépense, et la dépense elle-même
  const sDep = dep ? ap.kcal - dep.totale : null;
  h += `<section class="lectures">
    <div class="lecture"><span class="etiq">Apport − dépense</span><b>${sDep === null ? '—' : signe(sDep)}</b>
      <small>${sDep === null ? 'dépense pas encore là' : sDep > 0 ? 'excédent' : 'déficit'}</small></div>
    <button class="lecture ${dep ? 'bleu' : 'vide'}" data-action="depense"><span class="etiq">Dépense · ${dep ? (dep.source === 'manuel' ? 'manuelle' : 'Garmin') : 'à saisir'}</span>
      <b>${dep ? fmt(dep.totale) : '+'}</b><small>${dep ? `repos ${fmt(dep.repos)} · actif ${fmt(dep.actives)}` : 'colle #GARMIN ou touche ici'}</small></button>
  </section>`;

  // Macros en règles graduées (repères : 120 g prot., 250 g gluc., 30 g fibres)
  const regle = (nom, v, ref) => `<div class="regle"><span>${nom}</span><div class="piste"><i style="width:${Math.min(100, 100 * v / ref).toFixed(0)}%"></i></div><span>${fmt(v)} g</span></div>`;
  h += `<section class="regles">${regle('PROT', ap.prot, 120)}${regle('GLUC', ap.gluc, 250)}${regle('FIB', ap.fib, 30)}
    ${ap.alcool >= 1 ? `<p class="etiq" style="color:var(--signal-texte)">dont alcool ${fmt(ap.alcool)} kcal</p>` : ''}</section>`;
  h += listeRepas(jour);

  $('#a-contenu').innerHTML = h;
}
// Repas du jour (« échantillons »), dans l'ordre de la journée
const TAG = { 'petit-dejeuner': 'P-DÉJ', dejeuner: 'DÉJ', diner: 'DÎN', autre: 'AUTRE' };
function listeRepas(jour) {
  const n = jour.repas.length;
  if (!n) return `<section class="echantillons"><p class="etiq">Échantillons · 0</p><p class="vide-ech">Aucun repas ce jour-là. Touche + pour en ajouter.</p></section>`;
  const ordre = r => Parse.TYPES.indexOf(r.repas);
  const tries = [...jour.repas].sort((a, b) => ordre(a) - ordre(b));
  return `<section class="echantillons"><p class="etiq">Échantillons · ${n}</p>${tries.map(r => {
    const p = Calc.portion(r);
    return `<button class="ech" data-action="repas" data-id="${esc(r.id)}">
      <span class="tag${p.alcool >= 1 ? ' signal' : ''}">${TAG[r.repas]}</span>
      <span class="titre"><b>${esc(r.titre)}</b><small>${r.pct !== 100 ? fmt(r.pct) + ' % · ' : ''}${p.prot + p.gluc + p.fib >= 0.5 ? `P ${fmt(p.prot)} · G ${fmt(p.gluc)} · F ${fmt(p.fib)}` : 'kcal seules'}</small></span>
      <span class="kc">${fmt(p.kcal)}</span></button>`;
  }).join('')}</section>`;
}

$('#a-contenu').addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const a = b.dataset.action;
  if (a === 'aujourdhui') { vu = null; renderAccueil(); window.scrollTo(0, 0); }
  else if (a === 'depense') ouvrirDepense();
  else if (a === 'sauver') sauvegarder();
  else if (a === 'repas') ouvrirFeuille(b.dataset.id);
});
$('#b-avant').addEventListener('click', () => { vu = Calc.decaler(jourVu(), -1); renderAccueil(); });
$('#b-apres').addEventListener('click', () => { vu = Calc.decaler(jourVu(), 1); renderAccueil(); });

// ---------- Ajouter : recette Claude ou nombre rapide ----------
const rapide = { kcal: '', repas: 'autre' };
function typeSelonHeure() {
  const h = new Date().getHours();
  return h < 11 ? 'petit-dejeuner' : h < 15 ? 'dejeuner' : h >= 18 ? 'diner' : 'autre';
}
function modeAjout(m) {
  $('#aj-claude').hidden = m !== 'claude';
  $('#aj-nombre').hidden = m !== 'nombre';
  document.querySelectorAll('#aj-mode button').forEach(b => b.classList.toggle('actif', b.dataset.m === m));
}
function majRapide() {
  $('#n-valeur').textContent = rapide.kcal ? Number(rapide.kcal).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0') : '0';
  document.querySelectorAll('#n-type button').forEach(b => b.classList.toggle('actif', b.dataset.v === rapide.repas));
}
function ouvrirAjout() {
  const date = jourVu();
  $('#aj-date').textContent = date === Calc.aujourdhui() ? "Pour aujourd'hui" : 'Pour le ' + Calc.dateLongue(date);
  rapide.kcal = ''; rapide.repas = date === Calc.aujourdhui() ? typeSelonHeure() : 'autre';
  ['#n-titre', '#n-prot', '#n-gluc', '#n-fib'].forEach(sel => { $(sel).value = ''; });
  majRapide();
  modeAjout('claude');
  montrer('v-ajout');
}
$('#b-ajouter').addEventListener('click', ouvrirAjout);
$('#aj-mode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) modeAjout(b.dataset.m); });
$('#n-type').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { rapide.repas = b.dataset.v; majRapide(); } });
$('#n-clavier').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.t === 'vider') rapide.kcal = '';
  else if (b.dataset.t === 'retour') rapide.kcal = rapide.kcal.slice(0, -1);
  else if (rapide.kcal.length < 4 && !(rapide.kcal === '' && b.textContent === '0')) rapide.kcal += b.textContent;
  majRapide();
});
$('#n-enregistrer').addEventListener('click', () => {
  const kcal = Number(rapide.kcal);
  if (!(kcal > 0)) { toast('Tape les kcal sur le pavé.'); return; }
  const g = sel => { const v = Parse.num($(sel).value); return v >= 0 ? v : 0; };
  const titre = $('#n-titre').value.trim() || 'Saisie rapide';
  const date = jourVu();
  try {
    Store.ajouterRepas(date, {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), repas: rapide.repas, titre, pct: 100,
      items: [{ nom: titre, qte: '', kcal, prot: g('#n-prot'), gluc: g('#n-gluc'), fib: g('#n-fib'), alcool: false }],
    });
  } catch { toast('Enregistrement impossible.'); return; }
  accueil();
  toast(`Enregistré : ${fmt(kcal)} kcal`);
});

// ---------- Guide : copier les instructions du projet Claude ----------
$('#g-copier').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#g-instructions').textContent); toast('Instructions copiées'); }
  catch { $('#g-instructions').closest('details').open = true; toast('Sélectionne le texte et copie-le'); }
});

// ---------- Historique ----------
let periode = '1M';
function renderHisto() {
  document.querySelectorAll('#h-periodes button').forEach(b => b.classList.toggle('actif', b.dataset.p === periode));
  $('#h-contenu').innerHTML = Histo.rendu(periode);
}
$('#h-periodes').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { periode = b.dataset.p; renderHisto(); } });

// ---------- Coller ----------
$('#b-coller').addEventListener('click', async () => {
  let texte;
  try {
    if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error();
    texte = await navigator.clipboard.readText();
  } catch {
    ouvrirSaisie('Presse-papiers inaccessible : colle ton texte ci-dessous.');
    return;
  }
  if (!texte || !texte.trim()) { ouvrirSaisie('Le presse-papiers est vide. Colle ton texte ci-dessous.'); return; }
  analyser(texte, false);
});
$('#b-main').addEventListener('click', () => ouvrirSaisie('Colle une ou plusieurs lignes #REPAS ou #GARMIN.'));

function ouvrirSaisie(msg, texte = '', erreurs = []) {
  $('#s-msg').textContent = msg;
  $('#s-texte').value = texte;
  afficherErreurs('#s-erreurs', erreurs);
  montrer('v-saisie');
}
$('#s-analyser').addEventListener('click', () => analyser($('#s-texte').value, true));

function afficherErreurs(sel, erreurs) {
  const ul = $(sel);
  ul.innerHTML = erreurs.map(e => `<li>${esc(e)}</li>`).join('');
  ul.hidden = !erreurs.length;
}

function analyser(texte, depuisSaisie) {
  const res = Parse.lire(texte, Calc.aujourdhui());
  if (!res.repas.length && !res.garmin.length) {
    const err = res.erreurs.length ? res.erreurs : ['Rien à lire.'];
    ouvrirSaisie(depuisSaisie ? 'Je n’ai rien pu lire. Vérifie le texte.' : 'Le presse-papiers ne contient pas de ligne lisible.', texte, err);
    return;
  }
  ouvrirApercu(res);
}

// ---------- Aperçu ----------
let apercu = []; // [{ type: 'repas'|'garmin', d, id?, origDate? }] ; id = modification d'un repas existant

function ouvrirApercu(res, titre = 'Aperçu', entrees = null) {
  apercu = entrees || [...res.repas.map(d => ({ type: 'repas', d })), ...res.garmin.map(d => ({ type: 'garmin', d }))];
  $('#p-titre').textContent = titre;
  afficherErreurs('#p-erreurs', res.erreurs.map(e => 'Ignoré : ' + e));
  renderApercu();
  montrer('v-apercu');
}

function renderApercu() {
  $('#p-liste').innerHTML = apercu.map((e, i) => e.type === 'repas' ? carteRepas(e.d, i) : carteGarmin(e.d, i)).join('');
  apercu.forEach((_, i) => majCarte(i));
  const n = apercu.length;
  $('#p-enregistrer').disabled = !n;
  $('#p-enregistrer').textContent = n > 1 ? `Enregistrer (${n})` : 'Enregistrer';
}

function carteRepas(d, i) {
  const t = Calc.totalItems(d.items);
  return `<article class="carte" data-i="${i}">
    <div class="ligne-titre"><span class="tag">REPAS</span><h3>${esc(d.titre)}</h3>
      <button class="x" data-action="retirer" aria-label="Retirer">×</button></div>
    <div class="segments">${Parse.TYPES.map(k => `<button data-action="type" data-v="${k}" class="${d.repas === k ? 'actif' : ''}">${TAG[k]}</button>`).join('')}</div>
    <p class="etiq">Recette entière ${fmt(t.kcal)} kcal · P ${fmt(t.prot)} · G ${fmt(t.gluc)} · F ${fmt(t.fib)}</p>
    <div class="pct"><button data-action="moins" aria-label="Moins 5 %">−</button>
      <input type="number" inputmode="decimal" data-champ="pct" value="${d.pct}" aria-label="Ma part en pourcentage">
      <b>%</b><button data-action="plus" aria-label="Plus 5 %">+</button></div>
    <div class="rapides">${[25, 33, 50, 60, 75, 100].map(p => `<button data-action="pct" data-v="${p}">${p}</button>`).join('')}</div>
    <div class="jauge-pct"><i data-sortie="jauge"></i></div>
    <div class="portion"><span>Ta portion</span><b data-sortie="portion"></b></div>
    <label class="champ"><span>Date</span><input type="date" data-champ="date" value="${d.date}"></label>
    <p class="avert" data-sortie="avert"></p>
    <details><summary>${d.items.length} ingrédient${d.items.length > 1 ? 's' : ''} · recette entière</summary>
      <ul class="items">${d.items.map(it => `<li><span>${esc(it.nom)}${it.alcool ? ' · alcool' : ''}<small>${esc(it.qte)}</small></span><b>${fmt(it.kcal)}</b></li>`).join('')}</ul>
    </details>
  </article>`;
}

function carteGarmin(d, i) {
  return `<article class="carte" data-i="${i}">
    <div class="ligne-titre"><span class="tag" style="background:var(--elec);border-color:var(--elec);color:#fff">GARMIN</span><h3>Dépense</h3>
      <button class="x" data-action="retirer" aria-label="Retirer">×</button></div>
    <label class="champ"><span>Date</span><input type="date" data-champ="date" value="${d.date}"></label>
    <div class="deux-col">
      <label class="champ"><span>Au repos</span><input type="number" inputmode="numeric" data-champ="repos" value="${d.repos}"></label>
      <label class="champ"><span>Active</span><input type="number" inputmode="numeric" data-champ="actives" value="${d.actives}"></label>
    </div>
    <div class="portion bleu"><span>Total</span><b data-sortie="portion"></b></div>
    <p class="avert" data-sortie="avert"></p>
  </article>`;
}

// Recalcule une carte sans la redessiner (garde le focus du clavier)
function majCarte(i) {
  const e = apercu[i], d = e.d;
  const carte = $(`#p-liste [data-i="${i}"]`);
  const avert = [...d.avert];
  const jour = Calc.dateValide(d.date) ? Store.jour(d.date) : null;
  if (e.type === 'repas') {
    const ok = d.pct > 0 && d.pct <= 500;
    carte.querySelector('[data-champ="pct"]').classList.toggle('faux', !ok);
    carte.querySelector('[data-sortie="portion"]').textContent = ok ? `${fmt(Calc.portion(d).kcal)} kcal` : '1 à 500 %';
    carte.querySelector('[data-sortie="jauge"]').style.width = (ok ? Math.min(100, d.pct) : 0) + '%';
    const kcal = Math.round(Calc.totalItems(d.items).kcal);
    if (jour && jour.repas.some(r => r.id !== e.id && r.titre === d.titre && Math.round(Calc.totalItems(r.items).kcal) === kcal))
      avert.push('Un repas identique est déjà enregistré ce jour-là.');
  } else {
    const ok = d.repos >= 0 && d.actives >= 0;
    carte.querySelector('[data-sortie="portion"]').textContent = ok ? `${fmt(d.repos + d.actives)} kcal` : 'invalide';
    if (jour && jour.depense) avert.push(`Remplacera la dépense déjà enregistrée (${fmt(jour.depense.actives + jour.depense.repos)} kcal).`);
  }
  carte.querySelector('[data-champ="date"]').classList.toggle('faux', !jour);
  carte.querySelector('[data-sortie="avert"]').textContent = avert.join(' · ');
}

$('#p-liste').addEventListener('click', ev => {
  const b = ev.target.closest('[data-action]');
  if (!b) return;
  const carte = b.closest('[data-i]'), i = Number(carte.dataset.i), d = apercu[i].d;
  const champPct = carte.querySelector('[data-champ="pct"]');
  const setPct = v => { d.pct = Math.max(1, Math.min(500, Math.round(v))); champPct.value = d.pct; };
  switch (b.dataset.action) {
    case 'retirer': apercu.splice(i, 1); renderApercu(); return;
    case 'type':
      d.repas = b.dataset.v;
      carte.querySelectorAll('[data-action="type"]').forEach(x => x.classList.toggle('actif', x === b));
      return;
    case 'moins': setPct((d.pct > 0 ? d.pct : 100) - 5); break;
    case 'plus': setPct((d.pct > 0 ? d.pct : 0) + 5); break;
    case 'pct': setPct(Number(b.dataset.v)); break;
  }
  majCarte(i);
});

$('#p-liste').addEventListener('input', ev => {
  const c = ev.target.dataset.champ;
  if (!c) return;
  const i = Number(ev.target.closest('[data-i]').dataset.i), d = apercu[i].d;
  if (c === 'date') d.date = ev.target.value;
  else d[c] = Parse.num(ev.target.value);
  majCarte(i);
});

$('#p-enregistrer').addEventListener('click', () => {
  const invalide = apercu.some(({ type, d }) => !Calc.dateValide(d.date) ||
    (type === 'repas' ? !(d.pct > 0 && d.pct <= 500) : !(d.repos >= 0 && d.actives >= 0)));
  if (invalide) { toast('Corrige les champs en rouge.'); return; }
  let nR = 0, nG = 0, jourAffiche = vu;
  try {
    for (const e of apercu) {
      const { type, d } = e;
      if (type === 'repas') {
        const r = { id: e.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7), repas: d.repas, titre: d.titre, pct: d.pct, items: d.items };
        if (e.id) Store.remplacerRepas(e.origDate, r, d.date);
        else Store.ajouterRepas(d.date, r);
        if (!nR) jourAffiche = d.date;
        nR++;
      } else {
        Store.setDepense(d.date, { actives: Math.round(d.actives), repos: Math.round(d.repos), source: 'garmin' });
        nG++;
      }
    }
  } catch {
    toast('Enregistrement impossible (stockage plein ?).');
    return;
  }
  const morceaux = [];
  if (nR) morceaux.push(`${nR} repas`);
  if (nG) morceaux.push(`${nG} dépense${nG > 1 ? 's' : ''}`);
  vu = jourAffiche; // l'accueil montre le jour du repas enregistré
  accueil();
  toast(`Enregistré : ${morceaux.join(' et ')}`);
});

// ---------- Actions sur un repas : modifier, dupliquer, supprimer ----------
let repasChoisi = null;

function ouvrirFeuille(id) {
  const r = Store.jour(jourVu()).repas.find(x => x.id === id);
  if (!r) return;
  repasChoisi = { r, date: jourVu() };
  $('#f-titre').textContent = r.titre;
  $('#f-detail').textContent = `${LIB[r.repas]} · ${fmt(r.pct)} % · ${fmt(Calc.portion(r).kcal)} kcal`;
  $('#feuille').hidden = false;
}
const fermerFeuille = () => { $('#feuille').hidden = true; };

$('#feuille').addEventListener('click', ev => {
  if (ev.target.id === 'feuille') return fermerFeuille();
  const b = ev.target.closest('[data-f]');
  if (!b || !repasChoisi) return;
  const { r, date } = repasChoisi;
  // Copie indépendante pour que l'aperçu ne touche pas aux données avant « Enregistrer »
  const copie = d => ({ repas: r.repas, titre: r.titre, pct: r.pct, items: JSON.parse(JSON.stringify(r.items)), avert: [], date: d });
  switch (b.dataset.f) {
    case 'fermer': break;
    case 'modifier':
      ouvrirApercu({ erreurs: [] }, 'Modifier', [{ type: 'repas', d: copie(date), id: r.id, origDate: date }]);
      break;
    case 'dupliquer':
      ouvrirApercu({ erreurs: [] }, 'Dupliquer', [{ type: 'repas', d: copie(Calc.aujourdhui()) }]);
      break;
    case 'supprimer':
      if (!confirm(`Supprimer « ${r.titre} » ?`)) return;
      Store.supprimerRepas(date, r.id);
      renderAccueil();
      toast('Repas supprimé');
      break;
  }
  fermerFeuille();
});

// ---------- Dépense saisie à la main (secours) ----------
function ouvrirDepense() {
  const date = jourVu(), dep = Store.jour(date).depense;
  $('#d-date').textContent = Calc.dateLongue(date) + ' ' + date.slice(0, 4);
  $('#d-repos').value = dep ? dep.repos : '';
  $('#d-actives').value = dep ? dep.actives : '';
  $('#d-avert').textContent = dep && dep.source === 'garmin' ? 'Cette dépense vient de Garmin, qui fait foi. Ne la remplace que si elle est fausse.' : '';
  $('#d-effacer').hidden = !dep;
  document.querySelectorAll('#v-depense input').forEach(x => x.classList.remove('faux'));
  montrer('v-depense');
}

$('#d-enregistrer').addEventListener('click', () => {
  const val = sel => {
    const champ = $(sel), v = Parse.num(champ.value), ok = v >= 0 && v <= 10000;
    champ.classList.toggle('faux', !ok);
    return ok ? Math.round(v) : null;
  };
  const repos = val('#d-repos'), actives = val('#d-actives');
  if (repos === null || actives === null) { toast('Corrige les champs en rouge.'); return; }
  try { Store.setDepense(jourVu(), { actives, repos, source: 'manuel' }); } catch { toast('Enregistrement impossible.'); return; }
  accueil();
  toast('Dépense enregistrée');
});

$('#d-effacer').addEventListener('click', () => {
  if (!confirm('Effacer la dépense de ce jour ?')) return;
  Store.setDepense(jourVu(), null);
  accueil();
  toast('Dépense effacée');
});

// ---------- Profil ----------
const form = $('#f-profil');
let brouillon = {};

function setSegment(groupe, v) {
  brouillon[groupe] = v;
  form.querySelectorAll(`[data-groupe="${groupe}"] button`).forEach(b => b.classList.toggle('actif', b.dataset.v === v));
  if (groupe === 'objectif') $('#champ-ecart').hidden = v === 'maintien';
}

function ouvrirProfil() {
  const p = Store.profil() || { sexe: '', age: '', taille: '', poids: '', activite: 'modere', objectif: 'maintien', ecart: 0 };
  brouillon = {};
  setSegment('sexe', p.sexe);
  setSegment('objectif', p.objectif);
  for (const k of ['age', 'taille', 'poids', 'activite', 'ecart']) form.elements[k].value = p[k] ?? '';
  form.querySelectorAll('input').forEach(x => x.classList.remove('faux'));
  majInfoSauvegarde();
  montrer('v-profil');
}

form.addEventListener('click', e => {
  const b = e.target.closest('[data-groupe] button');
  if (!b) return;
  const groupe = b.parentElement.dataset.groupe;
  if (groupe === 'objectif') {
    // Propose un écart par défaut si l'actuel correspond à l'ancien défaut
    const actuel = Parse.num(form.elements.ecart.value);
    if (Number.isNaN(actuel) || actuel === ECART_DEFAUT[brouillon.objectif]) form.elements.ecart.value = ECART_DEFAUT[b.dataset.v];
  }
  setSegment(groupe, b.dataset.v);
});

$('#pr-enregistrer').addEventListener('click', () => {
  const lire = (k, min, max, obligatoire) => {
    const champ = form.elements[k], v = Parse.num(champ.value);
    const ok = champ.value === '' ? !obligatoire : v >= min && v <= max;
    champ.classList.toggle('faux', !ok);
    return ok ? (champ.value === '' ? null : v) : undefined;
  };
  const p = {
    age: lire('age', 10, 110, true),
    sexe: brouillon.sexe,
    taille: lire('taille', 100, 250, true),
    poids: lire('poids', 30, 300, false),
    activite: form.elements.activite.value,
    objectif: brouillon.objectif || 'maintien',
    ecart: brouillon.objectif === 'maintien' ? 0 : (lire('ecart', -2000, 2000, false) ?? 0),
  };
  if (!p.sexe) { toast('Choisis le sexe.'); return; }
  if ([p.age, p.taille, p.poids, p.ecart].includes(undefined)) { toast('Corrige les champs en rouge.'); return; }
  try { Store.setProfil(p); } catch { toast('Enregistrement impossible.'); return; }
  accueil();
  toast('Profil enregistré');
});

// ---------- Sauvegarde et restauration (fichier JSON) ----------
function majInfoSauvegarde() {
  const d = Store.tout().derniereSauvegarde;
  $('#sv-info').textContent = d
    ? `Dernière sauvegarde : ${new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`
    : 'Aucune sauvegarde pour l’instant.';
}

async function sauvegarder() {
  const nom = `metabolab-sauvegarde-${Calc.aujourdhui()}.json`;
  const blob = new Blob([JSON.stringify(Store.tout(), null, 1)], { type: 'application/json' });
  const fichier = new File([blob], nom, { type: 'application/json' });
  try {
    // Sur iPhone : feuille de partage (« Enregistrer dans Fichiers », AirDrop, mail…)
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [fichier] })) {
      await navigator.share({ files: [fichier], title: nom });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = nom;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return; // partage annulé
    toast('Sauvegarde impossible.');
    return;
  }
  Store.noterSauvegarde();
  majInfoSauvegarde();
  if (!$('#v-accueil').hidden) renderAccueil();
  toast('Sauvegarde créée');
}
$('#b-sauver').addEventListener('click', sauvegarder);

// Rappel visible (pas de notification) si la dernière sauvegarde a plus de 7 jours
function rappelSauvegarde() {
  const d = Store.tout();
  const nbRepas = Object.values(d.jours).reduce((n, j) => n + j.repas.length, 0);
  if (nbRepas < 3) return '';
  const age = d.derniereSauvegarde ? Math.floor((Date.now() - new Date(d.derniereSauvegarde)) / 864e5) : null;
  if (age !== null && age < 7) return '';
  return `<button class="bandeau signal" data-action="sauver"><b>${age === null ? 'Aucune sauvegarde' : `Dernière sauvegarde il y a ${age} jours`}</b><span>Touche ici pour copier ton historique dans Fichiers.</span></button>`;
}

$('#b-restaurer').addEventListener('click', () => { $('#f-restaurer').value = ''; $('#f-restaurer').click(); });
$('#f-restaurer').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  let obj;
  try { obj = JSON.parse(await f.text()); } catch { toast('Fichier illisible.'); return; }
  if (!obj || obj.v !== 1 || !obj.jours || typeof obj.jours !== 'object') { toast('Ce fichier n\u2019est pas une sauvegarde de l\u2019appli.'); return; }
  const jours = Object.values(obj.jours);
  const nRepas = jours.reduce((n, j) => n + (j && Array.isArray(j.repas) ? j.repas.length : 0), 0);
  if (!confirm(`Remplacer toutes tes données actuelles par cette sauvegarde (${nRepas} repas sur ${jours.length} jour${jours.length > 1 ? 's' : ''}) ?`)) return;
  try { Store.remplacerTout(obj); } catch (e) { toast(e.message || 'Restauration impossible.'); return; }
  vu = null;
  accueil();
  toast('Données restaurées');
});

// ---------- Démarrage ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* l'appli marche quand même, sans hors connexion */ });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (!$('#v-accueil').hidden) renderAccueil();
  else if (!$('#v-histo').hidden) renderHisto();
});
accueil();
})();
