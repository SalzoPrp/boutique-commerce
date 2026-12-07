"""Generate private preview data from an already downloaded full LEAN Toys XML."""
import argparse
import collections
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

LANG = '{http://www.w3.org/XML/1998/namespace}lang'
DIMENSIONS = {
    'CONTEXT_STD_UNIT_LENGTH_CM': 'Longueur (cm)',
    'CONTEXT_STD_UNIT_HEIGHT_CM': 'Hauteur (cm)',
    'CONTEXT_STD_UNIT_WIDTH_CM': 'Largeur (cm)',
}


def load_departments():
    departments = {}
    for line in Path(__file__).with_name('lean-rubriques.txt').read_text(encoding='utf-8').splitlines():
        if line.startswith('['):
            department = line[1:-1]
        elif line:
            source, label = line.split('|', 1)
            departments[source] = f'{department} / {label}'
    return departments


DEPARTMENTS = load_departments()

# The supplier's household and office categories mix several kinds of products.
HOUSEHOLD_TYPES = [
    (r'water playground|inflatable garden game|inflatable water chair', 'Piscines et activités aquatiques / Jeux et sièges gonflables'),
    (r'karaoke set|bluetooth (?:led )?speaker', 'Électronique / Audio'),
    (r'selfie stick|phone holder', 'Électronique / Téléphones'),
    (r'keyboard.*pad|mouse pad|wireless mouse|monitor.*cloth|cloth.*monitor|screen cleaner|dust blower', 'Électronique / Ordinateurs'),
    (r'gaming chair|office chair|dressing table|banquet.*table|coffee table|folding stool|chair wheel|wheel for chair|inflate a chair|inflatable chair|mobile shelf|display shelf', 'Maison & Déco / Mobilier'),
    (r'kitchen scissors|serving tray|bamboo board|coffee machine|knife and scissor sharpener', 'Maison & Déco / Cuisine'),
    (r'organizer|shoe rack|shoe cabinet|jewelry box|container cup', 'Maison & Déco / Rangement'),
    (r'massag(?:er|e pillow|e cushion)|bathroom scale|hand warmer', 'Beauté & Santé / Bien-être'),
    (r'\bslippers\b', 'Mode & Accessoires / Chaussures'),
    (r'umbrella', 'Mode & Accessoires / Accessoires'),
    (r'grow(?:ing)? (?:crops|and illuminating plants)|grow light', 'Jardin & Extérieur / Jardinage'),
    (r'lamp|night light|light.*aquarium|sleep trainer|lampka nocna|\brug\b|carpet|blanket|decorative cushion', 'Maison & Déco / Décoration'),
    (r'humidifier|digital clock|fabric shaver|sewing machine|column fan', 'Électronique / Accessoires'),
]


TEMPORARY_TYPES = [
    (r'wooden tea set', 'Jeux et jouets / Cuisines et appareils d’imitation'),
    (r'farm tractor', 'Jeux et jouets / Tracteurs miniatures'),
    (r'^puzzle', 'Jeux et jouets / Puzzles'),
    (r'carnival costume', 'Jeux et jouets / Déguisements et accessoires'),
    (r'remote controlled stunt car', 'Jeux et jouets / Modèles radiocommandés'),
    (r'^samolot', 'Jeux et jouets / Avions et hélicoptères'),
    (r'inflatable mattress', 'Piscines et activités aquatiques / Matelas et accessoires gonflables'),
    (r'inflatable garden pool', 'Piscines et activités aquatiques / Piscines gonflables'),
    (r'foam mat for swimming pool', 'Piscines et activités aquatiques / Accessoires de piscine'),
    (r'frozen memories game', 'Jeux et jouets / Jeux de société et d’adresse'),
    (r'folding camping table', 'Sport & Loisirs / Camping et randonnée'),
    (r"sand shovel", 'Jeux et jouets / Jeux de sable'),
    (r'anti-stress.*(?:fidget toy|squishy)', 'Jeux et jouets / Jeux sensoriels'),
    (r'plush octopus', 'Jeux et jouets / Peluches'),
]


def product_department(source, name):
    if source == 'Musical Instruments' and re.search(r'bluetooth.*speaker|speaker.*bluetooth', name, re.IGNORECASE):
        return 'Électronique / Audio'
    if source in {'Akcesoria domowe', 'Fotele', 'Akcesoria komputerowe', 'Wiatraczki'}:
        for pattern, category in HOUSEHOLD_TYPES:
            if re.search(pattern, name, re.IGNORECASE):
                return category
    if source == '*Kategoria tymczasowa':
        for pattern, category in TEMPORARY_TYPES:
            if re.search(pattern, name, re.IGNORECASE):
                return category
        return 'À vérifier / Informations fournisseur insuffisantes'
    return DEPARTMENTS.get(source, 'À vérifier / Sans rubrique fournisseur')



