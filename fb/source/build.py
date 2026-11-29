"""Usage: python3 build.py ../fb-content.js   (run from fb/source/; needs Python markdown + Node)
Builds fb/fb-content.js for the Clarendon training portal from the manual (markdown export of the Doc)."""
import re, json, subprocess, markdown, sys, os

HERE = os.path.dirname(os.path.abspath(__file__))
md = open(os.path.join(HERE, 'manual.md'), encoding='utf-8').read()
parts = re.split(r'^## ', md, flags=re.M)[1:]
secs = {}
for p in parts:
    title, body = p.split('\n', 1)
    secs[title.strip()] = body.strip()

def html(s):
    s = re.sub(r'^- \[ \] ', '- ☐ ', s, flags=re.M)
    s = s.replace('\\$', '$')
    return markdown.markdown(s, extensions=['tables', 'sane_lists'])

def lead(body):
    return re.split(r'\n\s*\n', body)[0].replace('**', '')

ICONS = {'m1': 'star', 'm2': 'alert', 'm3': 'table', 'm4': 'steps', 'm5': 'pad', 'm6': 'tray', 'm7': 'beer', 'm8': 'wine',
         'm9': 'cup', 'm10': 'tea', 'm11': 'gift', 'm12': 'chat', 'm13': 'card', 'm14': 'tree', 'm15': 'clip',
         'food': 'plate', 'drinks': 'glass', 'festive': 'tree'}
SECTIONS = []
for title, body in secs.items():
    m = re.match(r'Module (\d+): (.*)', title)
    if m:
        sid = 'm' + m.group(1)
        SECTIONS.append(dict(id=sid, num=int(m.group(1)), title=m.group(2), kind='module', lead=lead(body), html=html(body)))
    elif title.startswith('Menu knowledge: food'):
        SECTIONS.append(dict(id='food', num='A–B', title='Food menus', kind='menu', lead=lead(body), html=html(body)))
    elif title.startswith('Menu knowledge C'):
        SECTIONS.append(dict(id='drinks', num='C', title='Drinks, cocktails and wine', kind='menu', lead=lead(body), html=html(body)))
    elif title.startswith('Menu knowledge D'):
        SECTIONS.append(dict(id='festive', num='D', title='Festive menus 2026', kind='menu', lead=lead(body), html=html(body)))
    elif title == 'How to use this manual':
        INTRO = html(body)
for s in SECTIONS:
    s['icon'] = ICONS.get(s['id'], 'star')
    s['supervisor'] = s['id'] == 'm15'

def tables(body):
    out = []
    lines = body.split('\n')
    i = 0
    caption = ''
    while i < len(lines):
        l = lines[i]
        if l.startswith('**') and not l.startswith('| '):
            caption = re.sub(r'\*\*', '', l).strip()
        if l.startswith('| ') and i + 1 < len(lines) and lines[i + 1].startswith('| ---'):
            head = [c.strip() for c in l.strip('|').split('|')]
            rows = []
            i += 2
            while i < len(lines) and lines[i].startswith('|'):
                rows.append([c.strip() for c in lines[i].strip().strip('|').split('|')])
                i += 1
            out.append((caption, head, rows))
            continue
        i += 1
    return out

def price_split(name):
    m = re.match(r'(.*?) \((£[\d.]+)\)$', name)
    return (m.group(1), m.group(2)) if m else (name, '')

DISHES = []
for cap, head, rows in tables(secs['Menu knowledge: food']):
    menu = cap.split(':')[0].replace('Menu A', 'À la carte').replace('Menu B', 'Bar and grill')
    if cap.startswith('Sunday'): menu = 'Sunday lunch'
    if cap.startswith('Children'): menu = "Children's menu"
    for r in rows:
        raw = r[0].replace('\\', '')
        prices = re.findall(r'\((£[\d.]+)\)', raw)
        name = re.sub(r'\s*\(£[\d.]+\)', '', raw).strip()
        DISHES.append(dict(menu=menu, name=name, price=' / '.join(prices), desc=r[1], allergens=r[2], diet=r[3] if len(r) > 3 else ''))
