#!/usr/bin/env python3
"""Adds more real Barcelona restaurants to src/data/restaurants.barcelona.json.

Names, positions, streets and cuisines come from OpenStreetMap (scripts/dataset/osm-selected.json).
Everything under `sample`, the price level, the rating and the review count are sample values,
made up here with fixed seeds, so every run gives the same file. Photos come from a pool of
free-licence pictures per cuisine (scripts/dataset/photo-pool.json): they show the type of food,
not the place itself. The first 40 hand-made places are kept as they are.

Usage: python3 scripts/build-dataset.py
"""
import json, os, random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'src/data/restaurants.barcelona.json')
HAND_MADE = 40

# per cuisine: price levels to draw from, dishes, diets it usually caters for (with a chance), usual allergens, who likes it
C = {
 'tapas': dict(price=[1,2,2,2,3], dishes=['patatas bravas','croquetas','tortilla','pan con tomate','cured ham','bombas','anchovies','grilled octopus','vermouth','padrón peppers','montaditos','garlic prawns'],
   diets={'vegetarian':.9,'pescatarian':1,'gluten-free':.2}, allergens=[], pop=['Groups of friends','Locals after work','First-time visitors','Late diners','Wine lovers','Small groups','Sharing-plate fans']),
 'catalan': dict(price=[2,2,3,3,4], dishes=['pa amb tomàquet','canelons','butifarra','black rice','fideuà','escalivada','crema catalana','suquet de peix','fried artichokes','calçots','roast duck','croquetas'],
   diets={'pescatarian':1,'vegetarian':.55,'gluten-free':.25}, allergens=['nuts'], pop=['Classic-cuisine fans','Food explorers','Locals after work','Special occasions','Families','Meat lovers']),
 'spanish': dict(price=[1,2,2,2,3], dishes=['paella','tortilla','menú del día','cured ham','grilled lamb','lentil stew','crema catalana','gazpacho','pulpo a la gallega','croquetas','fried calamari'],
   diets={'pescatarian':1,'vegetarian':.75,'gluten-free':.2}, allergens=['eggs'], pop=['Lunch crowd','Classic-cuisine fans','Budget travellers','Families','Small groups','Locals after work']),
 'seafood': dict(price=[2,3,3,4], dishes=['seafood paella','grilled prawns','mussels','fried fish','clams','black rice','oysters','razor clams','grilled octopus','lobster rice','seafood platter'],
   diets={'pescatarian':1,'gluten-free':.7,'vegetarian':.15}, allergens=['shellfish'], pop=['Seafood fans','Special occasions','Groups of friends','Beach-day groups','Locals after work']),
 'italian': dict(price=[2,2,3,3], dishes=['fresh pasta','carbonara','lasagne','burrata','risotto','tiramisu','gnocchi','ravioli','pizza','vitello tonnato'],
   diets={'vegetarian':1,'pescatarian':1,'gluten-free':.25,'vegan':.2}, allergens=['gluten','dairy'], pop=['Date nights','Families','Pasta lovers','Groups of friends','First-time visitors']),
 'pizza': dict(price=[1,1,2,2], dishes=['margherita','neapolitan pizza','pizza','calzone','burrata pizza','garlic bread','tiramisu','pizza by the slice','diavola'],
   diets={'vegetarian':1,'pescatarian':1,'gluten-free':.3,'vegan':.3}, allergens=['gluten','dairy'], pop=['Families','Budget travellers','Groups of friends','Locals after work','Mixed-diet groups']),
 'japanese': dict(price=[2,3,3,4], dishes=['sushi','nigiri','sashimi','gyoza','tempura','udon','maki rolls','edamame','yakitori','tuna tataki'],
   diets={'pescatarian':1,'vegetarian':.35,'gluten-free':.2}, allergens=['shellfish'], pop=['Sushi lovers','Date nights','Food explorers','Small groups']),
 'ramen': dict(price=[1,2,2], dishes=['tonkotsu ramen','miso ramen','gyoza','bao','shoyu ramen','karaage','veggie ramen'],
   diets={'vegetarian':.8,'pescatarian':.9,'vegan':.4}, allergens=['gluten','eggs'], pop=['Noodle fans','Budget travellers','Small groups','Late diners']),
 'burger': dict(price=[1,2,2], dishes=['cheeseburger','smash burger','fries','veggie burger','chicken burger','craft beer','milkshake','onion rings'],
   diets={'vegetarian':.85,'pescatarian':.85,'vegan':.45,'halal':.25,'gluten-free':.3}, allergens=['gluten'], pop=['Groups of friends','Budget travellers','Families','Craft-beer fans','Late diners']),
 'mexican': dict(price=[1,2,2,3], dishes=['tacos al pastor','guacamole','nachos','quesadillas','margaritas','burritos','ceviche','mezcal','cochinita pibil'],
   diets={'vegetarian':1,'pescatarian':1,'vegan':.6,'gluten-free':.7}, allergens=[], pop=['Groups of friends','Budget travellers','Food explorers','Late diners']),
 'indian': dict(price=[1,2,2], dishes=['butter chicken','dal','naan','biryani','samosas','chana masala','tikka masala','palak paneer','mango lassi'],
   diets={'vegetarian':1,'pescatarian':1,'vegan':.8,'halal':.8,'gluten-free':.3}, allergens=['nuts','dairy'], pop=['Spice lovers','Mixed-diet groups','Budget travellers','Small groups']),
 'vegan': dict(price=[2,2,3], dishes=['buddha bowl','vegan burger','seasonal soup','vegan cake','seitan','vegan tapas','hummus','natural wine','fresh juice'],
   diets={'vegetarian':1,'vegan':1,'pescatarian':1,'halal':1,'gluten-free':.5}, allergens=['nuts'], pop=['Plant-based eaters','Mixed-diet groups','Lunch crowd','Food explorers']),
 'lebanese': dict(price=[1,2,2], dishes=['hummus','falafel','mezze','shawarma','tabbouleh','baba ganoush','grilled halloumi','mint tea','baklava'],
   diets={'vegetarian':1,'vegan':.9,'pescatarian':1,'halal':.9}, allergens=['nuts'], pop=['Sharing-plate fans','Mixed-diet groups','Budget travellers','Small groups']),
 'steak': dict(price=[2,3,3,4], dishes=['entraña steak','dry-aged steak','empanadas','chimichurri','grilled ribs','provoleta','red wine','steak tartare','chorizo criollo'],
   diets={'gluten-free':.9,'vegetarian':.15}, allergens=[], pop=['Meat lovers','Groups of friends','Date nights','Special occasions']),
 'chinese': dict(price=[1,2,2], dishes=['dumplings','dim sum','Peking duck','fried rice','hand-pulled noodles','mapo tofu','spring rolls','hot pot','bao'],
   diets={'vegetarian':.8,'pescatarian':.9,'vegan':.4}, allergens=['gluten','shellfish'], pop=['Groups of friends','Budget travellers','Families','Food explorers','Sharing-plate fans']),
 'thai': dict(price=[2,2,3], dishes=['pad thai','green curry','tom yum','papaya salad','massaman curry','spring rolls','mango sticky rice','red curry'],
   diets={'vegetarian':.9,'pescatarian':1,'vegan':.6,'gluten-free':.6}, allergens=['nuts','shellfish'], pop=['Spice lovers','Date nights','Small groups','Food explorers']),
 'korean': dict(price=[2,2,3], dishes=['bibimbap','Korean fried chicken','kimchi','Korean BBQ','tteokbokki','japchae','bulgogi'],
   diets={'vegetarian':.7,'pescatarian':.8,'vegan':.3}, allergens=['gluten','eggs'], pop=['Food explorers','Groups of friends','Spice lovers','Small groups']),
 'peruvian': dict(price=[2,3,3], dishes=['ceviche','lomo saltado','causa','pisco sour','ají de gallina','tiradito','anticuchos','arroz chaufa'],
   diets={'pescatarian':1,'gluten-free':.6,'vegetarian':.4}, allergens=['shellfish'], pop=['Food explorers','Seafood fans','Date nights','Groups of friends']),
 'mediterranean': dict(price=[2,2,3,3], dishes=['grilled fish','grilled vegetables','hummus','rice of the day','burrata salad','grilled octopus','lamb shoulder','seasonal salad','olive oil cake'],
   diets={'vegetarian':.9,'pescatarian':1,'vegan':.4,'gluten-free':.5}, allergens=[], pop=['Mixed-diet groups','Date nights','Lunch crowd','Families','Groups of friends']),
 'greek': dict(price=[1,2,2], dishes=['Greek salad','souvlaki','moussaka','tzatziki','gyros','grilled halloumi','spanakopita'],
   diets={'vegetarian':1,'pescatarian':1,'gluten-free':.4}, allergens=['dairy'], pop=['Sharing-plate fans','Families','Budget travellers','Small groups']),
 'turkish': dict(price=[1,1,2], dishes=['döner kebab','dürüm','falafel','lahmacun','mixed grill','baklava','ayran','pide'],
   diets={'vegetarian':.8,'pescatarian':.8,'halal':1,'vegan':.3}, allergens=['gluten'], pop=['Budget travellers','Late diners','Groups of friends','Small groups']),
}

