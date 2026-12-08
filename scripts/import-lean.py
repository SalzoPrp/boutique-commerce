"""Generate private preview data from an already downloaded full LEAN Toys XML."""
import argparse
import collections
import csv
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


def load_classification_overrides():
    path = Path(__file__).with_name('lean-classements.csv')
    with path.open(encoding='utf-8', newline='') as source:
        return {row['reference']: row['categorie'] for row in csv.DictReader(source, delimiter=';')}


CLASSIFICATION_OVERRIDES = load_classification_overrides()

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


# Match the item's use before classifying it by the supplier's sales department.
TOY_TYPES = [
    (r'\bdoll(?:s|house)?\b.*\b(?:chair|table|bed|wardrobe|furniture)\b|\b(?:furniture|chair|table|bed|wardrobe)\b.*\b(?:for dolls?|dollhouse)\b',
     'Mobilier pour poupées'),
    (r'\bdressing table\b.*(?:beauty (?:kit|set)|(?:for|children.s|girl.s).*\b(?:children|kids|girl)\b|sounds? and lights?)|'
     r"(?:children.s|kids.|toy|miniature) dressing table|pretend play.*(?:table|kitchen|furniture)",
     'Meubles et jeux d’imitation'),
    (r'sandbox|sand (?:toy|set|mold|rake|shovel|bucket|castle)|(?:beach bucket|water gun|water toy|water table playground)|'
     r'playground.*tent|playhouse|garden slide|garden (?:lawn mower|toy)|plate swing|bucket swing|plastic.*swing|'
     r'princess.*tent|tent.*(?:for kids|for children)|pogo stick|snowball machine|snow maker|'
     r'(?:castle|ladybug|rocket|water flowers).*sprinkler|sprinkler.*(?:ladybug|fountain)|\b(?:dragon|bird.shaped) kite\b',
     'Jeux de plein air'),
    (r'\b(?:toy|toddler|toddlers|educational toy|children.s toy)\b|'
     r'(?:interactive|baby|kids|for children).*(?:drum|piano|guitar|keyboard|accordion)|'
     r'(?:drum|piano|guitar|keyboard|accordion).*(?:for kids|for children|for toddlers)',
     'Jeux et instruments musicaux'),

]


SCHOOL_AND_STATIONERY = [
    (r'backpack|school bag|rucksack|plecak|satchel|tornister|shoe bag', 'Articles scolaires / Cartables et sacs'),
    (r'pencil case|piórnik|federmäppchen', 'Articles scolaires / Trousses'),
    (r'lunch bag|lunch box|breakfast bag|śniadaniówka', 'Articles scolaires / Sacs et boîtes repas'),
    (r'calculator|kalkulator|geometry set|set square|protractor|math compass', 'Articles scolaires / Calcul et géométrie'),
    (r'notebook|notatnik|zeszyt|notizbuch|sketchbook|planner|sticker book|paper pad', 'Papeterie / Cahiers, carnets et papier'),
    (r'pen\b|pencils?\b|highlighter|marker\b|fineliner|crayons?\b|długopis|ołówek|filzstift', 'Papeterie / Écriture et dessin'),
    (r'eraser|sharpener|correction tape|correction fluid|gumka|temperówka|korektor', 'Papeterie / Correction et taille-crayons'),
    (r'folder|binder|document organizer|paper clips|teczka|segregator', 'Papeterie / Classement'),
    (r'glue|scissors|paper cutter|brush set|paint set|klej|nożyczki', 'Papeterie / Découpage et loisirs créatifs'),
]


RIDE_ON_TYPES = [
    (r'\b(?:quad|atv)\b', 'Quads'),
    (r'\b(?:motorcycle|motorbike|motor bike|scooter|chopper)\b', 'Motos et scooters'),
    (r'\b(?:tractor|excavator|forklift|digger)\b', 'Tracteurs et engins'),
    (r'\b(?:go[ -]?kart|gokart|kart)\b', 'Karts'),
    (r'\b(?:car|jeep|buggy|truck|4x4|suv)\b', 'Voitures et 4×4'),
]