for cap, head, rows in tables(secs['Menu knowledge D: festive 2026']):
    menu = ('Festive Afternoon Tea' if 'Afternoon Tea' in cap else 'Festive dining and party nights' if cap.startswith('Festive')
            else 'Christmas Day Lunch' if cap.startswith('Christmas') else "New Year's Eve")
    for r in rows:
        al, diet = r[3], ''
        if al.strip() in ('VE', 'V'): al, diet = 'None listed', al.strip()
        if '; GFA' in al: al, diet = al.replace('; GFA', ''), 'GFA'
        DISHES.append(dict(menu=menu, course=r[0], name=r[1], price='', desc=r[2], allergens=al, diet=diet))
DRINKS = []
for cap, head, rows in tables(secs['Menu knowledge C: drinks, cocktails and wine']):
    if head[0] == 'Cocktail':
        for r in rows: DRINKS.append(dict(kind='Cocktail', name=r[0], desc=r[1], price=r[2]))
    elif head[0] == 'Wine':
        grp = ''
        for r in rows:
            if r[0].startswith('**'): grp = r[0].strip('*'); continue
            DRINKS.append(dict(kind=grp + ' wine' if 'Sparkling' not in grp else 'Sparkling', name=r[0], desc=r[1], price=''))

QUIZ = json.loads(subprocess.check_output(['node', '-e', 'console.log(JSON.stringify(require(process.argv[1])))', os.path.join(HERE, 'quiz-bank.js')]))

ALLERGEN_TEST = [
    ["Which of these is one of the 14 major allergens?", "Lupin", "Garlic", "Tomato", "Chocolate"],
    ["What are the four steps of the allergy order process?", "Ask, Check with the chef, Mark the order, Confirm at the pass", "Ask, Guess, Serve, Smile", "Read the menu, Tell the guest, Serve, Clear", "Check, Cook, Carry, Clear"],
    ["Which allergens are in the Panko Cod Bites?", "Celery, fish, soya, gluten, eggs, sesame", "Fish and gluten only", "Fish, milk, eggs", "Celery, fish, mustard, sulphites"],
    ["Which bar menu dishes contain fish?", "Mackerel Rillettes, Beer-Battered Fish, Caesar Salad", "Beer-Battered Fish only", "Steak & Ale Pie and Caesar Salad", "Terrine and Mackerel Rillettes"],
    ["Which dessert contains tree nuts?", "Caramel Mousse", "Dark Chocolate Tart", "Sticky Toffee Gingerbread Sponge", "Vegan Chocolate & Orange Mousse"],
    ["Which à la carte dishes contain sesame?", "Panko Cod Bites and Hearty Autumn Vegetable Bowl", "Pork Belly and Brisket", "Salmon and Chicken", "None"],
    ["The skin-on fries are marked M/C G. What does that mean?", "They may contain gluten; check with the chef", "They are gluten-free", "They contain milk", "They are vegan"],
    ["Which festive dishes contain crustaceans?", "Smoked Salmon Mousse (brown crab) and Crab Panna Cotta", "Turkey and Christmas Pudding", "Sea Bass and Scallop", "Beef Wellington"],
    ["A coeliac guest's soup arrives with croutons. What do you do?", "Take it back so the chef remakes it", "Remove the croutons", "Serve it and apologise", "Offer them bread instead"],
    ["What do you tell a guest about traces?", "Our kitchen handles all 14 allergens, so we can't rule out traces", "Our food is completely allergen-free", "There are no traces in anything", "Only nuts may be present"],
]