# first half of the review: the food, with one dish of the place
FOOD_LINES = ['The {d} alone is worth the trip.', 'Go for the {d}, we ordered it twice.', 'Best {d} we had all week.', 'Honest cooking, and the {d} stood out.',
              'We shared everything and fought over the {d}.', 'Simple menu, great {d}.', 'The {d} was exactly what we hoped for.', 'Order the {d} and thank us later.']
# second half: one thing about the place, picked by a vibe tag, the price or how hard a table is
PLACE_LINES = {
 'traditional': ['Feels like it has not changed in decades.', 'Old-school room and old-school service.'],
 'trendy': ['Stylish room and a young crowd.', 'Looks great, and the playlist is good too.'],
 'local': ['Mostly neighbours at the other tables.', 'Hardly a tourist in sight.'],
 'touristy': ['Busy with visitors, but it earns the queue.', 'Touristy street, honest kitchen.'],
 'posh': ['Polished service, dress up a little.', 'A proper treat, and priced like one.'],
 'casual': ['No fuss, come as you are.', 'Relaxed and quick.'],
 'cosy': ['Small, warm room with few tables.', 'Tiny and snug, lovely on a cold evening.'],
 'lively': ['Loud and fun, not for a quiet talk.', 'Buzzing until late.'],
 'quiet': ['Calm enough to actually talk.', 'A quiet corner away from the crowds.'],
 'family': ['Easy with kids and big tables.', 'Staff were lovely with our children.'],
 'cheap': ['Hard to beat at this price.', 'Great value for the area.'],
 'book': ['Book ahead, it fills up fast.', 'We only got in because we reserved.'],
}
CLASH = [{'lively','quiet'}, {'posh','casual'}, {'local','touristy'}, {'traditional','trendy'}, {'posh','family'}]
VIBE_BY_CUISINE = {
 'tapas': ['lively','traditional','casual','local'], 'catalan': ['traditional','local','cosy','quiet'], 'spanish': ['traditional','family','local','casual'],
 'seafood': ['traditional','lively','family','posh'], 'italian': ['cosy','family','casual','trendy'], 'pizza': ['casual','family','lively','local'],
 'japanese': ['quiet','trendy','cosy','posh'], 'ramen': ['casual','lively','trendy','cosy'], 'burger': ['casual','lively','trendy','family'],
 'mexican': ['lively','casual','trendy','cosy'], 'indian': ['casual','cosy','family','quiet'], 'vegan': ['trendy','casual','cosy','quiet'],
 'lebanese': ['casual','cosy','family','lively'], 'steak': ['traditional','lively','posh','family'], 'chinese': ['casual','family','lively','local'],
 'thai': ['cosy','trendy','quiet','casual'], 'korean': ['trendy','casual','lively','cosy'], 'peruvian': ['trendy','lively','cosy','posh'],
 'mediterranean': ['trendy','quiet','cosy','family'], 'greek': ['casual','family','cosy','lively'], 'turkish': ['casual','lively','local','family'],
}
VISITOR_AREAS = {'Barri Gòtic', 'Barceloneta', 'El Born', 'Sagrada Família', 'El Raval'}
CENTRAL = VISITOR_AREAS | {'Eixample', 'Gràcia', 'Sant Antoni', 'Poble-sec', 'Poblenou', 'Vila Olímpica del Poblenou', 'Fort Pienc'}

