(() => {
  const byId = id => document.getElementById(id);
  const money = new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'});
  const euros = cents => money.format(cents / 100);
  const basket = window.corvianeBasket;
  const message = byId('message');
  const current = new URL(location.href);
  const sku = current.searchParams.get('reference');
  const pageSize = 36;

  function showCatalogue(products) {
    const catalogue = byId('catalogue');
    const query = byId('q');
    const department = byId('rayon-aw');
    const {awDepartment,populateDepartments,awPhotos,card,awVariant,groupAwVariants,awVariantCard} = window.corvianePilotPresentation;
    populateDepartments(department,products.map(product=>awDepartment(product.category)));
    const results = byId('resultats');
    let page = 0;
    query.value = current.searchParams.get('q') ?? '';
    function render() {
      const term = query.value.trim().toLocaleLowerCase('fr');
      const matches = products.filter(product =>
        (!department.value || awDepartment(product.category) === department.value) &&
        (!term || [product.sku, product.name, product.originalName, awVariant(product)?.option ?? ''].some(value => value.toLocaleLowerCase('fr').includes(term))));
      const cards = groupAwVariants(matches,products);
      const pages = Math.ceil(cards.length / pageSize);
      const start = page * pageSize;
      results.replaceChildren();
      function renderCard(product,name = product.name) {
        const [cover,...fallbackPhotos] = awPhotos(product);
        return card({
          id:product.sku, name, category:awDepartment(product.category),
          cover, fallbackPhotos, price:euros(product.cents) + ' TTC',
          purchase:window.corvianePilotPresentation.quickPurchase('aw',product.sku,{disabled:!product.active||product.stock<1})
        });
      }
      for (const {product,variants} of cards.slice(start, start + pageSize)) {
        results.append(variants ? awVariantCard(product,variants,renderCard) : renderCard(product));
      }
      const unit = cards.some(card=>card.variants) ? 'résultat' : 'référence';
      byId('compte').textContent = cards.length
        ? cards.length + ' ' + unit + (cards.length === 1 ? ' · Page ' : 's · Page ') + (page + 1) + ' sur ' + pages
        : 'Aucune référence trouvée.';
      byId('precedent').disabled = page === 0;
      byId('suivant').disabled = page + 1 >= pages;
    }
    department.addEventListener('change', () => {page = 0; render();});
    byId('recherche').addEventListener('submit', event => {event.preventDefault(); page = 0; render();});
    byId('precedent').addEventListener('click', () => {page--; render();});
    byId('suivant').addEventListener('click', () => {page++; render();});
    catalogue.hidden = false;
    render();
  }

  function showText(id, value) {
    if (!value) return;
    const element = byId(id);
    element.textContent = value;
    element.hidden = false;
  }

  function renderPhotos(product, detail) {
    const urls = window.corvianePilotPresentation.awPhotos(product,detail);
    window.corvianePilotPresentation.gallery(byId('photos'), urls, product.name);
  }

  async function showProduct(products, product) {
    document.title = product.name + ' | CORVIANE';
    byId('nom').textContent = product.name;
    byId('reference').textContent = 'Référence ' + product.sku;
    byId('prix').textContent = euros(product.cents) + ' TTC';
    const {awVariant,awVariantSelect} = window.corvianePilotPresentation;
    const variant = awVariant(product);
    if (variant) {
      const variants = products.filter(item=>awVariant(item)?.family === variant.family);
      const selector = awVariantSelect(product,variants,selected=>{
        const url = new URL(location.href);
        url.searchParams.set('reference',selected.sku);
        location.assign(url);
      });
      byId('reference').after(selector);
    }
    const details = await window.corvianePilotPresentation.awFrenchDetails(product).catch(()=>null);
    const [description,materials,dimensions] = details ?? [];
    if (description?.trim()) showText('description', description);
    else {
      byId('titre-description').textContent = 'Informations produit';
      showText('description', product.name + ' · Référence ' + product.sku);
    }
    showText('materiaux', materials && 'Matières : ' + materials);
    showText('dimensions', dimensions && 'Dimensions : ' + dimensions);
    renderPhotos(product);
    const add = byId('ajouter');
    const rememberCountry = () => {
      const current = byId('pays-fiche').value;
      try { localStorage.setItem('corviane_clp_country',current); } catch { /* Continue without persistence. */ }
    };
    byId('fiche').querySelector('[data-order-review]').addEventListener('click',rememberCountry);
    const stock = byId('stock');
    const max = product.active && !(product.grams > 30000) ? Math.min(product.stock, 99) : 0;
    let seoCents=product.cents,seoImages=window.corvianePilotPresentation.awPhotos(product);
    const publishSeo=()=>window.corvianeProductSeo?.set({catalogue:'aw',reference:product.sku,sku:product.sku,name:product.name,description:byId('description').textContent,images:seoImages,brand:product.brand,category:product.category,gtin:product.ean??product.gtin,priceCents:seoCents,inStock:Number.isFinite(product.stock)?Boolean(product.active&&product.stock>0):null,shippable:Number.isFinite(product.grams)&&product.grams>0&&product.grams<=30000});
    const currentQuantity = () => basket.awLines(products).find(line => line.product.sku === product.sku)?.quantity ?? 0;
    add.disabled = !max || currentQuantity() >= max;
    stock.textContent = max ? 'En stock' : 'Article indisponible';
    add.addEventListener('click', () => {
      try {
        const lines = basket.awLines(products);
        const line = lines.find(item => item.product.sku === product.sku);
        if (!max || (line?.quantity ?? 0) >= max) return;
        if (!line) lines.push({product, quantity: 0});
        rememberCountry();
        basket.updateAw(lines, product.sku, 1);
        stock.textContent = 'En stock';
        window.showCorvianeBasketNotice('Ajouté au panier');
        add.disabled = currentQuantity() >= max;
      } catch {
        stock.textContent = 'Le panier n’a pas pu être mis à jour.';
      }
    });
    byId('fiche').hidden = false;
    publishSeo();

    const country = byId('pays-fiche');
    if (product.grams > 30000 && product.stock > 0) {
      stock.textContent = 'Livraison sur palette sur devis';
      import('./bareme-palette-be.js').then(({referencePaletteBelgique})=>{
        // Use the Namur reference as the same estimate for every shop destination.
        const quote = referencePaletteBelgique('5000',product.grams);
        if (!quote) return;
        const estimate = document.createElement('p');
        estimate.textContent = 'Transport sur palette estimé : ' + euros(quote.cents)
          + ' hors suppléments. Le prix final dépend du devis AW.';
        country.parentElement.after(estimate);
      }).catch(()=>{ /* The pallet shipping status remains available. */ });
    }
    try {
      let prices = product.countryCents;
      if (!prices) {
        const response = await fetch('../../catalogue-aw/produits.json');
        if (!response.ok) throw new Error('Tarifs indisponibles');
        prices = (await response.json()).find(item => item.sku === product.sku)?.countryCents;
      }
      const options = Array.from(country.options);
      if (!prices || options.some(option => !Number.isSafeInteger(prices[option.value]))) {
        throw new Error('Tarif manquant');
      }
      const showPrice = () => {
        const cents = prices[country.value];
        byId('prix').textContent = euros(cents) + ' TTC';
        seoCents=cents;publishSeo();
      };
      try {
        const saved = localStorage.getItem('corviane_clp_country');
        if (Array.from(country.options).some(option => option.value === saved)) country.value = saved;
      } catch { /* Keep the default country. */ }
      country.addEventListener('change', () => {
        try { localStorage.setItem('corviane_clp_country', country.value); } catch { /* Keep the current selection. */ }
        showPrice();
      });
      country.disabled = false;
      showPrice();
    } catch {
      const note = document.createElement('p');
      note.textContent = 'Seul le prix belge du catalogue est disponible pour le moment.';
      country.parentElement.after(note);
    }

    if (!Number.isInteger(product.detailPage)) return;
    try {
      const response = await fetch('../../catalogue-aw/fiches/' + product.detailPage + '.json');
      if (!response.ok) return;
      const detail = (await response.json())[product.sku];
      if (!detail) return;
      renderPhotos(product, detail);
      seoImages=window.corvianePilotPresentation.awPhotos(product,detail);publishSeo();
    } catch { /* The catalogue photos and description remain available. */ }
  }

  basket.aw().then(window.corvianePilotPresentation.awFrenchProducts).then(products => {
    message.hidden = true;
    if (sku === null) return showCatalogue(window.corvianePilotPresentation.orderAw(products));
    const product = products.find(item => item.sku === sku);
    if (product) return showProduct(products, product);
    message.textContent = 'Référence AW introuvable.';
    message.hidden = false;
  }).catch(() => {message.textContent = 'Le catalogue AW est momentanément indisponible.'; message.hidden = false;});
})();
