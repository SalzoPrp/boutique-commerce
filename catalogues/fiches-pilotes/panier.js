(async () => {
  const byId = id => document.getElementById(id);
  const lean = window.corvianeLeanBasket;
  const basket = window.corvianeBasket;
  const money = new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR'});
  if (!lean.entries().size) {
    location.replace('../checkout.html');
    return;
  }

  function rowFor(ref,quantity,product) {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = 'lean/?' + new URLSearchParams({reference:ref});
    link.textContent = product?.name ?? ('Réf. '+ref);
    row.append(link,' · Réf. ' + (product?.sku ?? ref) + ' · Prix à vérifier');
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
      button.disabled = delta>0 && quantity>=lean.limit(product);
      button.addEventListener('click',()=>{
        const current = lean.entries().get(ref) ?? 0;
        const next = Math.max(0,current+delta);
        if (delta>0 && next>lean.limit(product)) return;
        if (lean.setQuantity(ref,next)) {
          if (next) row.replaceWith(rowFor(ref,next,product));
          else row.remove();
          updateStatus();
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
      ? 'Les articles Lean Toys sont enregistrés pour vérification du prix et de la livraison.'
      : byId('articles-chiffres').hidden ? 'Votre panier est vide.' : '';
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
