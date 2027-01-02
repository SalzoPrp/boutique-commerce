(() => {
  const byId = id => document.getElementById(id);
  const basket = window.corvianeBasket;
  const money = new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'});
  const euros = cents => money.format(cents / 100);
  const reference = new URLSearchParams(location.search).get('reference');
  const message = byId('message');
  const pageSize = 36;
  const read = async path => {
    const response = await fetch('../../' + path);
    if (!response.ok) throw new Error('Données Matterhorn indisponibles.');
    return response.json();
  };

  function showCatalogue(products,references) {
    const query = byId('q');
    const department = byId('rayon');
    const {matterhornDepartment,populateDepartments,spreadProducts} = window.corvianePilotPresentation;
    const ordered = spreadProducts(products,item=>matterhornDepartment(item[6]),item=>item[3] > 0);
    populateDepartments(department,ordered.map(item=>matterhornDepartment(item[6])));
    const results = byId('resultats');
    let page = 0;
    function render() {
      const term = query.value.trim().toLocaleLowerCase('fr');
      const matches = ordered.filter(([id,name,,,,,category]) =>
        (!department.value || matterhornDepartment(category) === department.value) &&
        (!term || (id + ' ' + name).toLocaleLowerCase('fr').includes(term)));
      const pages = Math.ceil(matches.length / pageSize);
      results.replaceChildren();
      for (const [id, name, price, stock, sizes, , category, source] of matches.slice(page * pageSize, (page + 1) * pageSize)) {
        const [cover,...fallbackPhotos] = window.corvianePilotPresentation.matterhornPhotos(id,[source],references)[0] ?? [];
        results.append(window.corvianePilotPresentation.card({
          id,name,category,cover,fallbackPhotos,price:euros(price) + ' TTC',
          purchase:window.corvianePilotPresentation.quickPurchase('matterhorn',id,{disabled:stock<1,chooseSize:sizes.length>1})
        }));
      }
      byId('compte').textContent = pages
        ? matches.length + ' références · Page ' + (page + 1) + ' sur ' + pages
        : 'Aucune référence trouvée.';
      byId('precedent').disabled = page === 0;
      byId('suivant').disabled = page + 1 >= pages;
    }
    department.addEventListener('change', () => {page = 0; render();});
    byId('recherche').addEventListener('submit', event => {event.preventDefault(); page = 0; render();});
    byId('precedent').addEventListener('click', () => {page--; render();});
    byId('suivant').addEventListener('click', () => {page++; render();});
    byId('catalogue').hidden = false;
    render();
  }

  function showText(id, value) {
    if (!value) return;
    const element = byId(id);
    element.textContent = value;
    element.hidden = false;
  }

  async function showProduct(products, product, references) {
    const [id, name, price, stock, sizes, , , cover] = product;
    const size = byId('taille');
    const country = byId('pays-fiche');
    const add = byId('ajouter');
    const rememberCountry = () => {
      const current = byId('pays-fiche').value;
      try { localStorage.setItem('corviane_clp_country',current); } catch { /* Continue without persistence. */ }
    };
    byId('fiche').querySelector('[data-order-review]').addEventListener('click',rememberCountry);
    const status = byId('stock');
    document.title = name + ' | CORVIANE';
    byId('nom').textContent = name;
    byId('reference').textContent = 'Référence ' + id;
    byId('titre-description').textContent = 'Informations produit';
    showText('description', [name, product[6], sizes.length && 'Tailles : ' + sizes.join(', ')].filter(Boolean).join(' · '));
    byId('prix').textContent = euros(price) + ' TTC';
    if (sizes.length) {
      size.append(new Option('Choisir une taille', ''));
      for (const value of sizes) size.append(new Option(value, value));
      size.hidden = byId('taille-label').hidden = sizes.length === 1;
      if (sizes.length === 1) size.value = sizes[0];
    }
    function refreshButton() {add.disabled = stock < 1 || (sizes.length > 0 && !size.value);}
    size.addEventListener('change', refreshButton);
    refreshButton();
    status.textContent = stock > 0 ? 'En stock' : 'Article indisponible';
    add.addEventListener('click', () => {
      try {
        rememberCountry();
        if (!basket.updateMatterhorn(products, id, size.value, 1)) {
          status.textContent = 'Quantité indisponible ou limite du panier atteinte.';
          return;
        }
        status.textContent = 'En stock';
        window.showCorvianeBasketNotice('Ajouté au panier');
      } catch {
        status.textContent = 'Le panier n’a pas pu être mis à jour.';
      }
    });
    byId('fiche').hidden = false;

    const photos = byId('photos');
    let seoCents=price,seoImages=[];
    const publishSeo=()=>window.corvianeProductSeo?.set({catalogue:'matterhorn',reference:id,sku:id,name,description:byId('description').textContent,images:seoImages,category:product[6],priceCents:seoCents,inStock:Number.isFinite(stock)?stock>0:null});
    function showPhotos(urls) {
      const views=window.corvianePilotPresentation.matterhornPhotos(id,urls,references);
      window.corvianePilotPresentation.gallery(photos,views,name);
      seoImages=views.map(view=>view[0]);publishSeo();
    }
    showPhotos([cover]);

    await Promise.allSettled([
      read('prix-matterhorn-pays.json').then(table => {
        const prices = table[id];
        if (!prices || Array.from(country.options).some(option => !Number.isSafeInteger(prices[option.value]))) return;
        const showPrice = () => {byId('prix').textContent = euros(prices[country.value]) + ' TTC';seoCents=prices[country.value];publishSeo();};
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
      }),
      read('matterhorn-catalogue.json').then(rows => {
        const full = rows.find(row => row[0] === id);
        if (!full) return;
        showPhotos([cover, ...(full[9] ?? [])]);
        showText('variante', full[5] && 'Couleur : ' + full[5]);
      }),
      read('fiches-matterhorn/' + id.slice(0, -3) + '.json').then(rows => {
        const [description, detail] = rows[id] ?? [];
        if (description?.trim()) {
          byId('titre-description').textContent = 'Description du fabricant';
          showText('description', description);
        }
        const [composition, properties, measurements] = detail ?? [];
        const materials = Object.entries(composition ?? {}).map(([name, value]) => name + ' ' + value).join(', ');
        showText('materiaux', materials && 'Matières : ' + materials);

        function appendDetail(text) {
          const paragraph = document.createElement('p');
          paragraph.textContent = text;
          byId('variante').before(paragraph);
        }
        for (const [label, value] of Object.entries(properties ?? {})) {
          appendDetail(label + ' : ' + value);
        }
        for (const [size, entries] of Object.entries(measurements ?? {})) {
          const values = Object.entries(entries).map(([label, value]) => label + ' : ' + value);
          if (values.length) appendDetail('Taille ' + size + ' — ' + values.join(' · '));
        }
      })
    ]);
    publishSeo();
  }

  Promise.all([basket.matterhorn(),window.corvianePilotPresentation.loadMatterhornPhotoReferences()]).then(([products,references]) => {
    message.hidden = true;
    if (reference === null) return showCatalogue(products,references);
    const product = products.find(([id]) => id === reference);
    if (product) return showProduct(products,product,references);
    message.textContent = 'Référence Matterhorn introuvable.';
    message.hidden = false;
  }).catch(() => {message.textContent = 'Le catalogue Matterhorn est momentanément indisponible.'; message.hidden = false;});
})();
