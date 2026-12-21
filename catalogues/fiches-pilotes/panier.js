(async () => {
  const byId = id => document.getElementById(id);
  const lean = window.corvianeLeanBasket;
  const basket = window.corvianeBasket;
  const money = new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR'});
  if (!lean.entries().size) {
    location.replace('../checkout.html');
    return;
  }

  const tariffs = await import('./tarifs-lean.js?v=ports-20261221');
  const table = await tariffs.priceTable();
  const leanCountry = byId('pays-lean');

  function rowFor(ref,quantity,product) {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = 'lean/?' + new URLSearchParams({reference:ref});
    link.textContent = product?.name ?? ('Réf. '+ref);
    const unit = tariffs.unitPrice(table,ref,leanCountry.value);
    row.append(link,' · Réf. ' + (product?.sku ?? ref) + ' · ' +
      (window.corvianeLeanAvailability.isSoldOut(ref) ? 'Rupture de stock' :
        unit === null ? 'Prix à vérifier' : money.format(unit * quantity / 100) + ' TTC'));
    const controls = document.createElement('span');
    controls.className = 'quantite';
    const count = document.createElement('span');
    count.textContent = String(quantity);
    count.setAttribute('aria-label','Quantité : ' + quantity);
    for (const [label,delta] of [['−',-1],['+',1]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-label',(delta<0 ? 'Diminuer ' : 'Augmenter ') + link.textContent);
      const canAdd = next => {
        const entries = lean.entries();
        entries.set(ref,next);
        return next <= lean.limit(product) && tariffs.quoteLean(table,entries,leanCountry.value).total !== null;
      };
      button.disabled = delta>0 && !canAdd(quantity+1);
      button.addEventListener('click',()=>{
        const current = lean.entries().get(ref) ?? 0;
        const next = Math.max(0,current+delta);
        if (delta>0 && !canAdd(next)) return;
        if (lean.setQuantity(ref,next)) {
          renderLean();
        } else {
          byId('statut-panier').textContent = 'Le panier n’a pas pu être mis à jour.';
        }
      });
      if (delta>0) controls.append(count);
      controls.append(button);
    }
    row.append(controls);
    return row;
  }

  function updateStatus() {
    const pending = lean.entries().size;
    byId('articles-lean').hidden = !pending;
    byId('statut-panier').textContent = pending
      ? 'Les articles Lean Toys figurent dans ce récapitulatif.'
      : byId('articles-chiffres').hidden ? 'Votre panier est vide.' : '';
    if (!pending) {
      byId('statut-prix-lean').textContent = '';
      return;
    }
    const entries = lean.entries();
    if ([...entries.keys()].some(window.corvianeLeanAvailability.isSoldOut)) {
      byId('statut-prix-lean').textContent = 'Retirez les articles en rupture pour calculer le total et la livraison.';
      return;
    }
    const quote = tariffs.quoteLean(table,entries,leanCountry.value);
    const parts = [
      quote.subtotal === null ? 'Sous-total à confirmer' : 'Articles · ' + tariffs.money(quote.subtotal) + ' TTC',
      quote.delivery === null ? 'Retirez les articles sans tarif de livraison ou réduisez les quantités' :
        'Livraison estimée · ' + quote.carrier + ' · ' + tariffs.money(quote.delivery) + ' TTC',
      quote.total === null ? '' : 'Total estimé · ' + tariffs.money(quote.total) + ' TTC'
    ];
    byId('statut-prix-lean').textContent = parts.filter(Boolean).join(' — ');
  }

  let version = 0;
  async function renderLean() {
    const current = ++version;
    const rows = await Promise.all([...lean.entries()].map(async ([ref,quantity])=>
      rowFor(ref,quantity,await lean.product(ref).catch(()=>null))));
    if (current !== version) return;
    byId('lignes-lean').replaceChildren(...rows);
    updateStatus();
  }
  window.addEventListener('storage',event=>{
    if (event.key === lean.key || event.key === null) renderLean();
  });
  tariffs.countryPicker(leanCountry,renderLean);
  renderLean();

  try {
    const aw = JSON.parse(localStorage.getItem(basket.awKey) || '[]');
    const hash = basket.matterhornHash();
    const matterhorn = hash ? JSON.parse(decodeURIComponent(hash.slice('#matterhorn='.length))) : [];
    const garden = basket.hasGardenSelection() ? (await basket.loadGarden()).lines() : [];
    if (!aw.length && !matterhorn.length && !garden.length) return;
    byId('articles-chiffres').hidden = false;
    const {calculate} = await import('../devis-public.js');
    const country = localStorage.getItem('corviane_clp_country') || 'BE';
    const quote = calculate({aw,matterhorn,garden,country});
    const awProducts = aw.length
      ? await basket.aw().then(window.corvianePilotPresentation.awFrenchProducts).catch(()=>[])
      : [];
    const awNames = new Map(awProducts.map(p=>[p.sku,p.name]));
    const rows = [
      ...quote.aw.map((line,i)=>[awNames.get(line.sku) ?? line.name,line.quantity,quote.awPrices[i]]),
      ...quote.matterhorn.map((line,i)=>[[line.name,line.size].filter(Boolean).join(' · '),line.quantity,quote.matterhornPrices[i]]),
      ...quote.garden.map((line,i)=>[[line.product.name,line.product.color].filter(Boolean).join(' · '),line.quantity,quote.gardenPrices[i]])
    ];
    for (const [name,quantity,amount] of rows) {
      const row = document.createElement('li');
      row.textContent = name + ' × ' + quantity + ' · ' + (amount === null ? 'Indisponible pour ce pays' : money.format(amount / 100));
      byId('lignes-chiffrees').append(row);
    }
    byId('statut-devis').textContent = 'Les frais de livraison et le total sont calculés dans le récapitulatif de commande.';
    updateStatus();
  } catch {
    byId('articles-chiffres').hidden = false;
    byId('statut-devis').textContent = 'Consultez le récapitulatif pour vérifier les articles des autres catalogues.';
  }
})();
