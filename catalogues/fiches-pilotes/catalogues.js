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
  const childInstruments = 'Instruments pour enfants';
  const karaokeAudio = 'Karaoké et audio';
  const tamaCategory = 'Tamagotchis';
  let tamaType = '';
  const toyGroups = new Map([
    ['Éveil et premiers jeux',['Jouets d’éveil','Jeux sensoriels','Jouets de bain','Chevaux à bascule','Balles pour piscines à balles']],
    ['Poupées et peluches',['Poupées','Peluches','Mobilier pour poupées','Poussettes pour poupées','Animaux interactifs']],
    ['Véhicules et drones',['Drones','Modèles radiocommandés','Avions et hélicoptères','Bateaux miniatures','Coffrets de véhicules','Motos miniatures','Tracteurs miniatures','Trains et circuits','Voitures miniatures']],
    ['Construction et découvertes',['Jeux de construction','Jouets en bois','Espace','Dinosaures','Figurines','Tableaux pour enfants']],
    ['Jeux de société et puzzles',['Jeux de société et d’adresse','Jeux de cartes','Puzzles']],
    ['Imitation et déguisements',['Jeux d’imitation','Cuisines et appareils d’imitation','Meubles et jeux d’imitation','Jeux de beauté','Jeux de docteur','Jeux de marchande','Déguisements et accessoires']],
    ['Plein air',['Jeux de plein air','Jeux de sable','Bulles de savon','Moulins à vent et ventilateurs pour enfants','Pistolets-jouets']],
    ['Musique',[karaokeAudio,childInstruments,'Jouets musicaux']],
    ['Jeux électroniques',[tamaCategory,'Tapis de danse','Projecteurs pour enfants','Robots']],
    ['Autres jouets',['Autres jouets','Gadgets et petits jeux']]
  ]);
  let activeFamily = '';
  let openFamily = '';

  const homeDepartment = 'Maison & Déco';
  const gardenDepartment = 'Jardin & Extérieur';
  const wellnessDepartment = 'Bien-être & Beauté';
  const fashionDepartment = 'Mode & Accessoires';
  const seasonalDepartment = 'Fêtes & emballages cadeaux';
  const sportDepartment = 'Sport & Loisirs';
  const poolDepartment = 'Piscines et activités aquatiques';
  const poolFamily = 'Piscines et accessoires';
  const leisureFamily = 'Loisirs';
  const musicDepartment = 'Musique';
  const electronicsDepartment = 'Électronique';
  const generalInstruments = 'Instruments pour adultes et tout public';
  const nightLights = 'Veilleuses et projecteurs';
  const musicalToyCategories = new Map([
    ['3704','Tapis de danse'],['7815','Jeux d’imitation'],['7816','Jeux d’imitation'],
    ['14378','Poupées'],['20181','Gadgets et petits jeux'],['23098','Jeux sensoriels']
  ]);
  const schoolDepartment = 'École & Bureau';
  const schoolGroups = new Map([
    ['Papeterie',['Écriture et dessin','Correction et taille-crayons','Cahiers, carnets et papier','Classement','Découpage et loisirs créatifs']],
    ['Articles scolaires',['Cartables et sacs','Sacs et portefeuilles pour enfants','Trousses','Sacs et boîtes repas','Calcul et géométrie']],
    ['Fournitures de bureau',['Accessoires de bureau','Agrafage et perforation','Organisation du bureau','Tableaux et accessoires']]
  ]);
  const giftSelection = 'Idées cadeaux';
  const departmentAliases = new Map([
    ['Bien-être & Cadeaux',wellnessDepartment],['Beauté & Santé',wellnessDepartment],
    ['Loisirs créatifs et éducatifs',sportDepartment],[leisureFamily,sportDepartment],[musicDepartment,sportDepartment],[poolDepartment,sportDepartment],[poolFamily,sportDepartment],['Mode & chaussures',fashionDepartment],...Array.from(schoolGroups.keys(),label=>[label,schoolDepartment]),['Fêtes, décoration et emballage',seasonalDepartment]
  ]);
  const sharedDepartments = new Set([
    homeDepartment,gardenDepartment,wellnessDepartment,fashionDepartment,seasonalDepartment,
    electronicsDepartment,schoolDepartment,giftSelection,'Animaux','Auto & Moto',sportDepartment
  ]);
  const giftCategories = ['Coffrets bien-être et soins','Bijoux et accessoires','Maison et décoration','Autres coffrets'];
  const floralDomes = 'Roses et fleurs sous cloche';
  const floralBouquets = 'Bouquets et coffrets floraux';
  const awFloralBouquets = new Set(['LSF','SFB','GSFB']);
  const giftSet = /\b(?:gift sets?|gift boxes? (?:with|of)|coffrets? cadeaux?|coffrets? (?:de|d’) (?:soins|bain)|cadeaux? à offrir|hamper)\b/i;
  const hygiene = /\b(?:toothpaste|mouthwash|dental floss|hand sanitiz(?:er|er gel)|bathroom scale|dentifrice|fil dentaire|gel hydroalcoolique|pèse-personne)\b/i;
  const homeAccessory = 'Accessoires pour la maison';
  const bathroom = 'Salle de bain';
  const bathroomAccessories = /\b(?:soap dishes?|soap dispensers?|toothbrush holders?|bath mats?|shower curtains?|towel rails?|toilet brush(?:es)?|porte[- ]savon|distributeurs? de savon|tapis de bain|rideaux de douche|porte[- ]serviettes?)\b/i;
  const clpGarden = new Set(['Mobilier de jardin','Bains de soleil','Arches et structures de jardin','Pavillons et tonnelles']);
  const officeFurniture = new Set(['Bureaux','Chaises de bureau','Chaises visiteurs']);
  const clpFurniture = new Set(['Tabourets de bar','Chaises de salle à manger','Tables','Canapés','Lits','Coiffeuses']);
  const awLocations = new Map([
    ['Aromatherapy',[wellnessDepartment,'Aromathérapie']],
    ['Incense and Burners',[wellnessDepartment,'Encens']],
    ['Crystals & Esoterics',[wellnessDepartment,'Cristaux et ésotérisme']],
    ['Packaging',[seasonalDepartment,'Sacs & emballages cadeaux']],
    ['Artisan Tea',[wellnessDepartment,'Thés et infusions']],
    ['Fragrance',[homeDepartment,'Parfums d’intérieur']],
    ['Jewellery',[fashionDepartment,'Bijoux']],
    ['Pet Accessories',['Animaux','Accessoires pour animaux']],
    ['Musical Instruments',[sportDepartment,generalInstruments]],
    ['Clothing',[fashionDepartment,'Vêtements']]
  ]);
  const footwear = new Map([
    ['Ballerines femme','Ballerines'],['Escarpins classiques','Escarpins et talons'],
    ['Escarpins à talons hauts','Escarpins et talons'],['Chaussures à talons hauts','Escarpins et talons'],
    ['Mocassins','Mocassins'],['Cuissardes','Bottes et bottines'],
    ['Sandales et tongs femme','Sandales et tongs'],['Chaussons femme','Chaussons'],
    ['Bottes et bottines femme','Bottes et bottines'],['Baskets et chaussures de sport femme','Baskets et chaussures de sport']
  ]);
  const fashionAccessories = ['Sacs et cabas','Portefeuilles','Accessoires de mode','Bijoux'];
  const bohemianClothing = new Set(['BohoIS','BohoJS','HempH','NSMed']);
  const bohemianClothingTypes = new Map([
    ['Foulards et paréos',/\b(?:scarf|scarves|pario|pareo|sarong|stole)\b/i],
    ['Chapeaux',/\bhats?\b/i],
    ['Caftans',/\b(?:caftan|kaftan)\b/i],
    ['Robes et tuniques',/\b(?:dress|tunic)\b/i],
    ['Pantalons',/\b(?:pants|trousers)\b/i]
  ]);
  const bohemianBags = new Set(['JNS','ETB','KathB','HempB','FFB','NSBag','MAND','PSB','RRBag','HoboB','NSOTB','NSJB','NSJP']);
  const fashionClothes = ['Mode femme','Mode homme','Grandes tailles','Maternité','Vêtements'];
  const fashionShoes = [...new Set(footwear.values()),'Autres chaussures'];
  const privateLocation = new WeakMap();

  function locationFor(product) {
    if (privateLocation.has(product)) return privateLocation.get(product);
    const {supplier,category} = product;
    const name = product.originalName ?? product.name;
    let location = null;
    const inHome = sub => [homeDepartment,sub];
    const inGarden = sub => [gardenDepartment,sub];
    if (supplier === 'lean') {
      location = category.split(' / ');
      if (location[0] === homeDepartment && bathroomAccessories.test(name)) location = inHome(bathroom);
      if (location[0] === homeDepartment && location[1] === 'Mobilier' && /\b(?:office|gaming) chair\b/i.test(name)) {
        location = inHome('Chaises de bureau');
      }
      if (location[0] === 'Beauté & Santé') {
        location = [wellnessDepartment,hygiene.test(name) ? 'Hygiène et santé' : location[1]];
      } else if (schoolGroups.has(location[0])) {
        location[0] = schoolDepartment;
      } else if (location[0] === 'Fêtes, décoration et emballage') {
        location = [seasonalDepartment,['Accessoires d’emballage','Sacs cadeaux'].includes(location[1]) ? 'Sacs & emballages cadeaux' : location[1]];
      } else if (location[0] === poolDepartment || location[0] === 'Loisirs créatifs et éducatifs') {
        location[0] = sportDepartment;
      } else if (category === toyDepartment + ' / Jeux et instruments musicaux') {
        location[1] = 'Jouets musicaux';
      } else if (category === sportDepartment + ' / Instruments de musique') {
        const toy = musicalToyCategories.get(product.id);
        if (toy) location = [toyDepartment,toy];
        else if (/\b(?:microphone karaoke|karaoke|microphone with a stand|microphone with stand)\b/i.test(name)) location = [toyDepartment,karaokeAudio];
        else if (/tongue drum|harmonica for beginners/i.test(name)) location = [sportDepartment,generalInstruments];
        else location = [toyDepartment,childInstruments];
      } else if (category === electronicsDepartment + ' / Audio') {
        if (/night light|star projector/i.test(name)) location = inHome(nightLights);
        else location = [toyDepartment,karaokeAudio];
      } else if (location[0] === fashionDepartment) {
        if (location[1] === 'Chaussures') location[1] = /slippers/i.test(name) ? 'Chaussons' : 'Autres chaussures';
        if (location[1] === 'Accessoires') location[1] = 'Accessoires de mode';
        if (location[1] === 'Sacs et portefeuilles') location[1] = /wallet|geldbörse/i.test(name) ? 'Portefeuilles' : 'Sacs et cabas';
      }
    } else if (supplier === 'matterhorn') {
      const type = product.fashionType;
      let label = 'Mode femme';
      if (type === 'Chaussures femme') label = footwear.get(category) ?? 'Autres chaussures';
      else if (type === 'Sacs et accessoires') {
        label = /portefeuilles/i.test(category) ? 'Portefeuilles' : /sacs/i.test(category) ? 'Sacs et cabas' : 'Accessoires de mode';
      }
      else if (type === 'Mode homme') label = 'Mode homme';
      else if (/grossesse/i.test(category)) label = 'Maternité';
      else if (/grandes tailles/i.test(category)) label = 'Grandes tailles';
      location = [fashionDepartment,label];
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
      } else if (/\b(?:car diffusers?|car fragrance|car air fresheners?|car vent clips?)\b/i.test(name)) {
        location = ['Auto & Moto','Parfums pour voiture'];
      } else if (category === 'Clothing' && bohemianClothing.has(product.id.split('-')[0])) {
        const label = [...bohemianClothingTypes].find(([,pattern])=>pattern.test(name))?.[0] ?? 'Autres vêtements bohèmes';
        location = [fashionDepartment,label];
      } else if (category === 'Bags & Accessories') {
        const range = product.id.split('-')[0];
        let label = 'Sacs et cabas';
        if (bohemianBags.has(range)) label = /pouch|toiletry/i.test(name) ? 'Pochettes bohèmes' : 'Sacs bohèmes';
        else if (/wallet|purse for coins|coin purse/i.test(name)) label = 'Portefeuilles';
        else if (/pouch|charm|keyring/i.test(name)) label = 'Accessoires de mode';
        location = [fashionDepartment,label];
      } else if (category === 'Bath & Body') {
        location = [wellnessDepartment,hygiene.test(name) ? 'Hygiène et santé' : 'Bain et soins'];
      } else {
        location = awLocations.get(category) ?? null;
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
      } else if (officeFurniture.has(category)) {
        location = inHome(category);
      } else if (clpFurniture.has(category) || category === 'Autres meubles') {
        location = inHome('Mobilier');
      }
    }
    privateLocation.set(product,location);
    return location;
  }

  function giftCategory(product) {
    const rayon = locationFor(product)?.[0];
    const name = product.originalName ?? product.name;
    if (rayon === seasonalDepartment) return null;
    if (product.supplier === 'lean' && rayon === homeDepartment && /\beternal\b.*\broses?\b/i.test(name)) {
      if (/\bflower box\b/i.test(name)) return floralBouquets;
      if (/\bdome\b/i.test(name) || product.id === '21334') return floralDomes;
    }
    if (product.supplier === 'aw') {
      const range = product.id.split('-')[0];
      if (range === 'FGGD' && !/sea urchins/i.test(name)) return floralDomes;
      if (awFloralBouquets.has(range) && /\b(?:bouq(?:uet|et)|set of \d+ soap flowers?)\b/i.test(name)) return floralBouquets;
    }
    if (!giftSet.test(name)) return null;
    return giftCategories[rayon === wellnessDepartment ? 0 : rayon === fashionDepartment ? 1 : rayon === homeDepartment ? 2 : 3];
  }

  function productMatchesDepartment(product, selected) {
    if (!selected) return true;
    if (catalogue === 'all' && selected === giftSelection) return Boolean(giftCategory(product));
    if (catalogue === 'all' && sharedDepartments.has(selected)) return locationFor(product)?.[0] === selected;
    if (product.supplier === 'lean') return locationFor(product)[0] === selected;
    return departments[product.supplier](product.category) === selected;
  }

  const categoryKey = product => product.supplier + '/' + product.id;

  const rideOnDepartment = 'Véhicules électriques et pièces';
  const rideOnParts = 'Pièces pour véhicules électriques';
  const partsFamily = 'Pièces détachées';
  const poolGroups = new Map([
    ['Piscines et spas',['Piscines','Piscines autoportantes','Piscines gonflables','Piscines tubulaires','Spas gonflables']],
    ['Entretien et équipement',['Accessoires de piscine','Nettoyage','Lampes de piscine','Tapis de piscine','Pompes','Thermomètres']],
    ['Natation et plongée',['Accessoires de natation','Accessoires de plongée','Planches de natation','Bonnets','Lunettes de natation','Frites de piscine','Brassards','Bouées','Gilets de flottaison']],
    ['Jeux et gonflables',['Ballons de piscine','Jeux et sièges gonflables','Matelas et accessoires gonflables','Coussins gonflables','Aires de jeux gonflables']],
    ['Kayaks et pontons',['Kayaks','Pontons']]
  ]);
  const poolGroupFor = category => [...poolGroups].find(([label,types])=>label === category || types.includes(category))?.[0];
  const groupDefinitions = new Map([
    [toyDepartment,toyGroups],
    [schoolDepartment,schoolGroups],
    [fashionDepartment,new Map([
      ['Vêtements',fashionClothes],['Chaussures',fashionShoes],['Sacs & accessoires',fashionAccessories],
      ['Style bohème',[...bohemianClothingTypes.keys(),'Autres vêtements bohèmes','Sacs bohèmes','Pochettes bohèmes']]
    ])],
    [wellnessDepartment,new Map([
      ['Bien-être',['Bien-être','Aromathérapie','Encens','Thés et infusions','Cristaux et ésotérisme']],
      ['Beauté & soins',['Bain et soins','Accessoires de beauté']],
      ['Santé',['Hygiène et santé']]
    ])],
    [homeDepartment,new Map([
      ['Mobilier',['Mobilier']],
      ['Bureau',[...officeFurniture]],
      ['Décoration',['Décoration','Parfums d’intérieur']],
      ['Cuisine',['Cuisine']],
      ['Éclairage',[nightLights]],
      ['Rangement',['Rangement']],
      [bathroom,[bathroom]],
      [homeAccessory,[homeAccessory]]
    ])],
    [sportDepartment,new Map([
      ['Sports et entraînement',['Ballons','Buts de football','Paniers de basket','Cordes à sauter','Fitness et rééducation','Articles de sport','Médailles']],
      ['Vélos et karts',['Vélos','Draisiennes','Accessoires vélo','Tricycles','Karts à pédales']],
      ['Jeux de plein air',['Trampolines','Pièces pour trampolines','Dômes d’escalade','Chevaux bâtons']],
      ['Glisse et randonnée',['Luges et accessoires de glisse','Camping et randonnée','Planches SUP']],
      [poolFamily,[...poolGroups.keys()]],
      [leisureFamily,[generalInstruments,'Loisirs créatifs','Kits de création','Perles et accessoires créatifs','Jouets éducatifs','Microscopes et télescopes']]
    ])],
    [rideOnDepartment,new Map([
      ['Voitures et karts',['Voitures et 4×4','Karts']],
      ['Motos et quads',['Motos et scooters','Quads']],
      ['Tracteurs et chantier',['Tracteurs','Pelleteuses','Chariots élévateurs','Tracteurs et engins']],
      ['Autres véhicules et remorques',['Autres véhicules électriques','Remorques']],
      [partsFamily,[rideOnParts]]
    ])]
  ]);
  const supplierCategoryOverrides = new Map([
    [sportDepartment,[
      ['911','Tricycles'],['909','Draisiennes'],['916','Accessoires vélo'],['274','Vélos'],
      ['432','Buts de football'],['433','Paniers de basket'],['806','Ballons'],['810','Cordes à sauter'],
      ['1471','Fitness et rééducation'],['1025','Médailles'],['1448','Dômes d’escalade'],
      ['427','Pièces pour trampolines'],['420','Trampolines'],['592','Trampolines'],
      ['321','Karts à pédales'],['808','Chevaux bâtons'],['602','Luges et accessoires de glisse'],['615','Planches SUP']
    ]],
    [poolDepartment,[
      ['616','Kayaks'],['614','Pontons'],['452','Spas gonflables'],['450','Piscines autoportantes'],
      ['451','Piscines gonflables'],['449','Piscines tubulaires'],['958','Jeux et sièges gonflables'],
      ['968','Coussins gonflables'],['453','Aires de jeux gonflables'],['617','Accessoires de plongée'],
      ['936','Planches de natation'],['929','Bonnets'],['928','Lunettes de natation'],['940','Frites de piscine'],
      ['926','Brassards'],['927','Bouées'],['925','Gilets de flottaison'],['924','Matelas et accessoires gonflables'],
      ['945','Ballons de piscine'],['960','Nettoyage'],['948','Lampes de piscine'],['949','Tapis de piscine'],
      ['962','Pompes'],['947','Thermomètres']
    ]],
    [rideOnDepartment,[['901','Pelleteuses'],['905','Chariots élévateurs'],['907','Remorques'],['272','Tracteurs']]]
  ]);
  let activeGroups = new Map();

  function categoryFor(product, selected) {
    if (selected === giftSelection) return giftCategory(product);
    if ((sharedDepartments.has(selected) && selected !== sportDepartment) || product.supplier !== 'lean') return locationFor(product)?.[1];
    const [rayon,native] = locationFor(product);
    const ids = multilingual.productCategories[product.id] ?? [];
    if (departments.lean(product.category) === poolDepartment) {
      const precise = supplierCategoryOverrides.get(poolDepartment).find(([id])=>ids.includes(id))?.[1] ?? native;
      return poolGroupFor(precise) ?? 'Entretien et équipement';
    }
    if (rayon !== departments.lean(product.category) || native === 'Jouets musicaux' || native === generalInstruments) return native;
    if (native === rideOnParts) return native;
    return supplierCategoryOverrides.get(selected)?.find(([id])=>ids.includes(id))?.[1] ?? native;
  }

  const initialDepartment = params.get('rayon');
  let requestedDepartment = departmentAliases.get(initialDepartment) ?? initialDepartment;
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
      searchText.set(product, normalize([product.id,product.sku,product.name,product.originalName,names[product.supplier],
        product.supplier === 'aw' ? presentation.awVariant(product)?.option : '',product.category,departmentName,...(locationFor(product) ?? []),...(labels[product.category] ?? []),...(labels[departmentName] ?? []),
        ...supplierLabels].join(' ')));
    }
    const text = searchText.get(product);
    return (!search.known && text.includes(search.phrase)) || search.patterns.every(group=>group.some(pattern=>pattern.test(text)));
  }

  let leanTariffs;
  let leanPrices = {};
  const leanCountry = byId('pays-lean');
  async function load() {
    const loadLeanPrices = import('./tarifs-lean.js').then(async tariffs=>{
      leanPrices = await tariffs.priceTable();
      leanTariffs = tariffs;
      tariffs.countryPicker(leanCountry,render);
    }).catch(()=>{});
    const vocabularyRequest = fetch('recherche-multilingue.json').then(response=>{
      if (!response.ok) throw new Error('Dictionnaire de recherche indisponible');
      return response.json();
    }).catch(()=>multilingual);
    const data = await Promise.allSettled([
      basket.aw().then(presentation.awFrenchProducts).then(rows => presentation.orderAw(rows).map(p=>{
        const [cover,...fallbackPhotos] = window.corvianePilotPresentation.awPhotos(p);
        return {id:p.sku,name:p.name,originalName:p.originalName,category:p.category,cover,fallbackPhotos,price:euros(p.cents),stock:p.stock,active:p.active,supplier:'aw'};
      })),
      Promise.all([basket.matterhorn(),window.corvianePilotPresentation.loadMatterhornPhotoReferences()]).then(([rows,references]) =>
        presentation.spreadProducts(rows, row=>departments.matterhorn(row[6]), row=>row[3]>0).map(([id,name,cents,stock,sizes,fashionType,category,source])=>{
          const [cover,...fallbackPhotos] = window.corvianePilotPresentation.matterhornPhotos(id,[source],references)[0] ?? [];
          return {id,name,category,fashionType,cover,fallbackPhotos,price:euros(cents),stock,sizes,supplier:'matterhorn'};
        })),
      basket.loadGarden().then(garden => presentation.spreadProducts(Object.values(window.corvianeClpCatalogue), p=>departments.clp(p.category), p=>p.stock>0 && garden.priceFor(p,'BE') !== null).map(p=>{
        const cents = garden.priceFor(p,'BE');
        return {id:p.id,name:[p.name,p.color].filter(Boolean).join(' · '),category:p.category,cover:p.photos?.[0],
          price:cents === null ? 'Indisponible en Belgique' : euros(cents),supplier:'clp'};
      })),
      fetch('lean/data/index.json').then(response=>{
        if (!response.ok) throw new Error('Catalogue indisponible');
        return response.json();
      }).then(rows=>rows.filter(([id])=>!window.corvianeLeanAvailability.isWithdrawn(id)).map(([id,sku,name,category,[cover,...fallbackPhotos],age,originalName])=>
        ({id,sku,name,originalName,category,cover,fallbackPhotos,age,price:window.corvianeLeanAvailability.isSoldOut(id) ? 'Rupture de stock' : 'Prix à vérifier',supplier:'lean'})))
    ]);
    await loadLeanPrices;
    multilingual = await vocabularyRequest;
    registerSearchVocabulary();
    lists = Object.fromEntries(data.map((result,index)=>[suppliers[index],result.status === 'fulfilled' ? result.value : []]));
    unavailable = data.flatMap((result,index)=>result.status === 'rejected' ? [names[suppliers[index]]] : []);
    loaded = true;
    updateDepartments(requestedDepartment);
    const categoryParam = params.get('categorie') ?? (initialDepartment === musicDepartment ? generalInstruments : null);
    const seasonalAliases = new Map([
      ['Sapins de Noël','Noël'],['Arbres de Noël','Noël'],
      ['Sacs cadeaux','Sacs & emballages cadeaux'],['Accessoires d’emballage','Sacs & emballages cadeaux']
    ]);
    const fromPool = [poolDepartment,poolFamily].includes(initialDepartment);
    const initialCategory = requestedDepartment === seasonalDepartment
      ? seasonalAliases.get(categoryParam) ?? categoryParam
      : fromPool ? poolGroupFor(categoryParam) : categoryParam;
    if (requestedDepartment && categoryChoices.has(initialCategory)) {
      subdepartment.value = initialCategory;
      if (activeGroups.size) {
        activeFamily = [...activeGroups].find(([,labels])=>labels.includes(initialCategory))?.[0] ?? '';
        showFamilyCategories();
      }
      subdepartment.dispatchEvent(new Event('corviane-select-sync'));
    }
    if (!initialCategory) {
      const family = fromPool ? poolFamily
        : [leisureFamily,'Loisirs créatifs et éducatifs'].includes(initialDepartment) ? leisureFamily
        : schoolGroups.has(initialDepartment) ? initialDepartment : '';
      if (activeGroups.has(family)) activeFamily = family;
    }
    showVisibleDepartments();
    render();
  }

  function updateDepartments(initialDepartment) {
    const source = catalogue === 'all' ? 'lean' : catalogue;
    const categories = catalogue === 'lean' ? [] : lists[source].map(p=>departments[source](p.category));
    const visibleCategories = catalogue === 'all'
      ? categories.filter(label=>!departmentAliases.has(label)).concat([...sharedDepartments])
      : categories;
    presentation.populateDepartments(department,visibleCategories);
    if (visibleCategories.includes(initialDepartment)) department.value = initialDepartment;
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

  function showFamilyCategories() {
    const row = byId('liens-categories');
    const bar = byId('familles-jouets');
    const trigger = [...bar.children].find(button=>button.dataset.optionValue === openFamily);
    const categories = activeGroups.get(openFamily) ?? [];
    row.hidden = !trigger || categories.length < 2;
    for (const button of bar.querySelectorAll('[aria-expanded]')) {
      button.setAttribute('aria-expanded',String(button === trigger && !row.hidden));
    }
    if (row.hidden) {
      row.replaceChildren();
      return;
    }
    const frame = bar.getBoundingClientRect();
    const button = trigger.getBoundingClientRect();
    const halfWidth = row.offsetWidth / 2;
    const center = button.left + button.width / 2 - frame.left;
    row.style.setProperty('--volet-left',Math.max(halfWidth,Math.min(center,frame.width - halfWidth)) + 'px');
    showOptionButtons(row, categories.map(label=>[label,label]), value=>{
      subdepartment.value = value;
      closeFamilyCategories(true);
      subdepartment.dispatchEvent(new Event('change'));
    });
  }

  function closeFamilyCategories(restoreFocus = false) {
    if (!openFamily) return;
    const trigger = byId('familles-jouets').querySelector('[aria-expanded="true"]');
    openFamily = '';
    showFamilyCategories();
    if (restoreFocus) trigger?.focus();
  }

  function updateLeanSubdepartments() {
    const selected = catalogue === 'lean' ? toyDepartment : department.value;
    const active = (catalogue === 'lean' || catalogue === 'all') && Boolean(selected);
    const supplierCategories = catalogue !== 'all' && catalogue !== 'lean';
    byId('categories-rayon').hidden = !active && !supplierCategories;
    categoryChoices.clear();
    activeFamily = '';
    openFamily = '';
    const definitions = groupDefinitions.get(selected);
    activeGroups = new Map();
    byId('familles-jouets').hidden = !definitions;
    byId('familles-jouets').setAttribute('aria-label',selected === toyDepartment ? 'Familles de jouets' : 'Familles du rayon');
    byId('liens-categories').hidden = false;
    byId('liens-categories').classList.toggle('volet-famille',Boolean(definitions));
    if (active) {
      const shared = catalogue === 'all' && sharedDepartments.has(selected);
      const products = (shared ? suppliers.flatMap(supplier=>lists[supplier]) : lists.lean)
        .filter(product=>productMatchesDepartment(product,selected));
      for (const product of products) addCategory(categoryFor(product,selected),product);
      presentation.populateDepartments(subdepartment,[...categoryChoices.keys()]);
      if (definitions) {
        const mapped = new Set([...definitions.values()].flat());
        const extra = [...categoryChoices.keys()].filter(label=>!mapped.has(label));
        activeGroups = new Map([...definitions].map(([label,categories])=>
          [label,categories.filter(category=>categoryChoices.has(category))]).filter(([,categories])=>categories.length));
        if (extra.length) activeGroups.set('Autres articles',extra);
        const bar = byId('familles-jouets');
        showOptionButtons(bar,[['','Tout voir'],...[...activeGroups.keys()].map(label=>[label,label])],value=>{
          const hasVolet = (activeGroups.get(value)?.length ?? 0) > 1;
          openFamily = hasVolet && openFamily !== value ? value : '';
          if (value !== activeFamily || !value || subdepartment.value) {
            activeFamily = value;
            page = 0;
            resetFilter(subdepartment);
            resetFilter(ageFilter);
          }
          showFamilyCategories();
          render();
        });
        for (const button of bar.children) {
          if ((activeGroups.get(button.dataset.optionValue)?.length ?? 0) > 1) {
            button.setAttribute('aria-controls','liens-categories');
            button.setAttribute('aria-expanded','false');
          }
        }
        showFamilyCategories();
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
    const other = [...new Set(lists.lean.map(product=>locationFor(product)[0]))]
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
      locationFor(product)[0] === selected &&
      categoryChoices.get(subdepartment.value)?.has(categoryKey(product)) &&
      matchesAge(product.age));
    if (!compatible) resetFilter(ageFilter);
  }

  function render() {
    if (!loaded) return;
    const search = compileSearch(query.value);
    const selected = catalogue === 'lean' ? toyDepartment : department.value;
    const showParts = selected === rideOnDepartment &&
      (subdepartment.value === rideOnParts || activeFamily === partsFamily);
    const showAge = selected === toyDepartment || (selected === rideOnDepartment && !showParts);
    byId('liens-ages').hidden = !showAge;
    if (showAge) {
      const products = lists.lean.filter(product =>
        locationFor(product)[0] === selected && leanSubdepartment(product.category) !== rideOnParts);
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
    const tamaOptions = byId('liens-tamagotchis');
    const showTamaOptions = selected === toyDepartment && subdepartment.value === tamaCategory;
    tamaOptions.hidden = !showTamaOptions;
    if (!showTamaOptions) tamaType = '';
    if (showTamaOptions && !tamaOptions.children.length) {
      showOptionButtons(tamaOptions,[['','Tout voir'],['game','Jeux'],['case','Coques']],value=>{
        tamaType = value;
        page = 0;
        render();
      });
    }
    for (const button of tamaOptions.children) {
      button.setAttribute('aria-pressed',String(button.dataset.optionValue === tamaType));
    }
    const familyCategories = activeGroups.get(activeFamily);
    results.dataset.rayon = selected;
    const included = catalogue === 'all' ? (selected && !sharedDepartments.has(selected) ? ['lean'] : suppliers) : [catalogue];
    byId('destination-lean').hidden = !leanTariffs || !included.includes('lean');
    byId('livraison-jouets').hidden = selected !== toyDepartment || included.length !== 1 || included[0] !== 'lean';
    const matching = included.map(supplier => lists[supplier].filter(p=>
      productMatchesDepartment(p,selected) &&
      (selected !== rideOnDepartment || showParts || leanSubdepartment(p.category) !== rideOnParts) &&
      (!showAge || !ageFilter.value || (leanSubdepartment(p.category) !== rideOnParts && matchesAge(p.age))) &&
      (!familyCategories || familyCategories.includes(categoryFor(p,selected))) &&
      (!subdepartment.value || categoryChoices.get(subdepartment.value)?.has(categoryKey(p))) &&
      (!tamaType || /\b(?:case|coque)\b/i.test(p.originalName ?? p.name) === (tamaType === 'case')) &&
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

    const cards = presentation.groupAwVariants(items,lists.aw);
    const pages = Math.ceil(cards.length / pageSize);
    const start = page * pageSize;
    results.replaceChildren();
    function renderCard(item,name = item.name) {
      const cents = item.supplier === 'lean' ? leanTariffs?.unitPrice(leanPrices,item.id,leanCountry.value) : null;
      const price = cents == null ? item.price :
        item.price === 'Rupture de stock' ? euros(cents) + ' · ' + item.price : euros(cents);
      const destination=()=>included.includes('lean')?leanCountry.value:window.corvianeClp?.country()||'BE';
      const purchase=presentation.quickPurchase(item.supplier,item.id,{
        country:destination,
        chooseSize:item.supplier==='matterhorn'&&item.sizes.length>1,
        disabled:item.supplier==='aw'&&(!item.active||item.stock<1)
          ||item.supplier==='lean'&&(cents==null||window.corvianeLeanAvailability.isSoldOut(item.id))
          ||item.supplier==='clp'&&window.corvianeClp.priceFor(window.corvianeClpCatalogue[item.id],destination())===null
      });
      const card = window.corvianePilotPresentation.card({
        ...item, name, price, purchase, ageLabel:item.age?.[1], category:(item.supplier === 'lean' || catalogue === 'all' && sharedDepartments.has(selected)) && locationFor(item) ? locationFor(item).join(' / ') :
          [names[item.supplier],departments[item.supplier](item.category)].filter(Boolean).join(' · ')
      });
      card.querySelector('a').href = item.supplier + '/index.html?' + new URLSearchParams({reference:item.id});
      return card;
    }
    for (const {product,variants} of cards.slice(start,start + pageSize)) {
      results.append(variants ? presentation.awVariantCard(product,variants,renderCard) : renderCard(product));
    }
    const unit = cards.some(card=>card.variants) ? 'résultat' : 'référence';
    const status = pages ? cards.length + ' ' + unit + (cards.length === 1 ? ' · Page ' : 's · Page ') + (page + 1) + ' sur ' + pages : 'Aucune référence trouvée.';
    byId('compte').textContent = status + (unavailable.length ? ' Indisponible : ' + unavailable.join(', ') + '.' : '');
    byId('precedent').disabled = page === 0;
    byId('suivant').disabled = page + 1 >= pages;
    for (const button of byId('familles-jouets').children) {
      button.setAttribute('aria-pressed',String(button.dataset.optionValue === activeFamily));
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
  byId('categories-rayon').addEventListener('keydown',event => {
    if (event.key === 'ArrowDown' && event.target.matches('#familles-jouets [aria-expanded]')) {
      event.preventDefault();
      if (event.target.getAttribute('aria-expanded') === 'false') event.target.click();
      byId('liens-categories').querySelector('button')?.focus();
    } else if (event.key === 'Escape' && openFamily) {
      event.preventDefault();
      closeFamilyCategories(true);
    }
  });
  document.addEventListener('click',event => {
    if (!byId('categories-rayon').contains(event.target)) closeFamilyCategories();
  });
  window.addEventListener('resize',()=>closeFamilyCategories());
  department.addEventListener('change',() => {page = 0; if (loaded) updateLeanSubdepartments(); render();});
  ageFilter.addEventListener('change', () => {
    clearTimeout(searchTimer);
    page = 0;
    resetFilter(subdepartment);
    if (activeFamily) {
      activeFamily = '';
      closeFamilyCategories();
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
  }

  byId('precedent').addEventListener('click',() => changePage(-1));
  byId('suivant').addEventListener('click',() => changePage(1));
  load();
})();
