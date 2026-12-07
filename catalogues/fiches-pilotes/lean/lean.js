(async () => {
  const byId = id => document.getElementById(id);
  const ref = new URLSearchParams(location.search).get('reference');
  if (!ref) {
    location.replace('../?catalogue=lean');
    return;
  }
  if (!/^\d+$/.test(ref)) {
    byId('message').textContent = 'Référence introuvable.';
    return;
  }
  try {
    const response = await fetch('data/' + Math.floor(Number(ref) / 200) + '.json');
    if (!response.ok && response.status !== 404) throw new Error('Fiche indisponible');
    const product = response.ok ? (await response.json())[ref] : null;
    if (!product) {
      byId('message').textContent = 'Référence introuvable.';
      return;
    }
    document.title = product.name + ' | CORVIANE';
    byId('nom').textContent = product.name;
    byId('reference').textContent = 'Réf. ' + product.sku;
    byId('categorie').textContent = product.category;
    const rayon = product.category.split(' / ')[0];
    const query = rayon === 'Jeux et jouets' ? {catalogue:'lean'} : {rayon};
    for (const link of document.querySelectorAll('[data-return-catalogue]')) {
      link.href = '../?' + new URLSearchParams(query);
    }
    const stock = product.variants.map(variant=>variant.stock).filter(quantity=>quantity !== null);
    byId('stock').textContent = !stock.length ? 'Disponibilité à confirmer' :
      stock.some(quantity=>quantity>0) ? 'En stock selon le dernier relevé fournisseur' : 'Épuisé selon le dernier relevé fournisseur';
    const description = byId('description');
    description.lang = {fre:'fr',eng:'en',ger:'de',pol:'pl'}[product.language] || 'fr';
    description.textContent = product.description || 'Description indisponible chez le fournisseur.';
    const specs = product.age
      ? [['Âge recommandé', product.age[1]], ...product.specs.filter(([label])=>!['wiek','wiek dziecka','age','âge'].includes(label.toLowerCase()))]
      : product.specs;
    for (const [label,value] of specs) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      byId('caracteristiques').append(term,detail);
    }
    byId('specifications').hidden = !specs.length;
    window.corvianePilotPresentation.gallery(byId('photos'),product.photos,product.name);
    byId('message').hidden = true;
    byId('fiche').hidden = false;
  } catch {
    byId('message').textContent = 'La fiche est temporairement indisponible.';
  }
})();
