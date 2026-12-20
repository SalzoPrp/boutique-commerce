import {calculate} from './devis-public.js';
import {standardVat} from './tva-panier.js';
import * as electronicsBasket from './mediamax/panier.js';
const $ = id => document.getElementById(id);
const euros = cents => new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'}).format(cents / 100);
const form = $('checkoutForm');
const confirmation = $('preview');
const deliveryCountry = $('pays');
const deliveryCountryKey = 'corviane_clp_country';
let quote;
let refreshVersion=0;
let linkedMatterhorn = location.hash.startsWith('#matterhorn=') ? location.hash : '';

function selection() {
  const savedMatterhorn = localStorage.getItem(corvianeBasket.matterhornKey);
  if (savedMatterhorn !== null) linkedMatterhorn = '';
  const hash = savedMatterhorn ?? (linkedMatterhorn || corvianeBasket.matterhornHash());
  return {
    aw: JSON.parse(localStorage.getItem(corvianeBasket.awKey) || '[]'),
    matterhorn: hash ? JSON.parse(decodeURIComponent(hash.slice('#matterhorn='.length))) : []
  };
}

function addRow(container, label, amount) {
  const row = document.createElement('div');
  row.className = 'checkout-summary-line';
  const name = document.createElement('span');
  name.textContent = label;
  const value = document.createElement('strong');
  value.textContent = amount;
  row.append(name, value);
  container.append(row);
}

const modeBasket = window.corvianeModeBasket;
const leanBasket = window.corvianeLeanBasket;

async function extraQuotes(country) {
  const selectedMode = modeBasket.entries();
  const selectedLean = leanBasket.entries();
  const mode = Object.keys(selectedMode).length
    ? modeBasket.quote(await modeBasket.load(),selectedMode,country)
    : {rows:[],subtotal:0,discount:0,port:0,total:0};
  let lean = {rows:[],subtotal:0,delivery:0,total:0};
  if (selectedLean.size) {
    const tariffs = await import('./fiches-pilotes/tarifs-lean.js');
    const table = await tariffs.priceTable();
    const rows = await Promise.all([...selectedLean].map(async ([ref,quantity])=>{
      const product = await leanBasket.product(ref);
      const unit = tariffs.unitPrice(table,ref,country);
      if (!product || quantity>leanBasket.limit(product)) throw Error('Quantité indisponible');
      return {ref,name:product.name,quantity,amount:unit===null?null:unit*quantity};
    }));
    lean = {...tariffs.quoteLean(table,selectedLean,country),rows};
  }
  const electronics=electronicsBasket.quoteSelection(electronicsBasket.readSelection(localStorage).lines,country);
  return {mode,lean,electronics};
}

function emptyBase(country) {
  return {rate:standardVat[country],aw:[],matterhorn:[],garden:[],awPrices:[],matterhornPrices:[],
    gardenPrices:[],gardenDiscount:0,gardenPort:0,discount:0,awPort:0,matterhornPort:0,surcharge:0,subtotal:0,total:0};
}

function modeRow(container, line) {
  addRow(container, [line.item.name,line.item.color,line.variant.size,'Réf. '+line.variant.sku].filter(Boolean).join(' · ')+' × '+line.quantity,euros(line.amount));
  const row=container.lastElementChild;
  const remove=document.createElement('button');
  remove.type='button';
  remove.textContent='Retirer';
  remove.className='checkout-button';
  remove.addEventListener('click',async()=>{
    try {
      modeBasket.setQuantity(line.variant.id,0,await modeBasket.load());
      refreshBasket();
    } catch { $('checkoutMessage').textContent='Impossible de mettre à jour le panier.'; }
  });
  row.append(remove);
}

