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
  const toyGroups = new Map([
    ['Éveil et premiers jeux',['Jouets d’éveil','Jeux sensoriels','Jouets de bain','Chevaux à bascule','Balles pour piscines à balles']],
    ['Poupées et peluches',['Poupées','Peluches','Mobilier pour poupées','Poussettes pour poupées','Animaux interactifs']],
    ['Véhicules et drones',['Drones','Modèles radiocommandés','Avions et hélicoptères','Bateaux miniatures','Coffrets de véhicules','Motos miniatures','Tracteurs miniatures','Trains et circuits','Voitures miniatures']],
    ['Construction et découvertes',['Jeux de construction','Jouets en bois','Espace','Dinosaures','Figurines','Tableaux pour enfants']],
    ['Jeux de société et puzzles',['Jeux de société et d’adresse','Jeux de cartes','Puzzles']],
    ['Imitation et déguisements',['Cuisines et appareils d’imitation','Meubles et jeux d’imitation','Jeux de beauté','Jeux de docteur','Jeux de marchande','Déguisements et accessoires']],
    ['Plein air',['Jeux de plein air','Jeux de sable','Bulles de savon','Moulins à vent et ventilateurs pour enfants','Pistolets-jouets']],
    ['Musique et électronique',['Jeux et instruments musicaux','Tapis de danse','Projecteurs pour enfants','Robots']],
    ['Autres jouets',['Autres jouets','Gadgets et petits jeux']]
  ]);
  let activeToyGroup = '';

  const homeDepartment = 'Maison & Déco';
  const gardenDepartment = 'Jardin & Extérieur';
  const giftsDepartment = 'Bien-être & Cadeaux';
  const sharedDepartments = new Set([homeDepartment,gardenDepartment,giftsDepartment]);
  const homeAccessory = 'Accessoires pour la maison';
  const bathroom = 'Salle de bain';
  const bathroomAccessories = /\b(?:soap dishes?|soap dispensers?|toothbrush holders?|bath mats?|shower curtains?|towel rails?|toilet brush(?:es)?|porte[- ]savon|distributeurs? de savon|tapis de bain|rideaux de douche|porte[- ]serviettes?)\b/i;
  const clpGarden = new Set(['Mobilier de jardin','Bains de soleil','Arches et structures de jardin','Pavillons et tonnelles']);
  const clpFurniture = new Set(['Tabourets de bar','Chaises de salle à manger','Chaises de bureau','Chaises visiteurs','Tables','Canapés','Lits','Bureaux','Coiffeuses']);
  const awGifts = new Map([
    ['Aromatherapy','Aromathérapie'],['Incense and Burners','Encens'],['Bath & Body','Bain et soins'],
    ['Packaging','Emballages cadeaux'],['Artisan Tea','Thés'],['Fragrance','Parfums d’intérieur'],
    ['Crystals & Esoterics','Cristaux et ésotérisme']
  ]);
  const privateLocation = new WeakMap();

  function locationFor(product) {
    if (privateLocation.has(product)) return privateLocation.get(product);
    const {supplier,category,name} = product;
    let location = null;
    const inHome = sub => [homeDepartment,sub];
    const inGarden = sub => [gardenDepartment,sub];
    if (supplier === 'lean') {
      location = category.split(' / ');
      if (location[0] === homeDepartment && bathroomAccessories.test(name)) location = inHome(bathroom);
    } else if (supplier === 'aw') {
      if (category === 'Home & Garden') {
        if (/\b(?:garden|outdoor|bird\s*(?:feeder|house|bath)|wind[ -]?chimes?|watering cans?|planters?|plant pots?)\b/i.test(name)) {
          location = inGarden(/\b(?:watering cans?|planters?|plant pots?|garden tools?)\b/i.test(name) ? 'Jardinage' : 'Extérieur');
        } else if (bathroomAccessories.test(name)) {
          location = inHome(bathroom);
        } else if (/\b(?:cutlery|coasters?|mugs?|cups?|kitchen|tea[ -]?pots?|serving trays?|bowls?|chopping boards?|plates?|dinnerware|tableware)\b/i.test(name)) {
          location = inHome('Cuisine');
        } else if (/\b(?:storage|organi[sz]ers?|shelving|baskets?|boxes?|racks?)\b/i.test(name)) {
          location = inHome('Rangement');
        } else if (/\b(?:tables?|stools?|chairs?|cabinets?|benches|shelves)\b/i.test(name)) {
          location = inHome('Mobilier');
        } else if (/\b(?:ornaments?|figurines?|decor(?:ation|ative)?|sculptures?|statues?|clocks?|mirrors?|vases?|frames?|cushions?|throws?|garlands?|lights?|lamps?|candles?|lanterns?|dream ?catchers?|macram[eé]|suncatchers?)\b/i.test(name)) {
          location = inHome('Décoration');
        } else {
          location = inHome(homeAccessory);
        }
      } else if (category === 'Candles & Holders') {
        location = /\b(?:outdoor|garden)\b/i.test(name) ? inGarden('Extérieur') : inHome('Décoration');
      } else if (category === 'Artisan Tea' && /\btea[ -]?pots?\b/i.test(name)) {
        location = inHome('Cuisine');
      } else if (awGifts.has(category) && !/\b(?:car diffusers?|car fragrance|car air fresheners?|car vent clips?)\b/i.test(name)) {
        location = [giftsDepartment,awGifts.get(category)];
      }
    } else if (supplier === 'clp') {
      if (clpGarden.has(category) || /\b(?:mobilier de jardin|chaise de jardin|table de jardin|canapé de jardin|salon de jardin|gartentisch|gartenstuhl|gartenbank|rosenbogen|pflanzkasten)\b/i.test(name)) {
        location = inGarden(clpGarden.has(category) ? departments.clp(category) : 'Extérieur');
      } else if (category === 'Portants et patères' || category === 'Étagères et bibliothèques') {
        location = inHome('Rangement');
      } else if (category === 'Accessoires de salle de bain' || category === 'Miroirs de salle de bain') {
        location = inHome(bathroom);
      } else if (category === 'Accessoires décoratifs') {
        location = inHome('Décoration');
      } else if (clpFurniture.has(category) || category === 'Autres meubles') {
        location = inHome('Mobilier');
      }
    }
    privateLocation.set(product,location);
    return location;
  }

  function productMatchesDepartment(product, selected) {
    if (!selected) return true;
    if (catalogue === 'all' && sharedDepartments.has(selected)) return locationFor(product)?.[0] === selected;
    return departments[product.supplier](product.category) === selected;
  }

  const categoryKey = product => product.supplier + '/' + product.id;

  const rideOnDepartment = 'Véhicules électriques et pièces';
  const rideOnParts = 'Pièces pour véhicules électriques';
  let requestedDepartment = params.get('rayon');
  let catalogue = params.get('catalogue') === 'lean' ? 'lean' : 'all';
  let page = 0;
  let loaded = false;
  let lists = {};
  let unavailable = [];

  let multilingual = {vocabulary:[], categories:{}, supplierCategories:{}, productCategories:{}, supplierFilterNames:{}};
  const normalize = value => String(value ?? '').toLowerCase().normalize('NFD')
    .replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
  const searchAliases = new Map();

  function registerSearchVocabulary() {
    for (const group of multilingual.vocabulary) {
      const terms = group.map(normalize).filter(Boolean);
      for (const term of terms) {
        searchAliases.set(term, [...new Set([...(searchAliases.get(term) ?? []), ...terms])]);
      }
    }
  }

  const searchText = new WeakMap();

  function compileSearch(value) {
    const phrase = normalize(value);
    const words = phrase.split(' ').filter(Boolean);
    const alternatives = searchAliases.has(phrase) ? [searchAliases.get(phrase)] :
      words.map(word => searchAliases.get(word) ?? [word]);
    return {phrase, known:words.some(word=>searchAliases.has(word)) || searchAliases.has(phrase), patterns:alternatives.map(group => group.map(term =>
      new RegExp('(?:^| )' + term + '(?:s|es)?(?: |$)')))};
  }

  function matchesSearch(product, search) {
    if (!search.phrase) return true;
    if (!searchText.has(product)) {
      const departmentName = departments[product.supplier](product.category);
      const labels = multilingual.categories[product.supplier] ?? {};
      const supplierLabels = product.supplier === 'lean'
        ? (multilingual.productCategories[product.id] ?? []).flatMap(id=>multilingual.supplierCategories[id] ?? [])
        : [];
      searchText.set(product, normalize([product.id,product.sku,product.name,names[product.supplier],
        product.category,departmentName,...(locationFor(product) ?? []),...(labels[product.category] ?? []),...(labels[departmentName] ?? []),
        ...supplierLabels].join(' ')));
    }
    const text = searchText.get(product);
    return (!search.known && text.includes(search.phrase)) || search.patterns.every(group=>group.some(pattern=>pattern.test(text)));
  }

  async function load() {
    const vocabularyRequest = fetch('recherche-multilingue.json').then(response=>{
      if (!response.ok) throw new Error('Dictionnaire de recherche indisponible');
      return response.json();
    }).catch(()=>multilingual);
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
    multilingual = await vocabularyRequest;
    registerSearchVocabulary();
    lists = Object.fromEntries(data.map((result,index)=>[suppliers[index],result.status === 'fulfilled' ? result.value : []]));
    unavailable = data.flatMap((result,index)=>result.status === 'rejected' ? [names[suppliers[index]]] : []);
    loaded = true;
    updateDepartments(requestedDepartment);
    const initialCategory = params.get('categorie');
    if (requestedDepartment === params.get('rayon') && categoryChoices.has(initialCategory)) {
      subdepartment.value = initialCategory;
      if (catalogue === 'lean' || department.value === toyDepartment) {
        activeToyGroup = [...toyGroups].find(([,labels])=>labels.includes(initialCategory))?.[0] ?? '';
        showToyCategories();
      }
      subdepartment.dispatchEvent(new Event('corviane-select-sync'));
    }
    showVisibleDepartments();
    render();
  }

  function updateDepartments(initialDepartment) {
    const source = catalogue === 'all' ? 'lean' : catalogue;
    const categories = catalogue === 'lean' ? [] : lists[source].map(p=>departments[source](p.category));
    if (catalogue === 'all') categories.push(...sharedDepartments);
    presentation.populateDepartments(department,categories);
    if (categories.includes(initialDepartment)) department.value = initialDepartment;
    updateLeanSubdepartments();
  }

  const categoryChoices = new Map();
  function addCategory(label, product) {
    if (!label) return;
    if (!categoryChoices.has(label)) categoryChoices.set(label,new Set());
    categoryChoices.get(label).add(categoryKey(product));
  }

  function showOptionButtons(container, options, onClick) {
    const buttons = options.map(([value,label]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.optionValue = value;
      button.textContent = label;
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click',()=>onClick(value));
      return button;
    });
    container.replaceChildren(...buttons);
  }

  function showToyCategories() {
    const row = byId('liens-categories');
    const categories = (toyGroups.get(activeToyGroup) ?? []).filter(label=>categoryChoices.has(label));
    row.hidden = !categories.length;
    showOptionButtons(row, [['','Toute la famille'],...categories.map(label=>[label,label])], value=>{
      subdepartment.value = value;
      subdepartment.dispatchEvent(new Event('change'));
    });
  }

  function updateLeanSubdepartments() {
    const selected = catalogue === 'lean' ? toyDepartment : department.value;
    const active = (catalogue === 'lean' || catalogue === 'all') && Boolean(selected);
    const supplierCategories = catalogue !== 'all' && catalogue !== 'lean';
    byId('categories-rayon').hidden = !active && !supplierCategories;
    categoryChoices.clear();
    activeToyGroup = '';
    byId('familles-jouets').hidden = selected !== toyDepartment;
    byId('liens-categories').hidden = false;
    if (active) {
      const shared = catalogue === 'all' && sharedDepartments.has(selected);
      const products = (shared ? suppliers.flatMap(supplier=>lists[supplier]) : lists.lean)
        .filter(product=>productMatchesDepartment(product,selected));
      for (const product of products) addCategory(shared ? locationFor(product)?.[1] : leanSubdepartment(product.category),product);
      const nativeLabels = new Map([...categoryChoices.keys()].map(label=>[normalize(label),label]));
      for (const product of shared || selected === toyDepartment ? [] : products) {
        for (const id of multilingual.productCategories[product.id] ?? []) {
          const label = multilingual.supplierFilterNames?.[id];
          if (!label || normalize(label) === normalize(selected) ||
              (selected === rideOnDepartment && leanSubdepartment(product.category) === rideOnParts)) continue;
          addCategory(nativeLabels.get(normalize(label)) ?? label,product);
        }
      }
      presentation.populateDepartments(subdepartment,[...categoryChoices.keys()]);
      if (selected === toyDepartment) {
        const mapped = new Set([...toyGroups.values()].flat());
        const extra = [...categoryChoices.keys()].filter(label=>!mapped.has(label));
        toyGroups.set('Autres jouets',[...new Set([...toyGroups.get('Autres jouets'),...extra])]);
        const families = [...toyGroups].filter(([,categories])=>categories.some(label=>categoryChoices.has(label)));
        showOptionButtons(byId('familles-jouets'),[['','Tous'],...families.map(([label])=>[label,label])],value=>{
          activeToyGroup = value;
          page = 0;
          resetFilter(subdepartment);
          resetFilter(ageFilter);
          showToyCategories();
          render();
        });
        showToyCategories();
      } else {
        showOptionButtons(byId('liens-categories'),Array.from(subdepartment.options,option=>[option.value,option.text]),
          value => {
            subdepartment.value = value;
            subdepartment.dispatchEvent(new Event('change'));
          });
      }
    } else if (supplierCategories) {
      showOptionButtons(byId('liens-categories'), Array.from(department.options, option=>
        [option.value,option.value ? option.text : 'Tous']), value=>{
        department.value = value;
        page = 0;
        render();
      });
    }
    resetFilter(subdepartment);
  }

  function showVisibleDepartments() {
    const direct = new Set([toyDepartment,...filters.map(button=>button.dataset.rayon)]);
    const other = [...new Set(lists.lean.map(product=>departments.lean(product.category)))]
      .filter(label=>!direct.has(label) && label !== 'À vérifier')
      .sort((a,b)=>a.localeCompare(b,'fr'));
    byId('rayons-visibles').hidden = !other.length;
    showOptionButtons(byId('liens-rayons'),other.map(label=>[label,label]),label=>{
      clearTimeout(searchTimer);
      catalogue = 'all';
      requestedDepartment = label;
      query.value = '';
      page = 0;
      resetFilter(ageFilter);
      updateDepartments(label);
      render();
    });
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
      categoryChoices.get(subdepartment.value)?.has(categoryKey(product)) &&
      matchesAge(product.age));
    if (!compatible) resetFilter(ageFilter);
  }

  function render() {
    if (!loaded) return;
    const search = compileSearch(query.value);
    const selected = catalogue === 'lean' ? toyDepartment : department.value;
    const showAge = selected === toyDepartment ||
      (selected === rideOnDepartment && subdepartment.value !== rideOnParts);
    byId('liens-ages').hidden = !showAge;
    if (showAge) {
      const products = lists.lean.filter(product =>
        departments.lean(product.category) === selected && leanSubdepartment(product.category) !== rideOnParts);
      Array.from(ageFilter.options).forEach((option,index) => {
        const disabled = Boolean(option.value) && !products.some(product => matchesAge(product.age,index));
        if (option.disabled !== disabled) option.disabled = disabled;
      });
      if (ageFilter.selectedOptions[0]?.disabled) resetFilter(ageFilter);
    } else if (ageFilter.value) resetFilter(ageFilter);
    if (showAge) {
      const row = byId('liens-ages');
      const options = Array.from(ageFilter.options);
      if (!row.children.length) {
        showOptionButtons(row,options.map(option=>[option.value,option.text]),value=>{
          ageFilter.value = value;
          ageFilter.dispatchEvent(new Event('change'));
        });
      }
      Array.from(row.children).forEach((button,index)=>{
        button.disabled = options[index].disabled;
        button.setAttribute('aria-pressed',String(options[index].value === ageFilter.value));
      });
    }
    const familyCategories = selected === toyDepartment && activeToyGroup ? toyGroups.get(activeToyGroup) : null;
    results.dataset.rayon = selected;
    const included = catalogue === 'all' ? (selected && !sharedDepartments.has(selected) ? ['lean'] : suppliers) : [catalogue];
    byId('mention-prix').hidden = included.length === 1 && included[0] === 'lean';
    const matching = included.map(supplier => lists[supplier].filter(p=>
      productMatchesDepartment(p,selected) &&
      (selected !== rideOnDepartment || subdepartment.value === rideOnParts || leanSubdepartment(p.category) !== rideOnParts) &&
      (!showAge || !ageFilter.value || (leanSubdepartment(p.category) !== rideOnParts && matchesAge(p.age))) &&
      (!familyCategories || familyCategories.includes(leanSubdepartment(p.category))) &&
      (!subdepartment.value || categoryChoices.get(subdepartment.value)?.has(categoryKey(p))) &&
      matchesSearch(p,search)));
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
        ...item, ageLabel:item.age?.[1], category:sharedDepartments.has(selected) ? locationFor(item).join(' / ') : item.supplier === 'lean' ? item.category :
          [names[item.supplier],departments[item.supplier](item.category)].filter(Boolean).join(' · ')
      });
      card.querySelector('a').href = item.supplier + '/?' + new URLSearchParams({reference:item.id});
      results.append(card);
    }
    const status = pages ? items.length + (items.length === 1 ? ' référence · Page ' : ' références · Page ') + (page + 1) + ' sur ' + pages : 'Aucune référence trouvée.';
    byId('compte').textContent = status + (unavailable.length ? ' Indisponible : ' + unavailable.join(', ') + '.' : '');
    byId('precedent').disabled = page === 0;
    byId('suivant').disabled = page + 1 >= pages;
    for (const button of byId('familles-jouets').children) {
      button.setAttribute('aria-pressed',String(button.dataset.optionValue === activeToyGroup));
    }
    const activeCategory = catalogue !== 'all' && catalogue !== 'lean' ? department.value : subdepartment.value;
    for (const button of byId('liens-categories').children) {
      button.setAttribute('aria-pressed',String(button.dataset.optionValue === activeCategory));
    }
    for (const button of byId('liens-rayons').children) {
      button.setAttribute('aria-pressed',String(catalogue === 'all' && button.dataset.optionValue === selected));
    }
    const directDepartment = filters.some(button=>button.dataset.catalogue === catalogue && button.dataset.rayon === selected);
    filters.forEach(button => {
      const active = button.dataset.catalogue === catalogue &&
        (directDepartment ? button.dataset.rayon === selected : !button.dataset.rayon);
      button.setAttribute('aria-pressed',String(active));
    });
  }

  for (const button of filters) button.addEventListener('click',() => {
    clearTimeout(searchTimer);
    catalogue = button.dataset.catalogue;
    page = 0;
    requestedDepartment = button.dataset.rayon;
    resetFilter(ageFilter);
    query.value = '';
    if (loaded) updateDepartments(requestedDepartment);
    render();
  });
  department.addEventListener('change',() => {page = 0; if (loaded) updateLeanSubdepartments(); render();});
  ageFilter.addEventListener('change', () => {
    clearTimeout(searchTimer);
    page = 0;
    resetFilter(subdepartment);
    if (activeToyGroup) {
      activeToyGroup = '';
      showToyCategories();
    }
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
  function searchCatalogue() {
    page = 0;
    if (normalize(query.value)) {
      catalogue = 'all';
      requestedDepartment = '';
      if (loaded) updateDepartments();
      resetFilter(ageFilter);
    }
    render();
  }

  query.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(searchCatalogue,180);
  });
  byId('recherche').addEventListener('submit',event => {
    event.preventDefault();
    clearTimeout(searchTimer);
    searchCatalogue();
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
