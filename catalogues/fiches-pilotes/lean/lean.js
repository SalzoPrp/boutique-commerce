(async () => {
  const byId = id => document.getElementById(id);
  const ref = new URLSearchParams(location.search).get('reference');
  if (!ref) {
    location.replace('../?catalogue=lean');
    return;
  }
  const availability = window.corvianeLeanAvailability;
  if (!/^\d+$/.test(ref) || availability.isWithdrawn(ref)) {
    byId('message').textContent = 'Référence introuvable.';
    return;
  }
  function setUpGoogleTranslation(product, specs) {
    const select = byId('langue-fiche');
    const links = byId('traductions-google');
    const paragraphs = [
      product.name, product.description, ...specs.map(([label,value]) => label + ' : ' + value)
    ].filter(Boolean).join('\n\n').split(/\n+/);
    const blocks = [];
    let block = '';
    for (const paragraph of paragraphs) {
      for (const piece of paragraph.match(/.{1,1800}(?:\s|$)|.{1,1800}/gu) ?? []) {
        if (block && block.length + piece.length + 2 > 1800) {
          blocks.push(block);
          block = '';
        }
        block += (block ? '\n\n' : '') + piece.trim();
      }
    }
    if (block) blocks.push(block);

    select.addEventListener('change', () => {
      links.replaceChildren();
      links.hidden = select.value === 'fr';
      if (links.hidden) return;
      blocks.forEach((text,index) => {
        const link = document.createElement('a');
        const params = new URLSearchParams({sl:'fr',tl:select.value,text,op:'translate'});
        link.href = 'https://translate.google.com/?' + params;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = blocks.length === 1 ? 'Ouvrir dans Google Traduction' : 'Google Traduction · Partie ' + (index + 1);
        links.append(link);
      });
    });
  }

  try {
    const response = await fetch('data/' + Math.floor(Number(ref) / 200) + '.json');
    if (!response.ok && response.status !== 404) throw new Error('Fiche indisponible');
    let product = response.ok ? (await response.json())[ref] : null;
    if (!product) {
      const indexResponse = await fetch('data/index.json');
      if (!indexResponse.ok) throw new Error('Index indisponible');
      const row = (await indexResponse.json()).find(([id]) => id === ref);
      if (!row) {
        byId('message').textContent = 'Référence introuvable.';
        return;
      }
      const [id,sku,name,category,photos,age] = row;
      product = {id,sku,name,category,photos,age,variants:[],specs:[]};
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
    byId('stock').textContent = availability.isSoldOut(ref) ? 'Rupture de stock' : !stock.length ? 'Disponibilité à confirmer' :
      stock.some(quantity=>quantity>0) ? 'En stock selon le dernier relevé fournisseur' : 'Épuisé selon le dernier relevé fournisseur';
    const basket = window.corvianeLeanBasket;
    const add = byId('ajouter');
    let canShip = () => false;
    const syncBasket = () => {
      const next = (basket.entries().get(ref) ?? 0) + 1;
      add.disabled = next > basket.limit(product) || !canShip(next);
    };
    add.addEventListener('click',()=>{
      const next = (basket.entries().get(ref) ?? 0) + 1;
      if (next > basket.limit(product) || !canShip(next)) return syncBasket();
      byId('panier-message').hidden = basket.setQuantity(ref,next);
      if (byId('panier-message').hidden) window.showCorvianeBasketNotice('Ajouté au panier');
      else byId('panier-message').textContent = 'Le panier n’a pas pu être mis à jour.';
      syncBasket();
    });
    syncBasket();
    window.addEventListener('storage',event=>{if (event.key === basket.key || event.key === null) syncBasket();});
    window.addEventListener('pageshow',syncBasket);
    const description = byId('description');
    description.lang = {fre:'fr',eng:'en',ger:'de',pol:'pl'}[product.language] || 'fr';
    if (product.description?.trim()) description.textContent = product.description;
    else {
      byId('titre-description').textContent = 'Informations produit';
      description.textContent = [product.name,product.category,product.age?.[1]].filter(Boolean).join(' · ');
    }
    const specs = product.age
      ? [['Âge recommandé', product.age[1]], ...product.specs.filter(([label])=>!['wiek','wiek dziecka','age','âge','âge de l’enfant'].includes(label.toLowerCase()))]
      : product.specs;
    for (const [label,value] of specs) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      byId('caracteristiques').append(term,detail);
    }
    byId('specifications').hidden = !specs.length;
    setUpGoogleTranslation(product,specs);
    window.corvianePilotPresentation.gallery(byId('photos'),product.photos,product.name);
    byId('message').hidden = true;
    byId('fiche').hidden = false;
    const soldOut = availability.isSoldOut(ref);
    const publishSeo=(cents,shippable)=>window.corvianeProductSeo?.set({catalogue:'lean',reference:ref,sku:product.sku,name:product.name,description:description.textContent,images:product.photos,brand:product.brand,category:product.category,gtin:product.ean??product.gtin,priceCents:cents,inStock:soldOut?false:stock.length?stock.some(quantity=>quantity>0):null,shippable});
    publishSeo(null,false);
    byId('prix-lean').hidden = soldOut;
    byId('livraison-lean').hidden = soldOut;
    import('../tarifs-lean.js?v=ports-20261221').then(async tariffs=>{
      const table = await tariffs.priceTable();
      const country = byId('pays-lean');
      canShip = quantity => {
        const entries = basket.entries();
        entries.set(ref,quantity);
        return tariffs.quoteLean(table,entries,country.value).total !== null;
      };
      const updatePrice = () => {
        const cents = tariffs.unitPrice(table,ref,country.value);
        byId('prix-lean').hidden = soldOut && cents === null;
        byId('prix-lean').textContent = cents === null ? 'Prix à vérifier' : tariffs.money(cents) + ' TTC';
        const quote = tariffs.quoteLean(table,[[ref,1]],country.value);
        byId('livraison-lean').textContent = quote.delivery === null ? 'Article indisponible à la livraison pour ce pays' :
          'Livraison estimée pour 1 article · ' + quote.carrier + ' · ' + tariffs.money(quote.delivery) + ' TTC';
        syncBasket();
        publishSeo(cents,Number.isSafeInteger(quote.delivery)&&quote.total!==null);
      };
      tariffs.countryPicker(country,updatePrice);
      byId('fiche').querySelector('[data-order-review]')?.addEventListener('click',()=>{
        try { localStorage.setItem('corviane_clp_country',country.value); } catch {}
      });
      updatePrice();
      byId('destination-lean').hidden = soldOut && !table[ref];
    }).catch(()=>{});
  } catch {
    byId('message').textContent = 'La fiche est temporairement indisponible.';
  }
})();