def product_department(source, name):
    if source in {'R/C Models', 'Zabawki R/C'} and re.search(r'\b(?:drone|drones|dron|drony|quadcopter)\b', name, re.IGNORECASE):
        return 'Jeux et jouets / Drones'
    if source == 'Narzędzia' and re.search(r'\bcar clips?\b', name, re.IGNORECASE):
        return 'Auto & Moto / Accessoires auto'
    if source == 'Electric Ride On Vehicles':
        for pattern, category in RIDE_ON_TYPES:
            if re.search(pattern, name, re.IGNORECASE):
                return 'Véhicules électriques et pièces / ' + category
        return 'Véhicules électriques et pièces / Autres véhicules électriques'

    if source == 'Biurowe i szkolne':
        for pattern, category in SCHOOL_AND_STATIONERY:
            if re.search(pattern, name, re.IGNORECASE):
                return category
        return 'Fournitures de bureau / Accessoires de bureau'
    current = DEPARTMENTS.get(source, '')
    if source in {'Garden', 'Ogród'} and re.search(r'garden table and bench set', name, re.IGNORECASE):
        return 'Jardin & Extérieur / Mobilier de jardin'
    if source in {'Push Along Ride Ons', 'Place zabaw'}:
        return 'Jeux et jouets / Jeux de plein air'
    if source == 'Beauty Sets' and re.search(r'dressing table', name, re.IGNORECASE):
        return 'Jeux et jouets / Meubles et jeux d’imitation'
    if source in {'Baby Doll Strollers', 'Dolls, Houses, Strollers', 'Beauty Sets', 'Kitchens & Appliances'}:
        for pattern, subcategory in TOY_TYPES[:2]:
            if re.search(pattern, name, re.IGNORECASE):
                return 'Jeux et jouets / ' + subcategory
    if current.startswith(('Maison & Déco / ', 'Jardin & Extérieur / ', 'Sport & Loisirs / ', 'Mode & Accessoires / ')):
        for pattern, subcategory in TOY_TYPES[:3]:
            if re.search(pattern, name, re.IGNORECASE):
                return 'Jeux et jouets / ' + subcategory
    if source == 'Musical Instruments' and re.search(TOY_TYPES[3][0], name, re.IGNORECASE):
        return 'Jeux et jouets / ' + TOY_TYPES[3][1]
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


# Outdoor play items identified in the mixed supplier Garden category.
GARDEN_TOYS = {
    '6032', '7412', '7916', '10514', '12055', '12586', '12878', '12879', '12887',
    '12888', '14084', '14085', '15092', '15093', '15097', '15098', '15099', '15430',
    '15780', '15988', '16140', '20154', '22991', '23273', '23755', '25248', '26659',
    '26660', '26661', '26662', '26663', '26664', '27122', '27123', '27124', '27125',
    '27126', '28777', '30901', '31963', '33163',
}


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
    if ref in CLASSIFICATION_OVERRIDES:
        path = CLASSIFICATION_OVERRIDES[ref]
    elif ref in GARDEN_TOYS:
        path = 'Jeux et jouets / Jeux de plein air'
    else:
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


def recommended_age(product):
    category = product['category']
    if not category.startswith(('Jeux et jouets / ', 'Véhicules électriques et pièces / ')):
        return None
    if category.endswith(' / Pièces pour véhicules électriques'):
        return None
    recommendations = set()
    for label, value in product['specs']:
        if label.casefold() not in {'wiek', 'wiek dziecka', 'age', 'âge'}:
            continue
        for option in value.casefold().split(','):
            option = option.strip()
            plus = re.fullmatch(r'(?:od\s+|\+\s*)?(\d+)\s*(m|miesięcy|miesiąca|lat|lata)?\s*\+?', option)
            bounds = re.fullmatch(r'(\d+)\s*[-–]\s*(\d+)\s*(m|miesięcy|miesiąca|lat|lata)', option)
            if plus:
                age, unit = plus.groups()
                recommendations.add((int(age), None, 'mois' if unit and unit.startswith('m') else 'ans'))
            elif bounds:
                low, high, unit = bounds.groups()
                recommendations.add((int(low), int(high), 'mois' if unit.startswith('m') else 'ans'))
    normalized = {(a * 12 if u == 'ans' else a, b * 12 if b is not None and u == 'ans' else b)
                  for a, b, u in recommendations}
    if len(normalized) != 1:
        return None
    low, high = normalized.pop()
    if low == 0 and high is None:
        return [0, 'Dès la naissance']
    if high is not None:
        unit = 'ans' if low >= 12 and low % 12 == 0 and high % 12 == 0 else 'mois'
        scale = 12 if unit == 'ans' else 1
        return [low, f'De {low // scale} à {high // scale} {unit}']
    if low >= 12 and low % 12 == 0:
        years = low // 12
        return [low, f'Dès {years} ' + ('an' if years == 1 else 'ans')]
    return [low, f'Dès {low} mois']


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
        age = recommended_age(product)
        if age:
            product['age'] = age
        views = product['photos']
        index.append([ref, product['sku'], product['name'], product['category'],
                      (views[0][1:] + views[0][:1]) if views else [], age])
    for key, chunk in chunks.items():
        write_json(args.output / (key + '.json'), chunk)
    write_json(args.output / 'index.json', index)
    print(f"{len(products)} références, {sum(bool(p['description']) for p in products.values())} descriptions, "
          f"{sum(bool(p['photos']) for p in products.values())} fiches illustrées, "
          f"{sum(len(p['photos']) for p in products.values())} vues")


if __name__ == '__main__':
    main()
