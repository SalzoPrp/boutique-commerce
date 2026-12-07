(() => {
  const pageSize = 36;
  const byId = id => document.getElementById(id);
  const money = new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR'});
  const euros = cents => money.format(cents / 100) + ' TTC';
  const basket = window.corvianeBasket;
  const filters = Array.from(document.querySelectorAll('[data-catalogue]'));
  const query = byId('q');
  const department = byId('rayon-aw');
  const results = byId('resultats');
  const suppliers = ['aw','matterhorn','clp'];
  const names = {aw:'AW',matterhorn:'Matterhorn',clp:'CLP'};
  let catalogue = 'all';
  let page = 0;
  let loaded = false;
  let lists = {};
  let unavailable = [];

  async function load() {
    const data = await Promise.allSettled([
      basket.aw().then(rows => window.corvianePilotPresentation.orderAw(rows).map(p=>{
        const [cover,...fallbackPhotos] = window.corvianePilotPresentation.awPhotos(p);
        return {id:p.sku,name:p.name,category:p.category,cover,fallbackPhotos,price:euros(p.cents),supplier:'aw'};
      })),
      Promise.all([basket.matterhorn(),window.corvianePilotPresentation.loadMatterhornPhotoReferences()]).then(([rows,references]) =>
        rows.map(([id,name,cents,,,,category,source])=>{
          const [cover,...fallbackPhotos] = window.corvianePilotPresentation.matterhornPhotos(id,[source],references)[0] ?? [];
          return {id,name,category,cover,fallbackPhotos,price:euros(cents),supplier:'matterhorn'};
        })),
      basket.loadGarden().then(garden => Object.values(window.corvianeClpCatalogue).map(p=>{
        const cents = garden.priceFor(p,'BE');
        return {id:p.id,name:[p.name,p.color].filter(Boolean).join(' · '),category:p.category,cover:p.photos?.[0],
          price:cents === null ? 'Indisponible en Belgique' : euros(cents),supplier:'clp'};
      }))
    ]);
    lists = Object.fromEntries(data.map((result,index)=>[suppliers[index],result.status === 'fulfilled' ? result.value : []]));
    unavailable = data.flatMap((result,index)=>result.status === 'rejected' ? [names[suppliers[index]]] : []);
    window.corvianePilotPresentation.populateAwDepartments(department, lists.aw);
    loaded = true;
    render();
  }

  function render() {
    if (!loaded) return;
    const term = query.value.trim().toLocaleLowerCase('fr');
    byId('rayons-aw').hidden = catalogue !== 'aw';
    const included = catalogue === 'all' ? suppliers : [catalogue];
    const matching = included.map(supplier => lists[supplier].filter(p=>
      (catalogue !== 'aw' || !department.value || window.corvianePilotPresentation.awDepartment(p.category) === department.value) &&
      (!term || [p.id,p.name,names[p.supplier]].some(value=>String(value).toLocaleLowerCase('fr').includes(term)))));
    const items = [];
    if (matching.length === 1) {
      items.push(...matching[0]);
    } else {
      const length = Math.max(...matching.map(rows=>rows.length));
      for (let index = 0; index < length; index++) {
        for (const rows of matching) if (rows[index]) items.push(rows[index]);
      }
    }

    const pages = Math.ceil(items.length / pageSize);
    const start = page * pageSize;
    results.replaceChildren();
    for (const item of items.slice(start,start + pageSize)) {
      const card = window.corvianePilotPresentation.card({
        ...item, category:[names[item.supplier],item.supplier === 'aw' ? window.corvianePilotPresentation.awDepartment(item.category) : item.category].filter(Boolean).join(' · ')
      });
      card.querySelector('a').href = item.supplier + '/?' + new URLSearchParams({reference:item.id});
      results.append(card);
    }
    const status = pages ? items.length + (items.length === 1 ? ' référence · Page ' : ' références · Page ') + (page + 1) + ' sur ' + pages : 'Aucune référence trouvée.';
    byId('compte').textContent = status + (unavailable.length ? ' Indisponible : ' + unavailable.join(', ') + '.' : '');
    byId('precedent').disabled = page === 0;
    byId('suivant').disabled = page + 1 >= pages;
    filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.catalogue === catalogue)));
  }

  for (const button of filters) button.addEventListener('click',() => {
    catalogue = button.dataset.catalogue;
    page = 0;
    render();
  });
  department.addEventListener('change',() => {page = 0; render();});
  byId('recherche').addEventListener('submit',event => {event.preventDefault(); page = 0; render();});
  byId('precedent').addEventListener('click',() => {if (page > 0) page--; render();});
  byId('suivant').addEventListener('click',() => {page++; render();});
  load();
})();
