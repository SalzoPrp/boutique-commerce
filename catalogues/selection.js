import {rememberPaidSelection} from './panier-paye.js';
import {calculate} from './devis-public.js';
import {combineQuotes, extraQuotes} from './devis-catalogues.js?v=port-electronique';
import {standardVat} from './tva-panier.js';
import * as electronicsBasket from './mediamax/panier.js';
const $ = id => document.getElementById(id);
const euros = cents => new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'}).format(cents / 100);
const form = $('checkoutForm');
const confirmation = $('preview');
const deliveryCountry = $('pays');
const deliveryCountryKey = 'corviane_clp_country';
const endpoint = 'https://corviane-commandes-production.vercel.app/api/checkout-mixte';
let paymentAvailable = false;
let modeStockBlocked = false;
let paymentPending = false;
let paymentAttempt;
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
  modeStockBlocked = false;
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
    quote=combineQuotes(base,extra);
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
  if (quote.garden.length) addRow($('livraisons'), 'Livraison Jardin, maison & déco', quote.gardenPort === null ? 'Indisponible pour cette destination' : euros(quote.gardenPort));
  if (quote.discount) addRow($('livraisons'), 'Remise de 10 % sur les articles', '−'+euros(quote.discount));
  if (aw.length) {
    addRow($('livraisons'), 'Livraison AW', quote.awPort === null ? 'Hors barème de livraison' : euros(quote.awPort));
    if (quote.surcharge) addRow($('livraisons'), 'Supplément AW', euros(quote.surcharge));
  }
  if (matterhorn.length) {
    addRow($('livraisons'), 'Livraison Matterhorn (forfait 3 kg)', euros(quote.matterhornPort));
  }
  quote.mode.rows.forEach(line=>modeRow(articles,line));
  if (quote.mode.rows.length && location.origin==='https://corviane.eu') {
    modeStockBlocked=true;
    const modeLines=quote.mode.rows;
    window.corvianeGriffatiStock().then(({quantities})=>{
      if (version!==refreshVersion) return;
      modeStockBlocked=modeLines.some(({variant,quantity})=>quantity>(quantities[variant.id]??0));
      if(modeStockBlocked) $('checkoutMessage').textContent='Une taille Mode de Lux n’est plus disponible à cette quantité. Retirez ou réduisez les articles concernés.';
      updateButton();
    }).catch(()=>{
      if (version!==refreshVersion) return;
      $('checkoutMessage').textContent='Le stock Mode de Lux ne peut pas être vérifié pour le moment.';
      updateButton();
    });
  }
  for (const line of quote.lean.rows) {
    addRow(articles,line.name+' · Réf. '+line.ref+' × '+line.quantity,
      line.amount===null?'Prix indisponible':euros(line.amount));
    const remove=document.createElement('button');
    remove.type='button';
    remove.textContent='Retirer';
    remove.className='checkout-button';
    remove.onclick=()=>{
      if (leanBasket.setQuantity(line.ref,0)) refreshBasket();
      else $('checkoutMessage').textContent='Impossible de mettre à jour le panier.';
    };
    articles.lastElementChild.append(remove);
  }
  if (quote.mode.rows.length) {
    $('retour-mode-recap').hidden=false;
    if (quote.mode.discount) addRow($('livraisons'),'Remise Mode de Lux','−'+euros(quote.mode.discount));
    addRow($('livraisons'),'Livraison Mode de Lux (UPS, estimée)',quote.mode.port===null?'Hors barème de livraison':euros(quote.mode.port));
  }
  if (quote.lean.rows.length) addRow($('livraisons'),'Livraison Jeux et jouets (estimée)',quote.lean.delivery===null?'Livraison indisponible pour cette sélection':euros(quote.lean.delivery));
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
    addRow($('livraisons'),'Livraison Électronique',euros(quote.electronics.delivery));
  }
  $('sousTotal').textContent = quote.subtotal===null?'À confirmer':euros(quote.subtotal);
  $('tauxTVA').textContent = 'TVA comprise · ' + quote.rate + ' %';
  $('total').textContent = quote.total === null ? 'Commande indisponible' : euros(quote.total);
  if (quote.total === null) {
    $('checkoutMessage').textContent='Vérifiez les lignes de livraison ci-dessus. Retirez les articles indisponibles ou réduisez les quantités qui dépassent le barème.';
  }
}

