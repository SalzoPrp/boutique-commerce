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

  function showCatalogue(products) {
    const query = byId('q');
    const results = byId('resultats');
    let page = 0;
    function render() {
      const term = query.value.trim().toLocaleLowerCase('fr');
      const matches = term ? products.filter(([id, name]) =>
        (id + ' ' + name).toLocaleLowerCase('fr').includes(term)) : products;
      const pages = Math.ceil(matches.length / pageSize);
      results.replaceChildren();
      for (const [id, name, price] of matches.slice(page * pageSize, (page + 1) * pageSize)) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = '?' + new URLSearchParams({reference: id});
        link.textContent = name + ' · ' + id + ' · ' + euros(price);
        item.append(link);
        results.append(item);
      }
      byId('compte').textContent = pages
        ? matches.length + ' références · Page ' + (page + 1) + ' sur ' + pages
        : 'Aucune référence trouvée.';
      byId('precedent').disabled = page === 0;
      byId('suivant').disabled = page + 1 >= pages;
    }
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

  async function showProduct(products, product) {
    const [id, name, price, stock, sizes, , , cover] = product;
    const size = byId('taille');
    const country = byId('pays-fiche');
    const add = byId('ajouter');
    const status = byId('stock');
    document.title = name + ' | CORVIANE';
    byId('nom').textContent = name;
    byId('reference').textContent = 'Référence ' + id;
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
        status.textContent = basket.updateMatterhorn(products, id, size.value, 1)
          ? 'Ajouté au panier.' : 'Quantité indisponible ou limite du panier atteinte.';
      } catch {
        status.textContent = 'Le panier n’a pas pu être mis à jour.';
      }
    });
    byId('fiche').hidden = false;

    const photos = byId('photos');
    function showPhotos(urls) {
      photos.replaceChildren();
      for (const [index, url] of [...new Set(urls.filter(Boolean))].entries()) {
        const image = document.createElement('img');
        image.src = url;
        image.alt = name + ' — vue ' + (index + 1);
        image.width = image.height = 500;
        image.loading = index ? 'lazy' : 'eager';
        image.referrerPolicy = 'no-referrer';
        photos.append(image);
      }
      if (!photos.children.length) photos.textContent = 'Photo indisponible.';
    }
    showPhotos([cover]);

    await Promise.allSettled([
      read('prix-matterhorn-pays.json').then(table => {
        const prices = table[id];
        if (!prices || Array.from(country.options).some(option => !Number.isSafeInteger(prices[option.value]))) return;
        const showPrice = () => {byId('prix').textContent = euros(prices[country.value]) + ' TTC';};
        country.addEventListener('change', showPrice);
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
        showText('description', description);
        const materials = Object.entries(detail?.[0] ?? {}).map(([name, value]) => name + ' ' + value).join(', ');
        showText('materiaux', materials && 'Matières : ' + materials);
      })
    ]);
  }

  basket.matterhorn().then(products => {
    message.hidden = true;
    if (reference === null) return showCatalogue(products);
    const product = products.find(([id]) => id === reference);
    if (product) return showProduct(products, product);
    message.textContent = 'Référence Matterhorn introuvable.';
    message.hidden = false;
  }).catch(() => {message.textContent = 'Le catalogue Matterhorn est momentanément indisponible.'; message.hidden = false;});
})();