TRAINERS = [
    dict(code='13123', name='Glenn Tarry', role='F&B Manager', lead=True),
    dict(code='12687', name='Manjinder Kaur Shergill', role='F&B Supervisor'),
    dict(code='12684', name='Jomy Mathai Joy', role='Bar Supervisor'),
    dict(code='13113', name='David Damms-Ingle', role='Head Chef'),
    dict(code='13143', name='Stylianos Panouchos', role='Sous Chef'),
]
TEAM = [  # HosPEOPLE staff list, 12 Nov 2026 — code = HosTIME clock-in code. New starters on the live HosTIME roster appear automatically.
    ('13123', 'Glenn Tarry', 'F&B Manager', 'managers', 'Gold'), ('12687', 'Manjinder Kaur Shergill', 'F&B Supervisor', 'managers', 'Gold'),
    ('12684', 'Jomy Mathai Joy', 'Bar Supervisor', 'managers', 'Gold'),
    ('12942', 'Nevin Babu', 'F&B Team Member', 'restaurant', 'Silver'), ('12690', 'Anael Nkunga', 'F&B Team Member', 'restaurant', 'Silver'),
    ('12872', 'Caitlin Playdon', 'F&B Team Member', 'restaurant', 'Silver'), ('12945', 'Jaimie-Leigh Watts', 'F&B Team Member', 'restaurant', 'Silver'),
    ('12948', 'Cameron McGregor', 'F&B Team Member', 'restaurant', 'Silver'), ('13077', 'Lily-Mae Mcdonald', 'F&B Team Member', 'restaurant', 'Silver'),
    ('13078', 'Betel Elias', 'F&B Team Member', 'restaurant', 'Silver'), ('13079', 'Olivia Hale', 'F&B Team Member', 'restaurant', 'Silver'),
    ('13083', 'Darren Younge', 'F&B Team Member', 'restaurant', 'Silver'), ('13084', 'Reuven Shergill', 'F&B Team Member', 'restaurant', 'Silver'),
    ('13091', 'Jayan Gerget', 'F&B Team Member', 'restaurant', 'Silver'), ('12874', 'Dhruvilsinh Chauhan', 'Breakfast Team Member', 'restaurant', 'Bronze'),
    ('13163', 'Ellie Bessant', 'Bar Team Member', 'bar', 'Silver'), ('13164', 'Sarah Odell', 'Bar Team Member', 'bar', 'Silver'),
    ('13113', 'David Damms-Ingle', 'Head Chef', 'kitchen', 'Kitchen'), ('13143', 'Stylianos Panouchos', 'Sous Chef', 'kitchen', 'Kitchen'),
    ('12803', 'Devendra Subedi', 'Junior Sous Chef', 'kitchen', 'Kitchen'), ('13119', 'Ashleigh Weston', 'Chef de Partie', 'kitchen', 'Kitchen'),
    ('12906', 'David Marshall', 'Kitchen Porter', 'kitchen', 'Kitchen'), ('12949', 'Nathan Field', 'Kitchen Porter', 'kitchen', 'Kitchen'),
    ('13121', 'Noah Morgan-Fisher', 'Kitchen Porter', 'kitchen', 'Kitchen'), ('13162', 'Adam Saillogest', 'Kitchen Porter', 'kitchen', 'Kitchen'),
]
data = dict(version='2026-11-29 (menus 2026 pack)', intro=INTRO, sections=SECTIONS, dishes=DISHES, drinks=DRINKS, quiz=QUIZ,
            allergenTest=ALLERGEN_TEST, trainers=TRAINERS,
            team=[dict(code=c, name=n, role=r, dept=d, target=t) for c, n, r, d, t in TEAM])
out = '/* The Clarendon F&B Training Academy — content built from the training manual (Claude Doc), ' + data['version'] + '.\n   Rebuild with build.py when the manual changes. */\nwindow.FB_CONTENT=' + json.dumps(data, ensure_ascii=False) + ';\n'
open(sys.argv[1], 'w', encoding='utf-8').write(out)
print(len(SECTIONS), 'sections', len(DISHES), 'dishes', len(DRINKS), 'drinks', len(out), 'bytes')
