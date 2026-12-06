import {calculate} from './devis-public.js';
const $ = id => document.getElementById(id);
const euros = cents => new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'}).format(cents / 100);
const form = $('checkoutForm');
const confirmation = $('preview');
const deliveryCountry = $('pays');
const deliveryCountryKey = 'corviane_clp_country';
let quote;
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

function refresh() {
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
    if (!basket.aw.length && !basket.matterhorn.length && !garden.length) {
      articles.textContent = 'Votre panier est vide.';
      $('checkoutMessage').textContent = '';
      return;
    }
    quote = calculate({...basket,garden,country:$('pays').value});
  } catch {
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
  $('sousTotal').textContent = euros(quote.subtotal);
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
    refresh();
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
function refreshBasket() {
  refresh();
  updateForm();
}

window.addEventListener('storage', event => {
  if (event.storageArea !== localStorage) return;
  if (event.key === corvianeBasket.matterhornKey || event.key === null) linkedMatterhorn = '';
  if (event.key === corvianeBasket.awKey || event.key === corvianeBasket.matterhornKey || event.key === null) refreshBasket();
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
