const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function rayonOf(item) {
  const group = item[1];
  const category = item[4];
  if (group === 'Mode homme') return 'Homme';
  if (group !== 'Vêtements femme') return group;
  if (category.includes('grossesse')) return 'Grossesse';
  if (category.includes('grandes tailles')) return 'Grande taille';
  return 'Femme';
}

async function prepare() {
  const response = await fetch('matterhorn-catalogue.json');
  if (!response.ok) throw new Error('Catalogue indisponible');
  const items = await response.json();
  const categories = new Map([['', new Set()]]);
  const entries = items.map(item => {
    const rayon = rayonOf(item);
    if (!categories.has(rayon)) categories.set(rayon, new Set());
    categories.get(rayon).add(item[4]);
    categories.get('').add(item[4]);
    return {item, rayon, searchable: normalize(item.slice(0, 6).join(' '))};
  });
  const groups = [...categories].map(([rayon, labels]) => [rayon, [...labels]]);
  const cartProducts = items.map(row => [row[0], row[3], ...row.slice(6, 9)]);
  postMessage({type:'ready', groups, cartProducts});
  return entries;
}

prepare().then(entries => {
  self.onmessage = ({data:{id, query, group, category, stock, sort, page, perPage}}) => {
    const words = normalize(query).trim().split(/\s+/).filter(Boolean);
    const matches = [];
    for (const {item, rayon, searchable} of entries) {
      if ((!group || group === rayon) && (!category || category === item[4])
        && (!stock || item[7] > 0) && words.every(word => searchable.includes(word))) {
        matches.push(item);
      }
    }
    if (sort) {
      matches.sort((a, b) => a[6] === null ? (b[6] === null ? 0 : 1)
        : b[6] === null ? -1 : sort === 'asc' ? a[6] - b[6] : b[6] - a[6]);
    }
    const pages = Math.max(1, Math.ceil(matches.length / perPage));
    page = Math.max(0, Math.min(page, pages - 1));
    postMessage({type:'results', id, count:matches.length, page, pages,
      visible:matches.slice(page * perPage, (page + 1) * perPage)});
  };
}).catch(() => postMessage({type:'error'}));
