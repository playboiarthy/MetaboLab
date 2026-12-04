// Seul fichier qui touche à localStorage : pour changer de stockage, on ne modifie que lui.
const Store = (() => {
  const CLE = 'calories.v1'; // ancien nom de l'appli : ne pas renommer, sinon les données existantes seraient perdues
  const vide = () => ({ v: 1, profil: null, jours: {} });
  let data = null;

  function charger() {
    if (data) return data;
    try { data = JSON.parse(localStorage.getItem(CLE)) || vide(); }
    catch { data = vide(); }
    if (!data.jours || typeof data.jours !== 'object') data.jours = {};
    return data;
  }

  function ecrire() { localStorage.setItem(CLE, JSON.stringify(data)); }

  function jour(date, creer) {
    const d = charger();
    if (!d.jours[date] && creer) d.jours[date] = { repas: [], depense: null };
    return d.jours[date] || { repas: [], depense: null };
  }

  return {
    profil: () => charger().profil,
    setProfil(p) { charger().profil = p; ecrire(); },
    jour: date => jour(date, false),
    ajouterRepas(date, r) { jour(date, true).repas.push(r); ecrire(); },
    setDepense(date, dep) { jour(date, true).depense = dep; ecrire(); },
    supprimerRepas(date, id) {
      const j = jour(date, true);
      j.repas = j.repas.filter(r => r.id !== id);
      ecrire();
    },
    // Remplace un repas (même id), éventuellement déplacé vers une autre date
    remplacerRepas(ancienneDate, r, nouvelleDate) {
      const a = jour(ancienneDate, true), k = a.repas.findIndex(x => x.id === r.id);
      if (ancienneDate === nouvelleDate && k >= 0) a.repas[k] = r;
      else { if (k >= 0) a.repas.splice(k, 1); jour(nouvelleDate, true).repas.push(r); }
      ecrire();
    },
    tout: () => charger(),
    // Restauration : remplace toutes les données après vérification de la forme
    remplacerTout(obj) {
      if (!obj || obj.v !== 1 || typeof obj.jours !== 'object' || Array.isArray(obj.jours)) throw new Error('Ce fichier n’est pas une sauvegarde de l’appli.');
      for (const [date, j] of Object.entries(obj.jours)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !j || !Array.isArray(j.repas)) throw new Error(`Jour ${date} illisible.`);
        for (const r of j.repas) if (!r || !r.id || !Array.isArray(r.items)) throw new Error(`Repas illisible le ${date}.`);
      }
      const avant = data;
      data = { v: 1, profil: obj.profil || null, jours: obj.jours, derniereSauvegarde: obj.derniereSauvegarde || null };
      try { ecrire(); } catch (e) { data = avant; throw e; }
    },
    noterSauvegarde() { charger().derniereSauvegarde = new Date().toISOString(); ecrire(); },
  };
})();