async function refresh() {
  const version=++refreshVersion;
  $('commander').disabled=true;
  $('retour-mode-recap').hidden=true;
  const articles = $('checkoutArticles');
  quote = undefined;
  articles.replaceChildren();
  $('livraisons').replaceChildren();
  $('tauxTVA').textContent = '';
  $('sousTotal').textContent = 'À confirmer';
  $('total').textContent = 'À confirmer';
  $('checkoutMessage').textContent = 'Calcul du panier…';
  try {
    const basket = selection();
    if (basket.aw.length > 250) {
      $('checkoutMessage').textContent = 'Le panier accepte au maximum 250 références AW différentes. Retirez des articles pour continuer.';
      return;
    }
    if (corvianeBasket.hasGardenSelection() && !window.corvianeClp) return;
    const garden = window.corvianeClp?.lines() ?? [];
    const country = $('pays').value;
    const extra = await extraQuotes(country);
    if (version!==refreshVersion) return;
    const hasBase=basket.aw.length || basket.matterhorn.length || garden.length;
    if (!hasBase && !extra.mode.rows.length && !extra.lean.rows.length && !extra.electronics.rows.length) {
      articles.textContent = 'Votre panier est vide.';
      $('checkoutMessage').textContent = '';
      return;
    }
    const base=hasBase?calculate({...basket,garden,country}):emptyBase(country);
    quote={...base,...extra,
      subtotal:extra.lean.subtotal===null?null:base.subtotal+extra.mode.subtotal+extra.lean.subtotal+extra.electronics.subtotal,
      total:[base.total,extra.mode.total,extra.lean.total,extra.electronics.total].some(value=>value===null)?null:base.total+extra.mode.total+extra.lean.total};
  } catch {
    if(version!==refreshVersion) return;
    $('checkoutMessage').textContent = 'Vérifiez les références, les tailles et les quantités du panier.';
    return;
  }
  $('checkoutMessage').textContent = '';
  const {aw,matterhorn} = quote;
  matterhorn.forEach((line, index) => {
    const variant = line.size ? ' · ' + line.size : '';
    addRow(articles, line.name + ' · Réf. ' + line.id + variant + ' × ' + line.quantity, euros(quote.matterhornPrices[index]));
  });
  aw.forEach(({name, quantity}, index) => {
    addRow(articles, name + ' × ' + quantity, euros(quote.awPrices[index]));
  });
  quote.garden.forEach(({product,quantity},index)=>{
    const price = quote.gardenPrices[index];
    const label = [product.name,product.color,'Réf. '+product.id].filter(Boolean).join(' · ');
    addRow(articles,label+' × '+quantity,price === null ? 'Indisponible pour ce pays' : euros(price));
  });
  if (quote.gardenDiscount) addRow($('livraisons'), 'Remise Jardin, maison & déco', '−'+euros(quote.gardenDiscount));
  if (quote.garden.length) addRow($('livraisons'), 'Livraison Jardin, maison & déco', quote.gardenPort === null ? 'À confirmer' : euros(quote.gardenPort));
  if (quote.discount) addRow($('livraisons'), 'Remise de 10 % sur les articles', '−'+euros(quote.discount));
  if (aw.length) {
    addRow($('livraisons'), 'Livraison AW', quote.awPort === null ? 'À confirmer' : euros(quote.awPort));
    if (quote.surcharge) addRow($('livraisons'), 'Supplément AW', euros(quote.surcharge));
  }
  if (matterhorn.length) {
    addRow($('livraisons'), 'Livraison Matterhorn (forfait 3 kg)', euros(quote.matterhornPort));
  }
  quote.mode.rows.forEach(line=>modeRow(articles,line));
  quote.lean.rows.forEach(line=>addRow(articles,line.name+' · Réf. '+line.ref+' × '+line.quantity,
    line.amount===null?'À confirmer':euros(line.amount)));
  if (quote.mode.rows.length) {
    $('retour-mode-recap').hidden=false;
    if (quote.mode.discount) addRow($('livraisons'),'Remise Mode de Lux','−'+euros(quote.mode.discount));
    addRow($('livraisons'),'Livraison Mode de Lux (UPS, estimée)',quote.mode.port===null?'À confirmer':euros(quote.mode.port));
    $('checkoutMessage').textContent='Le poids volumétrique final de Mode de Lux reste à confirmer.';
  }
  if (quote.lean.rows.length) addRow($('livraisons'),'Livraison Jeux et jouets (estimée)',quote.lean.delivery===null?'À confirmer':euros(quote.lean.delivery));
  for(const line of quote.electronics.rows){
    addRow(articles,line.name+' · Réf. '+line.id+' × '+line.quantity,euros(line.amount));
    const remove=document.createElement('button');
    remove.type='button';
    remove.textContent='Retirer';
    remove.className='checkout-button';
    remove.onclick=()=>{
      try{electronicsBasket.changeQuantity(localStorage,line.id,-line.quantity);refreshBasket();}
      catch{$('checkoutMessage').textContent='Impossible de mettre à jour le panier.';}
    };
    articles.lastElementChild.append(remove);
  }
  if(quote.electronics.discount) addRow($('livraisons'),'Remise Électronique de 10 %','−'+euros(quote.electronics.discount));
  if(quote.electronics.rows.length){
    addRow($('livraisons'),'Livraison Électronique','À confirmer');
    $('checkoutMessage').textContent='Le montant de la livraison Électronique doit être confirmé avant validation.';
  }
  $('sousTotal').textContent = quote.subtotal===null?'À confirmer':euros(quote.subtotal);
  $('tauxTVA').textContent = 'TVA comprise · ' + quote.rate + ' %';
  $('total').textContent = quote.total === null ? 'À confirmer' : euros(quote.total);
}

