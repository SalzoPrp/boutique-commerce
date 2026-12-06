(() => {
  const page = document.querySelector('main');
  const {supplier, reference} = page.dataset;
  const add = document.getElementById('ajouter');
  const size = document.getElementById('taille');
  const status = document.getElementById('statut');
  const basket = window.corvianeBasket;
  const formatPrice = new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'});
  const formatCountry = new Intl.DisplayNames('fr', {type: 'region'});

  async function getProduct() {
    if (supplier === 'aw') {
      const products = await basket.aw();
      const product = products.find(item => item.sku === reference && item.active);
      if (!product) throw new Error('Article indisponible.');
      return {
        stock: product.stock,
        price: product.cents,
        add() {
          const lines = basket.awLines(products);
          const line = lines.find(item => item.product.sku === reference);
          if ((line?.quantity ?? 0) >= Math.min(product.stock, 99)) return false;
          if (!line) lines.push({product, quantity: 0});
          basket.updateAw(lines, reference, 1);
          return true;
        }
      };
    }

    if (supplier === 'matterhorn') {
      const products = await basket.matterhorn();
      const product = products.find(item => item[0] === reference);
      if (!product) throw new Error('Article indisponible.');
      const [, , price, stock] = product;
      return {stock, price, add: () => basket.updateMatterhorn(products, reference, size.value, 1)};
    }

    const garden = await basket.loadGarden();
    const product = window.corvianeClpCatalogue[reference];
    if (!product) throw new Error('Article indisponible.');
    const country = garden.country();
    if (garden.priceFor(product, country) === null) throw new Error('Article indisponible pour le pays sélectionné.');
    return {stock: product.stock, price: garden.priceFor(product, country), country,
      add: () => garden.change(reference, 1, country)};
  }

  getProduct().then(product => {
    document.getElementById('prix').textContent = formatPrice.format(product.price / 100) + ' TTC';
    document.getElementById('destination').textContent = product.country
      ? 'Pays de livraison : ' + formatCountry.of(product.country) + '. Prix hors livraison.'
      : 'Prix belge, hors livraison. Le panier recalcule le total selon le pays choisi.';
    function refreshButton() {
      add.disabled = product.stock < 1 || (size && !size.value);
    }
    status.textContent = product.stock > 0 ? 'En stock' : 'Rupture de stock';
    size?.addEventListener('change', refreshButton);
    refreshButton();
    add.addEventListener('click', () => {
      try {
        status.textContent = product.add() ? 'Ajouté au panier.' : 'Quantité indisponible ou limite du panier atteinte.';
      } catch {
        status.textContent = 'Le panier n’a pas pu être mis à jour.';
      }
    });
  }).catch(error => {
    const message = error.message.startsWith('Article indisponible') ? error.message : 'Impossible de vérifier cet article.';
    document.getElementById('prix').textContent = 'Prix à confirmer';
    status.textContent = message;
  });
})();
