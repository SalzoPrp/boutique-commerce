(() => {
  const pageSize = 36;
  const byId = id => document.getElementById(id);
  const money = new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR'});
  const euros = cents => money.format(cents / 100) + ' TTC';
  const basket = window.corvianeBasket;
  const filters = Array.from(document.querySelectorAll('[data-catalogue]'));
  const query = byId('q');
  const ageFilter = byId('age-jouet');
  const department = byId('rayon-aw');
  const subdepartment = byId('sous-rayon-lean');
  const leanSubdepartment = category=>category.split(' / ')[1];
  const results = byId('resultats');
  const suppliers = ['aw','matterhorn','clp','lean'];
  const names = {aw:'AW',matterhorn:'Matterhorn',clp:'CLP',lean:'Jeux et jouets'};
  const presentation = window.corvianePilotPresentation;
  const departments = {aw:presentation.awDepartment,matterhorn:presentation.matterhornDepartment,
    clp:presentation.clpDepartment,lean:category=>category.split(' / ')[0]};
  const params = new URLSearchParams(location.search);
  const toyDepartment = 'Jeux et jouets';
  const rideOnDepartment = 'Véhicules électriques et pièces';
  const rideOnParts = 'Pièces pour véhicules électriques';
  let requestedDepartment = params.get('rayon');
  let catalogue = params.get('catalogue') === 'lean' ? 'lean' : 'all';
  let page = 0;
  let loaded = false;
  let lists = {};
  let unavailable = [];

  const vocabulary = [
    ['ballon','ballons','ball','balls','football','soccer','basketball','balloon','balloons'],
    ['balle','balles','ball','balls'],
    ['gonflable','gonflables','inflatable'],
    ['poupée','poupées','poupee','doll','dolls','lalka','lalki'],
    ['peluche','peluches','plush','cuddly','stuffed'],
    ['voiture','voitures','car','cars','samochod','samochody'],
    ['camion','camions','truck','trucks','lorry'],
    ['tracteur','tracteurs','tractor','tractors'],
    ['moto','motos','motorcycle','motorbike'],
    ['avion','avions','plane','airplane','aircraft','samolot'],
    ['hélicoptère','hélicoptères','helicopter'],
    ['bateau','bateaux','boat','boats','ship','ships'],
    ['télécommandé','télécommandée','télécommande','rc','remote'],
    ['train','trains','railway'],
    ['dinosaure','dinosaures','dinosaur','dinosaurs'],
    ['licorne','licornes','unicorn','unicorns'],
    ['robot','robots','roboty'],
    ['puzzle','puzzles','jigsaw','ukladanka','ukladanki'],
    ['construction','blocks','bricks','klocki'],
    ['cuisine','cuisines','kitchen','kitchens'],
    ['jeu','jeux','game','games','gra','gry'],
    ['jouet','jouets','toy','toys','zabawka','zabawki'],
    ['bébé','bébés','baby','infant','toddler'],
    ['bois','wood','wooden','drewniane'],
    ['ours','nounours','teddy','bear'],
    ['chien','chiens','dog','dogs','pies'],
    ['chat','chats','cat','cats','kot'],
    ['trottinette','trottinettes','scooter'],
    ['vélo','vélos','bike','bicycle'],
    ['draisienne','draisiennes','balance bike'],
    ['piscine','piscines','pool','pools'],
    ['balançoire','balançoires','swing','swings'],
    ['toboggan','toboggans','slide','slides'],
    ['cerf volant','kite','kites'],
    ['cahier','cahiers','notebook','notebooks','zeszyt'],
    ['stylo','stylos','pen','pens','dlugopis'],
    ['crayon','crayons','pencil','pencils','crayon'],
    ['trousse','trousses','pencil case','piornik'],
    ['classeur','classeurs','binder','binders','folder'],
    ['cartable','cartables','backpack','satchel','plecak'],
    ['gomme','gommes','eraser','erasers'],
    ['table','tables','table'],
    ['fauteuil','fauteuils','chair','armchair'],
    ['coiffeuse','coiffeuses','dressing table'],
    ['souris','mouse'],
    ['enceinte','enceintes','speaker','speakers']
  ];
  const normalize = value => String(value ?? '').toLowerCase().normalize('NFD')
    .replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
  const searchAliases = new Map(vocabulary.flatMap(group => group.map(term =>
    [normalize(term), group.map(normalize)])));
  const searchText = new WeakMap();

  function compileSearch(value) {
    const phrase = normalize(value);
    const words = phrase.split(' ').filter(Boolean);
    const alternatives = searchAliases.has(phrase) ? [searchAliases.get(phrase)] :
      words.map(word => searchAliases.get(word) ?? [word]);
    return {phrase, patterns:alternatives.map(group => group.map(term =>
      new RegExp('(?:^| )' + term + '(?:s|es)?(?: |$)')))};
  }

  function matchesSearch(product, search) {
    if (!search.phrase) return true;
    if (!searchText.has(product)) {
      searchText.set(product, normalize([product.id,product.sku,product.name,names[product.supplier],
        product.category,departments[product.supplier](product.category)].join(' ')));
    }
    const text = searchText.get(product);
    return text.includes(search.phrase) || search.patterns.every(group=>group.some(pattern=>pattern.test(text)));
  }

  async function load() {
    const data = await Promise.allSettled([
      basket.aw().then(rows => window.corvianePilotPresentation.orderAw(rows).map(p=>{
        const [cover,...fallbackPhotos] = window.corvianePilotPresentation.awPhotos(p);
        return {id:p.sku,name:p.name,category:p.category,cover,fallbackPhotos,price:euros(p.cents),supplier:'aw'};
      })),
      Promise.all([basket.matterhorn(),window.corvianePilotPresentation.loadMatterhornPhotoReferences()]).then(([rows,references]) =>
        presentation.spreadProducts(rows, row=>departments.matterhorn(row[6]), row=>row[3]>0).map(([id,name,cents,,,,category,source])=>{
          const [cover,...fallbackPhotos] = window.corvianePilotPresentation.matterhornPhotos(id,[source],references)[0] ?? [];
          return {id,name,category,cover,fallbackPhotos,price:euros(cents),supplier:'matterhorn'};
        })),
      basket.loadGarden().then(garden => presentation.spreadProducts(Object.values(window.corvianeClpCatalogue), p=>departments.clp(p.category), p=>p.stock>0 && garden.priceFor(p,'BE') !== null).map(p=>{
        const cents = garden.priceFor(p,'BE');
        return {id:p.id,name:[p.name,p.color].filter(Boolean).join(' · '),category:p.category,cover:p.photos?.[0],
          price:cents === null ? 'Indisponible en Belgique' : euros(cents),supplier:'clp'};
      })),
      fetch('lean/data/index.json').then(response=>{
        if (!response.ok) throw new Error('Catalogue indisponible');
        return response.json();
      }).then(rows=>rows.map(([id,sku,name,category,[cover,...fallbackPhotos],age])=>
        ({id,sku,name,category,cover,fallbackPhotos,age,price:'Prix à vérifier',supplier:'lean'})))
    ]);
    lists = Object.fromEntries(data.map((result,index)=>[suppliers[index],result.status === 'fulfilled' ? result.value : []]));
    unavailable = data.flatMap((result,index)=>result.status === 'rejected' ? [names[suppliers[index]]] : []);
    loaded = true;
    updateDepartments(requestedDepartment);
    render();
  }

  function updateDepartments(initialDepartment) {
    const source = catalogue === 'all' ? 'lean' : catalogue;
    const categories = catalogue === 'lean' ? [] : lists[source].map(p=>departments[source](p.category));
    presentation.populateDepartments(department,categories);
    if (categories.includes(initialDepartment)) department.value = initialDepartment;
    updateLeanSubdepartments();
  }

  function updateLeanSubdepartments() {
    const selected = catalogue === 'lean' ? toyDepartment : department.value;
    const active = (catalogue === 'lean' || catalogue === 'all') && Boolean(selected);
    byId('sous-rayons-lean').hidden = !active;
    if (active) {
      const categories = lists.lean.filter(p=>departments.lean(p.category) === selected)
        .map(p=>leanSubdepartment(p.category)).filter(Boolean);
      presentation.populateDepartments(subdepartment,categories);
    }
    subdepartment.value = '';
  }

  function matchesAge(age, index = ageFilter.selectedIndex) {
    const value = ageFilter.options[index].value;
    if (!value) return true;
    if (value === 'unknown') return !age;
    const minimum = Number(value);
    const maximum = Number(ageFilter.options[index + 1]?.value);
    return age && age[0] >= minimum && (Number.isNaN(maximum) || age[0] < maximum);
  }

  function resetFilter(select) {
    select.value = '';
    select.dispatchEvent(new Event('corviane-select-sync'));
  }

  function keepCompatibleFilters() {
    if (!loaded || !ageFilter.value || !subdepartment.value) return;
    const selected = catalogue === 'lean' ? toyDepartment : department.value;
    if (selected !== toyDepartment && selected !== rideOnDepartment) return;
    const compatible = subdepartment.value !== rideOnParts && lists.lean.some(product =>
      departments.lean(product.category) === selected &&
      leanSubdepartment(product.category) === subdepartment.value &&
      matchesAge(product.age));
    if (!compatible) resetFilter(ageFilter);
  }

  function render(expandSearch = false) {
    if (!loaded) return;
    const search = compileSearch(query.value);
    byId('rayons-aw').hidden = catalogue === 'lean';
    const selected = catalogue === 'lean' ? toyDepartment : department.value;
    const showAge = selected === toyDepartment ||
      (selected === rideOnDepartment && subdepartment.value !== rideOnParts);
    byId('ages-jouets').hidden = !showAge;
    if (showAge) {
      const products = lists.lean.filter(product =>
        departments.lean(product.category) === selected && leanSubdepartment(product.category) !== rideOnParts);
      Array.from(ageFilter.options).forEach((option,index) => {
        const disabled = Boolean(option.value) && !products.some(product => matchesAge(product.age,index));
        if (option.disabled !== disabled) option.disabled = disabled;
      });
      if (ageFilter.selectedOptions[0]?.disabled) resetFilter(ageFilter);
    } else if (ageFilter.value) resetFilter(ageFilter);
    results.dataset.rayon = selected;
    const included = catalogue === 'all' ? (selected ? ['lean'] : suppliers) : [catalogue];
    byId('mention-prix').hidden = included.length === 1 && included[0] === 'lean';
    const matching = included.map(supplier => lists[supplier].filter(p=>
      (!selected || departments[supplier](p.category) === selected) &&
      (selected !== rideOnDepartment || subdepartment.value === rideOnParts || leanSubdepartment(p.category) !== rideOnParts) &&
      (!showAge || !ageFilter.value || (leanSubdepartment(p.category) !== rideOnParts && matchesAge(p.age))) &&
      (supplier !== 'lean' || !subdepartment.value || leanSubdepartment(p.category) === subdepartment.value) &&
      matchesSearch(p,search)));
    if (expandSearch && search.phrase && !matching.some(rows=>rows.length)) {
      if ((subdepartment.value || ageFilter.value) &&
          included.some(supplier=>lists[supplier].some(product=>
            (!selected || departments[supplier](product.category) === selected) &&
            (selected !== rideOnDepartment || leanSubdepartment(product.category) !== rideOnParts) &&
            matchesSearch(product,search)))) {
        resetFilter(subdepartment);
        resetFilter(ageFilter);
        return render();
      }
      if ((catalogue !== 'all' || selected) &&
          suppliers.some(supplier=>lists[supplier].some(product=>matchesSearch(product,search)))) {
        catalogue = 'all';
        requestedDepartment = '';
        updateDepartments();
        return render();
      }
    }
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
        ...item, ageLabel:item.age?.[1], category:item.supplier === 'lean' ? item.category :
          [names[item.supplier],departments[item.supplier](item.category)].filter(Boolean).join(' · ')
      });
      card.querySelector('a').href = item.supplier + '/?' + new URLSearchParams({reference:item.id});
      results.append(card);
    }
    const status = pages ? items.length + (items.length === 1 ? ' référence · Page ' : ' références · Page ') + (page + 1) + ' sur ' + pages : 'Aucune référence trouvée.';
    byId('compte').textContent = status + (unavailable.length ? ' Indisponible : ' + unavailable.join(', ') + '.' : '');
    byId('precedent').disabled = page === 0;
    byId('suivant').disabled = page + 1 >= pages;
    const directDepartment = filters.some(button=>button.dataset.catalogue === catalogue && button.dataset.rayon === selected);
    filters.forEach(button => {
      const active = button.dataset.catalogue === catalogue &&
        (directDepartment ? button.dataset.rayon === selected : !button.dataset.rayon);
      button.setAttribute('aria-pressed',String(active));
    });
  }

  for (const button of filters) button.addEventListener('click',() => {
    catalogue = button.dataset.catalogue;
    page = 0;
    requestedDepartment = button.dataset.rayon;
    if (catalogue === 'lean') {
      resetFilter(ageFilter);
      query.value = '';
    }
    if (loaded) updateDepartments(requestedDepartment);
    render();
  });
  department.addEventListener('change',() => {page = 0; if (loaded) updateLeanSubdepartments(); render();});
  ageFilter.addEventListener('change', () => {
    page = 0;
    resetFilter(subdepartment);
    query.value = '';
    render();
    requestAnimationFrame(() => {
      const status = byId('compte');
      status.focus({preventScroll:true});
      status.scrollIntoView({block:'start',behavior:'instant'});
    });
  });
  subdepartment.addEventListener('change', () => {
    page = 0;
    keepCompatibleFilters();
    render();
  });
  let searchTimer;
  query.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      page = 0;
      render(normalize(query.value).length >= 3);
    },180);
  });
  byId('recherche').addEventListener('submit',event => {
    event.preventDefault();
    clearTimeout(searchTimer);
    page = 0;
    render(true);
  });
  function changePage(step) {
    page += step;
    render();
    byId('titre-catalogues').focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  }

  byId('precedent').addEventListener('click',() => changePage(-1));
  byId('suivant').addEventListener('click',() => changePage(1));
  load();
})();
