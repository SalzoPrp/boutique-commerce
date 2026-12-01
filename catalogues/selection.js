import {calculate} from './devis-public.js';
const $ = id => document.getElementById(id);
const euros = cents => new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'}).format(cents / 100);
let quote;

function selection() {
  const hash = location.hash.startsWith('#matterhorn=') ? location.hash : corvianeBasket.matterhornHash();
  return {
    aw: JSON.parse(localStorage.getItem('corviane_catalogues_aw_selection') || '[]'),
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
    if (!basket.aw.length && !basket.matterhorn.length) {
      articles.textContent = 'Votre panier est vide.';
      $('checkoutMessage').textContent = '';
      return;
    }
    quote = calculate({...basket,country:$('pays').value});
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

$('pays').addEventListener('change', refresh);
refresh();
