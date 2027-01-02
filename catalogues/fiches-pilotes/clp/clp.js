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

  function showCatalogue(products, garden) {
    const query = byId('q');
    const department = byId('rayon');
    const {clpDepartment,populateDepartments,spreadProducts} = window.corvianePilotPresentation;
    const ordered = spreadProducts(products,item=>clpDepartment(item.category),item=>item.stock > 0 && garden.priceFor(item,garden.country()) !== null);
    populateDepartments(department,ordered.map(item=>clpDepartment(item.category)));
    const results = byId('resultats');
    const country = garden.country();
    let page = 0;
    function render() {
      const term = query.value.trim().toLocaleLowerCase('fr');
      const matches = ordered.filter(product =>
        (!department.value || clpDepartment(product.category) === department.value) &&
        (!term || (product.id + ' ' + product.name + ' ' + (product.color || '')).toLocaleLowerCase('fr').includes(term)));
      const pages = Math.ceil(matches.length / pageSize);
      results.replaceChildren();
      for (const product of matches.slice(page * pageSize, (page + 1) * pageSize)) {
        const price = garden.priceFor(product, country);
        results.append(window.corvianePilotPresentation.card({
          id:product.id,name:product.name,category:product.category,cover:product.photos[0],
          price:price === null ? 'Indisponible pour ce pays' : euros(price) + ' TTC',
          purchase:window.corvianePilotPresentation.quickPurchase('clp',product.id,{disabled:price===null||product.stock<1,country:()=>country})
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

  async function showProduct(products, product, garden) {
    const {id, name, color, stock} = product;
    const title = [name, color].filter(Boolean).join(' · ');
    const country = byId('pays-fiche');
    const add = byId('ajouter');
    const status = byId('stock');
    document.title = title + ' | CORVIANE';
    byId('nom').textContent = title;
    byId('reference').textContent = 'Référence ' + id;
    country.value = garden.country();
    if (!country.value) country.value = 'BE';
    country.disabled = false;
    byId('fiche').querySelector('[data-order-review]').addEventListener('click', () => garden.saveCountry(country.value));
    window.corvianePilotPresentation.gallery(byId('photos'), [...new Set(product.photos)], title);

    const size = dimension(product);
    const dimensions = byId('dimensions');
    dimensions.textContent = size ? 'Dimensions : ' + size : '';
    dimensions.hidden = !size;
    const coloris = byId('coloris');
    coloris.textContent = color ? 'Coloris : ' + color : '';
    coloris.hidden = !color;
    const frameIds = [['320975','320978'],['320976','320979']].find(ids => ids.includes(id)) ?? [];
    const variants = products.filter(other => other.id !== id && (frameIds.includes(other.id) ||
      (product.colorGroup && product.colorGroup === other.colorGroup && dimension(other) === size)));
    const options = byId('options');
    const publishSeo=(price,shipping)=>window.corvianeProductSeo?.set({catalogue:'clp',reference:id,sku:id,name:title,description:byId('description').hidden?'':byId('description').textContent,images:product.photos,brand:product.brand,category:product.category,color,gtin:product.ean??product.gtin,priceCents:price,inStock:Number.isFinite(stock)?stock>0:null,shippable:Number.isSafeInteger(shipping)});
    function update() {
      const code = country.value;
      const price = garden.priceFor(product, code);
      const shipping = garden.shippingFor([{product,quantity:1}],code);
      const quantity = garden.lines().find(line => line.product.id === id)?.quantity ?? 0;
      byId('prix').textContent = price === null ? 'Indisponible pour ce pays' : euros(price) + ' TTC';
      byId('fret').textContent = shipping === null ? 'Frais de livraison à confirmer' : 'Frais de livraison TTC pour cet article : ' + euros(shipping);
      status.textContent = price === null ? 'Article indisponible pour ce pays' : stock > 0 ? 'En stock' : 'Rupture de stock';
      add.disabled = price === null || quantity >= Math.min(stock,99);
      publishSeo(price,shipping);
      options.replaceChildren();
      for (const variant of [product, ...variants]) {
        const label = [variant.color, dimension(variant), variant.id].filter(Boolean).join(' · ');
        const availability = garden.priceFor(variant,code) === null ? ' · Indisponible pour ce pays'
          : variant.stock ? '' : ' · Rupture de stock';
        options.add(new Option(label + availability, variant.id, false, variant.id === id));
      }
    }
    byId('variantes').hidden = variants.length === 0;
    options.addEventListener('change', () => {
      garden.saveCountry(country.value);
      const target = new URL(location.href);
      target.searchParams.set('reference', options.value);
      location.assign(target);
    });
    country.addEventListener('change', () => {garden.saveCountry(country.value); update();});
    add.addEventListener('click', () => {
      if (!garden.change(id, 1, country.value)) {
        status.textContent = 'Quantité indisponible ou limite du panier atteinte.';
        return;
      }
      garden.saveCountry(country.value);
      update();
      window.showCorvianeBasketNotice('Ajouté au panier');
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
      publishSeo(garden.priceFor(product,country.value),garden.shippingFor([{product,quantity:1}],country.value));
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