class Description(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in {'br', 'li', 'td', 'th'}:
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if tag in {'p', 'div', 'li', 'tr', 'h1', 'h2', 'h3', 'h4'}:
            self.parts.append('\n')

    def handle_data(self, data):
        self.parts.append(data)

    def lines(self):
        return '\n'.join(line for raw in ''.join(self.parts).splitlines()
                         if (line := ' '.join(raw.split())))


def photos(product):
    images = product.find('images')
    if images is None:
        return []
    views = {}
    for kind in ('originals', 'large', 'medium', 'small', 'icons'):
        for group in images:
            if group.tag.split('}')[-1] != kind:
                continue
            for index, image in enumerate(group):
                url = urlsplit(image.get('url', ''))
                if url.hostname != 'leantoys.com' or not url.path.startswith('/hpeciai/'):
                    continue
                priority = next((v for k, v in image.attrib.items()
                                 if k.split('}')[-1] == 'priority'), str(index))
                variants = views.setdefault(priority, [])
                clean = 'https://leantoys.com' + url.path
                if clean not in variants:
                    variants.append(clean)
        if views and kind in {'small', 'icons'}:
            break
    return list(views.values())


def record(product):
    ref = product.attrib['id']
    names = {node.get(LANG): node.text for node in product.findall('description/name') if node.text}
    descriptions = collections.defaultdict(list)
    for node in product.findall('description/long_desc'):
        parser = Description()
        parser.feed(node.text or '')
        if body := parser.lines():
            if body not in descriptions[node.get(LANG)]:
                descriptions[node.get(LANG)].append(body)
    language = next((lang for lang in ('fre', 'eng', 'ger', 'pol') if descriptions.get(lang)), None)
    name = next((names[lang] for lang in ('fre', 'eng', 'ger', 'pol') if lang in names), 'Référence ' + ref)
    category = product.find('category')
    source_category = category.get('name') if category is not None else None
    if source_category and source_category not in DEPARTMENTS:
        raise ValueError(f'Rubrique LEAN à classer : {source_category}')
    path = product_department(source_category, name)
    specs = []
    for parameter in product.findall('parameters/parameter'):
        label = DIMENSIONS.get(parameter.get('context_id'))
        if not label and parameter.get('hide') == 'n':
            label = parameter.get('name')
        values = ', '.join(value.get('name') for value in parameter if value.get('name'))
        if label and values:
            specs.append([label, values])
    variants = []
    for size in product.findall('sizes/size'):
        quantities = [float(stock.get('available_stock_quantity') or stock.get('quantity') or 0)
                      for stock in size.findall('stock')]
        variants.append({'name': size.get('name'), 'code': size.get('code_producer'),
                         'stock': sum(quantities) if quantities else None})
    return dict(id=ref, sku=product.get('code_on_card') or ref, name=name, category=path,
                photos=photos(product), description='\n\n'.join(descriptions.get(language, [])),
                language=language, specs=specs, variants=variants)


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('xml', type=Path)
    cli.add_argument('output', type=Path)
    args = cli.parse_args()
    products = {}
    for _, node in ET.iterparse(args.xml, events=('end',)):
        if node.tag == 'product':
            product = record(node)
            if not re.fullmatch(r'[0-9]+', product['id']) or product['id'] in products:
                raise ValueError('Référence LEAN inattendue ou dupliquée')
            products[product['id']] = product
            node.clear()
    if not products:
        raise ValueError('Flux LEAN vide')
    args.output.mkdir(parents=True, exist_ok=True)
    index, chunks = [], collections.defaultdict(dict)
    for ref, product in products.items():
        bucket = str(int(ref) // 200)
        chunks[bucket][ref] = product
        views = product['photos']
        index.append([ref, product['sku'], product['name'], product['category'],
                      (views[0][1:] + views[0][:1]) if views else []])
    for key, chunk in chunks.items():
        write_json(args.output / (key + '.json'), chunk)
    write_json(args.output / 'index.json', index)
    print(f"{len(products)} références, {sum(bool(p['description']) for p in products.values())} descriptions, "
          f"{sum(bool(p['photos']) for p in products.values())} fiches illustrées, "
          f"{sum(len(p['photos']) for p in products.values())} vues")


if __name__ == '__main__':
    main()
