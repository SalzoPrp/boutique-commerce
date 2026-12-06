(() => {
  const byId = id => document.getElementById(id);
  const basket = window.corvianeBasket;
  const money = new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'});
  const euros = cents => money.format(cents / 100);
  const reference = new URLSearchParams(location.search).get('reference');
  const message = byId('message');
  const pageSize = 36;
  const dimension = product => product.dimensions || (product.storeWidth
    ? product.storeWidth + ' × ' + (product.storeHeight ?? 150) + ' cm' : '');

  function productLink(product, label) {
    const link = document.createElement('a');
    link.href = '?' + new URLSearchParams({reference: product.id});
    link.textContent = label;
    return link;
  }

  function showCatalogue(products, garden) {
    const query = byId('q');
    const results = byId('resultats');
    const country = garden.country();
    let page = 0;
    function render() {
      const term = query.value.trim().toLocaleLowerCase('fr');
      const matches = term ? products.filter(product =>
        (product.id + ' ' + product.name + ' ' + (product.color || '')).toLocaleLowerCase('fr').includes(term)) : products;
      const pages = Math.ceil(matches.length / pageSize);
      results.replaceChildren();
      for (const product of matches.slice(page * pageSize, (page + 1) * pageSize)) {
        const item = document.createElement('li');
        const price = garden.priceFor(product, country);
        item.append(productLink(product, product.name + ' · ' + product.id + ' · ' +
          (price === null ? 'Indisponible pour ce pays' : euros(price))));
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

  async function showProduct(products, product, garden) {
    const {id, name, color, stock} = product;
    const title = [name, color].filter(Boolean).join(' · ');
    const country = byId('pays-fiche');
    const add = byId('ajouter');
    const status = byId('stock');
    document.title = title + ' | CORVIANE';
    byId('nom').textContent = title;
    byId('reference').textContent = 'Référence ' + id;
    byId('variante').textContent = dimension(product);
    country.value = garden.country();
    if (!country.value) country.value = 'BE';
    country.disabled = false;
    const photos = byId('photos');
    for (const [index, url] of [...new Set(product.photos)].entries()) {
      const image = document.createElement('img');
      image.src = url;
      image.alt = title + ' — vue ' + (index + 1);
      image.width = image.height = 500;
      image.loading = index ? 'lazy' : 'eager';
      image.referrerPolicy = 'no-referrer';
      photos.append(image);
    }
    if (!photos.children.length) photos.textContent = 'Photo indisponible.';

    const size = dimension(product);
    const frameIds = [['320975','320978'],['320976','320979']].find(ids => ids.includes(id)) ?? [];
    const variants = products.filter(other => other.id !== id && (frameIds.includes(other.id) ||
      (product.colorGroup && product.colorGroup === other.colorGroup && dimension(other) === size)));
    const options = byId('options');
    function update() {
      const code = country.value;
      const price = garden.priceFor(product, code);
      const shipping = garden.shippingFor([{product,quantity:1}],code);
      const quantity = garden.lines().find(line => line.product.id === id)?.quantity ?? 0;
      byId('prix').textContent = price === null ? 'Indisponible pour ce pays' : euros(price) + ' TTC';
      byId('fret').textContent = shipping === null ? 'Fret à confirmer' : 'Fret TTC pour cet article : ' + euros(shipping);
      status.textContent = price === null ? 'Article indisponible pour ce pays' : stock > 0 ? 'En stock' : 'Rupture de stock';
      add.disabled = price === null || quantity >= Math.min(stock,99);
      options.replaceChildren();
      for (const variant of variants) {
        const item = document.createElement('li');
        const variantLabel = [variant.color, dimension(variant), variant.id].filter(Boolean).join(' · ');
        const availability = garden.priceFor(variant,code) === null ? ' · Indisponible pour ce pays'
          : variant.stock ? '' : ' · Rupture de stock';
        item.append(productLink(variant, variantLabel + availability));
        options.append(item);
      }
      byId('variantes').hidden = variants.length === 0;
    }
    country.addEventListener('change', () => {garden.saveCountry(country.value); update();});
    add.addEventListener('click', () => {
      if (!garden.change(id, 1, country.value)) {
        status.textContent = 'Quantité indisponible ou limite du panier atteinte.';
        return;
      }
      garden.saveCountry(country.value);
      update();
      status.textContent = 'Ajouté au panier.';
    });
    update();
    byId('fiche').hidden = false;

    try {
      const response = await fetch('../../fiches-clp/' + id.slice(0,2) + '.json');
      if (!response.ok) return;
      const description = (await response.json())[id];
      if (!description) return;
      byId('description').textContent = description;
      byId('description').hidden = false;
    } catch { /* The other catalogue information remains available. */ }
  }

  basket.loadGarden().then(garden => {
    const catalogue = window.corvianeClpCatalogue;
    const products = Object.values(catalogue);
    message.hidden = true;
    if (reference === null) return showCatalogue(products, garden);
    if (Object.hasOwn(catalogue, reference)) return showProduct(products, catalogue[reference], garden);
    message.textContent = 'Référence CLP introuvable.';
    message.hidden = false;
  }).catch(() => {message.textContent = 'Le catalogue CLP est momentanément indisponible.'; message.hidden = false;});
})();
