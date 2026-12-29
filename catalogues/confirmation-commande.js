import {removePaidSelection} from './panier-paye.js';
const endpoint = 'https://corviane-commandes-production.vercel.app/api/checkout-mixte';
const reference = new URLSearchParams(location.search).get('commande');
const valid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(reference ?? '');
const status = document.getElementById('statut');
const details = document.getElementById('reference');
const retry = document.getElementById('actualiser');
const basket = document.getElementById('panier');
const euro = new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'});

async function update() {
  retry.disabled = true;
  try {
    const response = await fetch(endpoint + '?commande=' + encodeURIComponent(reference), {cache: 'no-store'});
    if (!response.ok) throw new Error('Statut indisponible');
    const order = await response.json();
    if (order.orderId !== reference || !Number.isSafeInteger(order.total)) throw new Error('Statut invalide');
    details.textContent = 'Commande ' + reference.slice(0, 8).toUpperCase() + ' · ' + euro.format(order.total / 100);
    details.hidden = false;
    if (order.status === 'paid') {
      status.textContent = 'Paiement confirmé. Merci pour votre commande.';
      try { await removePaidSelection(reference); } catch { /* The confirmed payment remains valid if the browser blocks storage. */ }
      retry.hidden = true;
    } else if (['failed', 'canceled', 'expired'].includes(order.status)) {
      status.textContent = 'Le paiement n’a pas abouti. Vous pouvez retourner à votre panier.';
      basket.hidden = false;
      retry.hidden = true;
    } else {
      status.textContent = 'Votre paiement est en attente de confirmation.';
    }
  } catch {
    status.textContent = 'La vérification est momentanément indisponible. Actualisez le statut avant de refaire un paiement.';
  } finally {
    retry.disabled = false;
  }
}

if (valid) {
  retry.hidden = false;
  retry.addEventListener('click', update);
  update();
} else {
  status.textContent = 'La référence de commande est manquante ou invalide.';
}