function updateButton() {
  const hasMode = Boolean(quote?.mode?.rows.length);
  const fields = $('adresse-griffati');
  fields.hidden = !hasMode;
  fields.style.display = hasMode ? '' : 'none';
  $('griffati-numero').required = hasMode && paymentAvailable;
  $('griffati-region').required = hasMode && paymentAvailable;
  $('adresse').labels[0].textContent = hasMode ? 'Nom de la rue *' : 'Rue et numéro *';
  $('commander').disabled = paymentPending || (paymentAvailable && modeStockBlocked) || quote?.total == null || !form.checkValidity()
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
form.addEventListener('submit', async event => {
  event.preventDefault();
  updateButton();
  if ($('commander').disabled) return;

  if (paymentAvailable) {
    await startPayment();
    return;
  }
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

async function startPayment() {
  paymentPending = true;
  updateButton();
  $('checkoutMessage').textContent = 'Ouverture du paiement sécurisé…';
  let navigating = false;
  try {
    const country = deliveryCountry.value;
    const field = id => $(id).value.trim();
    const modeDelivery = quote.mode.rows.length ? {
      streetName: field('adresse'),
      houseNumber: field('griffati-numero'),
      province: field('griffati-region')
    } : undefined;
    const payload = {
      mode: 'live',
      conditionsAcceptees: $('conditions').checked,
      totalAffiche: quote.total,
      selection: {
        ...selection(),
        country,
        clp: quote.garden.map(({product, quantity}) => [product.id, quantity]),
        mode: quote.mode.rows.map(({variant, quantity}) => [variant.id, quantity]),
        lean: quote.lean.rows.map(({ref, quantity}) => [ref, quantity]),
        electronics: quote.electronics.rows.map(({id, quantity}) => [id, quantity])
      },
      client: {
        email: field('email'),
        phone: field('telephone'),
        ...(modeDelivery ? {griffati:modeDelivery} : {}),
        shipping: {
          firstName: field('prenom'),
          lastName: field('nom'),
          street: modeDelivery ? modeDelivery.streetName+' '+modeDelivery.houseNumber : field('adresse'),
          postalCode: field('codePostal'),
          city: field('ville'),
          country
        }
      }
    };
    const fingerprint = JSON.stringify(payload);
    if (paymentAttempt?.fingerprint !== fingerprint) {
      paymentAttempt = {fingerprint, id: crypto.randomUUID()};
    }
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...payload, orderId: paymentAttempt.id})
    });
    if (!response.ok) throw new Error('Paiement indisponible');
    const result = await response.json();
    try { rememberPaidSelection(paymentAttempt.id, payload.selection); } catch { /* Payment can continue if browser storage is unavailable. */ }
    if (result.status === 'paid' && result.orderId === paymentAttempt.id) {
      location.assign('confirmation-commande.html?commande=' + result.orderId);
    } else {
      const checkout = new URL(result.checkoutUrl);
      if (checkout.protocol !== 'https:' || checkout.port || checkout.username || checkout.password
          || (checkout.hostname !== 'mollie.com' && !checkout.hostname.endsWith('.mollie.com'))) throw new Error('Adresse de paiement invalide');
      location.assign(checkout.href);
    }
    navigating = true;
  } catch {
    $('checkoutMessage').textContent = 'Le paiement n’a pas pu être ouvert. Vérifiez le panier puis réessayez.';
  } finally {
    if (!navigating) {
      paymentPending = false;
      updateButton();
    }
  }
}

fetch(endpoint, {cache: 'no-store'}).then(async response => {
  if (!response.ok || (await response.json()).available !== true) return;
  paymentAvailable = true;
  $('paiement-info').textContent = 'Vous serez redirigé vers Mollie pour régler votre commande.';
  $('commander').textContent = 'Commander et payer';
  updateButton();
}).catch(() => {});

window.addEventListener('pageshow', event => {
  if (event.persisted) {
    paymentPending = false;
    updateButton();
  }
});