def weighted(rnd, options):
    total = sum(w for _, w in options)
    x = rnd.random() * total
    for value, w in options:
        x -= w
        if x <= 0: return value
    return options[-1][0]

def tidy(name):
    return name.title() if name.isupper() and len(name) > 4 else name

class Pool:
    """Hands out photos so every picture is used about equally often."""
    def __init__(self, items, seed):
        self.items = list(items); random.Random(seed).shuffle(self.items); self.i = 0
    def next(self, avoid=None):
        for _ in range(len(self.items)):
            p = self.items[self.i % len(self.items)]; self.i += 1
            if p['src'] != avoid: return p
        return p

def build():
    places = json.load(open(DATA))[:HAND_MADE]
    selected = json.load(open(os.path.join(ROOT, 'scripts/dataset/osm-selected.json')))
    pool = json.load(open(os.path.join(ROOT, 'scripts/dataset/photo-pool.json')))
    food, inside = {}, []
    for r in places:  # the hand-made places share their photos with new places of the same cuisine
        for p in r['photos']:
            (inside if p['kind'] == 'inside' else food.setdefault(r['primaryType'], [])).append(p)
    for p in pool:
        photo = {'src': '/photos/' + p['file'], 'attribution': f"{p['creator']}, {p['license']}", 'kind': 'inside' if p['cuisine'] == 'inside' else 'food'}
        (inside if p['cuisine'] == 'inside' else food.setdefault(p['cuisine'], [])).append(photo)
    food = {c: Pool(v, 7) for c, v in food.items()}
    inside = Pool(inside, 7)

    for s in selected:
        rnd = random.Random(s['osmId'])
        c = s['cuisine']; spec = C[c]; area = s['barri']
        price = rnd.choice(spec['price'])
        # vibes: two or three that do not contradict each other, shaped by cuisine, price and part of town
        options = [(v, 3 - i * 0.5) for i, v in enumerate(VIBE_BY_CUISINE[c])]
        options += [('touristy', 2.5 if area in VISITOR_AREAS else 0.2), ('local', 0.6 if area in CENTRAL else 3), ('posh', 3 if price >= 3 else 0), ('quiet', 0.3 if area in CENTRAL else 1.2)]
        if price == 4: options = [o for o in options if o[0] != 'casual']
        if price < 3: options = [o for o in options if o[0] != 'posh']
        vibes = []
        while len(vibes) < (3 if rnd.random() < 0.65 else 2):
            v = weighted(rnd, options)
            if v not in vibes and not any({v, w} in CLASH for w in vibes): vibes.append(v)
        rating = round(min(4.8, max(4.0, rnd.gauss(4.3, 0.2))), 1)
        reviews = int(round(min(5200, max(60, rnd.lognormvariate(6.6, 0.8) * (1.5 if area in VISITOR_AREAS else 1))), -1))
        dishes = rnd.sample(spec['dishes'], 3)
        diets = [d for d, chance in spec['diets'].items() if rnd.random() < chance]
        for tag, diet in (('veg', 'vegetarian'), ('vegan', 'vegan'), ('gf', 'gluten-free'), ('halal', 'halal')):  # what OpenStreetMap knows wins
            if s.get(tag) in ('yes', 'only') and diet not in diets: diets.append(diet)
            if s.get(tag) == 'no' and diet in diets: diets.remove(diet)
        if 'vegan' in diets and 'vegetarian' not in diets: diets.append('vegetarian')
        allergens = [a for a in spec['allergens'] if rnd.random() < 0.7]
        # tables: pricey and well-rated places are harder to walk into
        demand = (price - 1) * 0.9 + (rating - 4.0) * 2 + rnd.random() * 1.2
        walk_up = 0 if price == 4 or demand > 3 else 2 if demand > 2.1 else 4 if demand > 0.9 else 6
        walk_in = 'easy' if walk_up >= 4 else 'sometimes' if walk_up >= 2 else 'rare'
        ahead = 'before-trip' if price == 4 or (walk_in == 'rare' and rnd.random() < 0.4) else 'day-before' if walk_in == 'rare' or (walk_in == 'sometimes' and rnd.random() < 0.4) else 'same-day'
        start = rnd.choice([19 * 60, 19 * 60 + 30])
        party, slots = 2, []
        for i in range(6):
            party = min(8, party + rnd.choice([0, 0, 1, 2, 2, 4]) if i else rnd.choice([2, 2, 3, 4]))
            t = start + i * 30
            slots.append({'time': f'{t // 60}:{t % 60:02d}', 'maxParty': party})
        slots[-1]['maxParty'] = 8
        hint = 'book' if walk_in == 'rare' and rnd.random() < 0.5 else 'cheap' if price == 1 and rnd.random() < 0.5 else rnd.choice(vibes)
        text = f"{rnd.choice(FOOD_LINES).format(d=dishes[0])} {rnd.choice(PLACE_LINES[hint])}"
        text = text[0].upper() + text[1:]
        first = food[c].next()
        places.append({
            'id': f"osm-{s['osmId']}", 'displayName': tidy(s['name']), 'primaryType': c,
            'location': {'latitude': s['lat'], 'longitude': s['lng']},
            'neighbourhood': area, 'formattedAddress': f"{s['street']}, Barcelona",
            'priceLevel': price, 'rating': rating, 'userRatingCount': reviews,
            'photos': [first, inside.next(), food[c].next(avoid=first['src'])],
            'sample': {
                'vibes': vibes, 'dishes': dishes, 'dietOptions': diets, 'allergens': allergens,
                'reservation': {'walkInUpTo': walk_up, 'slots': slots},
                'popularWith': rnd.sample(spec['pop'], 2),
                'booking': {'walkIn': walk_in, 'bookAhead': ahead},
                'topReview': {'text': text, 'rating': 5 if rating >= 4.4 or rnd.random() < 0.3 else 4},
            },
        })
    json.dump(places, open(DATA, 'w'), ensure_ascii=False, indent=2)
    open(DATA, 'a').write('\n')
    print(len(places), 'places written')

if __name__ == '__main__':
    build()