function updateButton() {
  $('commander').disabled = quote?.total == null || !form.checkValidity()
    || [...form.querySelectorAll('input[required]:not([type=checkbox])')].some(input => !input.value.trim());
}

function updateForm() {
  confirmation.hidden = true;
  confirmation.textContent = '';
  updateButton();
}

form.addEventListener('input', updateForm);
form.addEventListener('change', event => {
  if (event.target === deliveryCountry) {
    try { localStorage.setItem(deliveryCountryKey, deliveryCountry.value); } catch { /* Continue without persistence. */ }
    refreshBasket();
  }
  updateForm();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  updateButton();
  if ($('commander').disabled) return;

  const name = [$('prenom').value.trim(), $('nom').value.trim()].join(' ');
  const country = $('pays').selectedOptions[0].textContent;
  confirmation.textContent = `${name} · ${country} · Total estimé : ${euros(quote.total)}. Récapitulatif vérifié.`;
  confirmation.hidden = false;
});
async function refreshBasket() {
  await refresh();
  updateForm();
}

window.addEventListener('storage', event => {
  if (event.storageArea !== localStorage) return;
  if (event.key === corvianeBasket.matterhornKey || event.key === null) linkedMatterhorn = '';
  if (event.key === corvianeBasket.awKey || event.key === corvianeBasket.matterhornKey || event.key === modeBasket.key || event.key === leanBasket.key || event.key === electronicsBasket.key || event.key === null) refreshBasket();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshBasket();
});
function loadGardenBasket() {
  if (!corvianeBasket.hasGardenSelection()) return refreshBasket();
  corvianeBasket.loadGarden().then(refreshBasket).catch(()=>{
    $('checkoutMessage').textContent = 'Le catalogue Jardin, maison & déco est momentanément indisponible.';
    $('commander').disabled = true;
  });
}
window.addEventListener('corviane-clp-change',refreshBasket);
window.addEventListener('storage',event=>{
  if (event.storageArea===localStorage && (event.key===corvianeBasket.gardenKey || event.key===null)) loadGardenBasket();
});
try {
  const savedCountry = localStorage.getItem(deliveryCountryKey);
  if (Array.from(deliveryCountry.options).some(option => option.value === savedCountry)) {
    deliveryCountry.value = savedCountry;
    deliveryCountry.dispatchEvent(new Event('corviane-select-sync'));
  }
} catch { /* Keep the default country if storage is unavailable. */ }
loadGardenBasket();
