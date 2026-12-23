/* Menu Builder starting data — website menus and prices (22 Dec 2026), David's own batch costings from his notes of 22 Dec, and HosPRO estimates for everything else (estimated UK catering wholesale prices, ex VAT). Loaded once; after that the data lives in Firebase. */
window.MB_SEED={
"version": "2026-12-22",
"settings": {
"target": 0.7,
"vat": 0.2
},
"ingredients": {
"beef_brisket": {
"id": "beef_brisket",
"name": "Beef brisket",
"unit": "kg",
"price": 10.5,
"cat": "Meat",
"src": "Estimate"
},
"beef_ribeye": {
"id": "beef_ribeye",
"name": "Beef ribeye steak",
"unit": "kg",
"price": 34.0,
"cat": "Meat",
"src": "Estimate"
},
"beef_rump": {
"id": "beef_rump",
"name": "Beef rump steak",
"unit": "kg",
"price": 22.0,
"cat": "Meat",
"src": "Estimate"
},
"beef_striploin": {
"id": "beef_striploin",
"name": "Beef striploin (roasting)",
"unit": "kg",
"price": 27.0,
"cat": "Meat",
"src": "Estimate"
},
"beef_diced": {
"id": "beef_diced",
"name": "Diced braising steak",
"unit": "kg",
"price": 12.5,
"cat": "Meat",
"src": "Estimate"
},
"beef_mince": {
"id": "beef_mince",
"name": "Beef mince 15%",
"unit": "kg",
"price": 8.2,
"cat": "Meat",
"src": "Estimate"
},
"burger_patty": {
"id": "burger_patty",
"name": "Beef burger patty 4oz",
"unit": "each",
"price": 0.95,
"cat": "Meat",
"src": "Estimate"
},
"chicken_breast": {
"id": "chicken_breast",
"name": "Chicken breast fillet",
"unit": "kg",
"price": 7.8,
"cat": "Meat",
"src": "Estimate"
},
"chicken_supreme": {
"id": "chicken_supreme",
"name": "Chicken supreme",
"unit": "kg",
"price": 9.5,
"cat": "Meat",
"src": "Estimate"
},
"chicken_thigh": {
"id": "chicken_thigh",
"name": "Chicken thigh boneless",
"unit": "kg",
"price": 6.5,
"cat": "Meat",
"src": "Estimate"
},
"ham_hock": {
"id": "ham_hock",
"name": "Ham hock",
"unit": "kg",
"price": 4.8,
"cat": "Meat",
"src": "Estimate"
},
"pork_belly": {
"id": "pork_belly",
"name": "Pork belly",
"unit": "kg",
"price": 7.2,
"cat": "Meat",
"src": "Estimate"
},
"pork_shoulder": {
"id": "pork_shoulder",
"name": "Pork shoulder",
"unit": "kg",
"price": 6.2,
"cat": "Meat",
"src": "Estimate"
},
"black_pudding": {
"id": "black_pudding",
"name": "Black pudding",
"unit": "kg",
"price": 6.5,
"cat": "Meat",
"src": "Estimate"
},
"bacon_streaky": {
"id": "bacon_streaky",
"name": "Streaky bacon",
"unit": "kg",
"price": 9.0,
"cat": "Meat",
"src": "Estimate"
},
"sausage": {
"id": "sausage",
"name": "Pork sausages",
"unit": "kg",
"price": 6.0,
"cat": "Meat",
"src": "Estimate"
},
"nuggets": {
"id": "nuggets",
"name": "Chicken nuggets (frozen)",
"unit": "kg",
"price": 6.2,
"cat": "Meat",
"src": "Estimate"
},
"ham_sliced": {
"id": "ham_sliced",
"name": "Honey roast ham (sliced)",
"unit": "kg",
"price": 10.5,
"cat": "Meat",
"src": "Estimate"
},
"salmon_fillet": {
"id": "salmon_fillet",
"name": "Salmon fillet",
"unit": "kg",
"price": 18.5,
"cat": "Fish",
"src": "Estimate"
},
"cod_fillet": {
"id": "cod_fillet",
"name": "Cod fillet",
"unit": "kg",
"price": 17.0,
"cat": "Fish",
"src": "Estimate"
},
"haddock_fillet": {
"id": "haddock_fillet",
"name": "Haddock fillet",
"unit": "kg",
"price": 16.5,
"cat": "Fish",
"src": "Estimate"
},
"smoked_mackerel": {
"id": "smoked_mackerel",
"name": "Smoked mackerel",
"unit": "kg",
"price": 14.0,
"cat": "Fish",
"src": "Estimate"
},
"smoked_salmon": {
"id": "smoked_salmon",
"name": "Smoked salmon",
"unit": "kg",
"price": 26.0,
"cat": "Fish",
"src": "Estimate"
},
"anchovy": {
"id": "anchovy",
"name": "Anchovy fillets",
"unit": "kg",
"price": 28.0,
"cat": "Fish",
"src": "Estimate"
},
"fish_goujon": {
"id": "fish_goujon",
"name": "Kids fish goujons (frozen)",
"unit": "kg",
"price": 8.5,
"cat": "Fish",
"src": "Estimate"
},
"butter": {
"id": "butter",
"name": "Butter (unsalted)",
"unit": "kg",
"price": 7.6,
"cat": "Dairy",
"src": "Estimate"
},
"double_cream": {
"id": "double_cream",
"name": "Double cream",
"unit": "l",
"price": 3.8,
"cat": "Dairy",
"src": "Estimate"
},
"milk": {
"id": "milk",
"name": "Whole milk",
"unit": "l",
"price": 1.1,
"cat": "Dairy",
"src": "Estimate"
},
"cream_cheese": {
"id": "cream_cheese",
"name": "Cream cheese",
"unit": "kg",
"price": 5.2,
"cat": "Dairy",
"src": "Estimate"
},
"goats_cheese": {
"id": "goats_cheese",
"name": "Goat's cheese log",
"unit": "kg",
"price": 14.0,
"cat": "Dairy",
"src": "Estimate"
},
"parmesan": {
"id": "parmesan",
"name": "Parmesan",
"unit": "kg",
"price": 18.0,
"cat": "Dairy",
"src": "Estimate"
},
"cheddar": {
"id": "cheddar",
"name": "Mature Cheddar",
"unit": "kg",
"price": 8.5,
"cat": "Dairy",
"src": "Estimate"
},
"applewood": {
"id": "applewood",
"name": "Smoked applewood cheese",
"unit": "kg",
"price": 11.5,
"cat": "Dairy",
"src": "Estimate"
},
"cheese_board": {
"id": "cheese_board",
"name": "Cheese board selection (3 cheeses)",
"unit": "kg",
"price": 16.0,
"cat": "Dairy",
"src": "Estimate"
},
"eggs": {
"id": "eggs",
"name": "Free-range eggs",
"unit": "each",
"price": 0.26,
"cat": "Dairy",
"src": "Estimate"
},
"clotted_cream": {
"id": "clotted_cream",
"name": "Clotted cream",
"unit": "kg",
"price": 8.0,
"cat": "Dairy",
"src": "Estimate"
},
"ice_cream": {
"id": "ice_cream",
"name": "Vanilla ice cream",
"unit": "l",
"price": 4.2,
"cat": "Dairy",
"src": "Estimate"
},
"sorbet": {
"id": "sorbet",
"name": "Fruit sorbet",
"unit": "l",
"price": 6.5,
"cat": "Dairy",
"src": "Estimate"
},
"creme_fraiche": {
"id": "creme_fraiche",
"name": "Crème fraîche",
"unit": "kg",
"price": 4.5,
"cat": "Dairy",
"src": "Estimate"
},
"potato": {
"id": "potato",
"name": "Potatoes (Maris Piper)",
"unit": "kg",
"price": 0.75,
"cat": "Veg",
"src": "Estimate"
},
"sweet_potato": {
"id": "sweet_potato",
"name": "Sweet potatoes",
"unit": "kg",
"price": 1.7,
"cat": "Veg",
"src": "Estimate"
},
"carrot": {
"id": "carrot",
"name": "Carrots",
"unit": "kg",
"price": 0.8,
"cat": "Veg",
"src": "Estimate"
},
"onion": {
"id": "onion",
"name": "Onions",
"unit": "kg",
"price": 0.9,
"cat": "Veg",
"src": "Estimate"
},
"shallot": {
"id": "shallot",
"name": "Shallots",
"unit": "kg",
"price": 2.8,
"cat": "Veg",
"src": "Estimate"
},
"leek": {
"id": "leek",
"name": "Leeks",
"unit": "kg",
"price": 2.2,
"cat": "Veg",
"src": "Estimate"
},
"cauliflower": {
"id": "cauliflower",
"name": "Cauliflower",
"unit": "kg",
"price": 2.0,
"cat": "Veg",
"src": "Estimate"
},
"celeriac": {
"id": "celeriac",
"name": "Celeriac",
"unit": "kg",
"price": 2.1,
"cat": "Veg",
"src": "Estimate"
},
"red_cabbage": {
"id": "red_cabbage",
"name": "Red cabbage",
"unit": "kg",
"price": 1.2,
"cat": "Veg",
"src": "Estimate"
},
"cavolo_nero": {
"id": "cavolo_nero",
"name": "Cavolo nero",
"unit": "kg",
"price": 9.0,
"cat": "Veg",
"src": "Estimate"
},
"tenderstem": {
"id": "tenderstem",
"name": "Tenderstem broccoli",
"unit": "kg",
"price": 9.5,
"cat": "Veg",
"src": "Estimate"
},
"greens": {
"id": "greens",
"name": "Seasonal greens",
"unit": "kg",
"price": 4.0,
"cat": "Veg",
"src": "Estimate"
},
"peas": {
"id": "peas",
"name": "Garden peas (frozen)",
"unit": "kg",
"price": 1.6,
"cat": "Veg",
"src": "Estimate"
},
"rocket": {
"id": "rocket",
"name": "Rocket",
"unit": "kg",
"price": 12.0,
"cat": "Veg",
"src": "Estimate"
},
"watercress": {
"id": "watercress",
"name": "Watercress",
"unit": "kg",
"price": 14.0,
"cat": "Veg",
"src": "Estimate"
},
"baby_gem": {
"id": "baby_gem",
"name": "Baby gem lettuce",
"unit": "each",
"price": 0.55,
"cat": "Veg",
"src": "Estimate"
},
"tomato": {
"id": "tomato",
"name": "Tomatoes",
"unit": "kg",
"price": 2.6,
"cat": "Veg",
"src": "Estimate"
},
"cherry_tomato": {
"id": "cherry_tomato",
"name": "Cherry tomatoes",
"unit": "kg",
"price": 4.5,
"cat": "Veg",
"src": "Estimate"
},
"cucumber": {
"id": "cucumber",
"name": "Cucumber",
"unit": "each",
"price": 0.8,
"cat": "Veg",
"src": "Estimate"
},
"fennel": {
"id": "fennel",
"name": "Fennel",
"unit": "kg",
"price": 3.6,
"cat": "Veg",
"src": "Estimate"
},
"lemon": {
"id": "lemon",
"name": "Lemons",
"unit": "each",
"price": 0.25,
"cat": "Veg",
"src": "Estimate"
},
"garlic": {
"id": "garlic",
"name": "Garlic",
"unit": "kg",
"price": 6.0,
"cat": "Veg",
"src": "Estimate"
},
"ginger": {
"id": "ginger",
"name": "Root ginger",
"unit": "kg",
"price": 5.0,
"cat": "Veg",
"src": "Estimate"
},
"chilli": {
"id": "chilli",
"name": "Fresh chillies",
"unit": "kg",
"price": 9.0,
"cat": "Veg",
"src": "Estimate"
},
"butternut": {
"id": "butternut",
"name": "Butternut squash",
"unit": "kg",
"price": 1.6,
"cat": "Veg",
"src": "Estimate"
},
"chestnut": {
"id": "chestnut",
"name": "Cooked chestnuts",
"unit": "kg",
"price": 12.0,
"cat": "Veg",
"src": "Estimate"
},
"padron": {
"id": "padron",
"name": "Padrón peppers",
"unit": "kg",
"price": 7.5,
"cat": "Veg",
"src": "Estimate"
},
"mixed_leaf": {
"id": "mixed_leaf",
"name": "Mixed salad leaves",
"unit": "kg",
"price": 8.0,
"cat": "Veg",
"src": "Estimate"
},
"spring_onion": {
"id": "spring_onion",
"name": "Spring onions",
"unit": "kg",
"price": 5.0,
"cat": "Veg",
"src": "Estimate"
},
"celery": {
"id": "celery",
"name": "Celery",
"unit": "kg",
"price": 2.0,
"cat": "Veg",
"src": "Estimate"
},
"grapes": {
"id": "grapes",
"name": "Grapes",
"unit": "kg",
"price": 4.5,
"cat": "Veg",
"src": "Estimate"
},
"apple": {
"id": "apple",
"name": "Bramley / eating apples",
"unit": "kg",
"price": 2.2,
"cat": "Veg",
"src": "Estimate"
},
"apricot_dried": {
"id": "apricot_dried",
"name": "Dried apricots",
"unit": "kg",
"price": 7.0,
"cat": "Veg",
"src": "Estimate"
},
"cherries": {
"id": "cherries",
"name": "Frozen cherries",
"unit": "kg",
"price": 6.5,
"cat": "Veg",
"src": "Estimate"
},
"berries": {
"id": "berries",
"name": "Frozen mixed berries",
"unit": "kg",
"price": 5.0,
"cat": "Veg",
"src": "Estimate"
},
"blackcurrant": {
"id": "blackcurrant",
"name": "Blackcurrants (frozen)",
"unit": "kg",
"price": 6.0,
"cat": "Veg",
"src": "Estimate"
},
"orange": {
"id": "orange",
"name": "Oranges",
"unit": "each",
"price": 0.3,
"cat": "Veg",
"src": "Estimate"
},
"micro_herb": {
"id": "micro_herb",
"name": "Micro herbs / pea shoots",
"unit": "kg",
"price": 40.0,
"cat": "Veg",
"src": "Estimate"
},
"herbs": {
"id": "herbs",
"name": "Fresh herbs (thyme, parsley, dill, sage)",
"unit": "kg",
"price": 18.0,
"cat": "Veg",
"src": "Estimate"
},
"chips_tc": {
"id": "chips_tc",
"name": "Triple-cooked chips (frozen)",
"unit": "kg",
"price": 2.4,
"cat": "Frozen",
"src": "Estimate"
},
"fries": {
"id": "fries",
"name": "Skin-on fries (frozen)",
"unit": "kg",
"price": 1.9,
"cat": "Frozen",
"src": "Estimate"
},
"onion_ring": {
"id": "onion_ring",
"name": "Battered onion rings (frozen)",
"unit": "kg",
"price": 4.2,
"cat": "Frozen",
"src": "Estimate"
},
"puff_pastry": {
"id": "puff_pastry",
"name": "Puff pastry",
"unit": "kg",
"price": 4.2,
"cat": "Bakery",
"src": "Estimate"
},
"shortcrust": {
"id": "shortcrust",
"name": "Shortcrust pastry",
"unit": "kg",
"price": 3.8,
"cat": "Bakery",
"src": "Estimate"
},
"filo": {
"id": "filo",
"name": "Filo pastry",
"unit": "kg",
"price": 6.0,
"cat": "Bakery",
"src": "Estimate"
},
"brioche_bun": {
"id": "brioche_bun",
"name": "Brioche bun",
"unit": "each",
"price": 0.45,
"cat": "Bakery",
"src": "Estimate"
},
"vegan_bun": {
"id": "vegan_bun",
"name": "Vegan burger bun",
"unit": "each",
"price": 0.5,
"cat": "Bakery",
"src": "Estimate"
},
"sourdough": {
"id": "sourdough",
"name": "Sourdough loaf",
"unit": "kg",
"price": 3.2,
"cat": "Bakery",
"src": "Estimate"
},
"brioche_loaf": {
"id": "brioche_loaf",
"name": "Brioche loaf",
"unit": "kg",
"price": 5.5,
"cat": "Bakery",
"src": "Estimate"
},
"croissant": {
"id": "croissant",
"name": "Croissant",
"unit": "each",
"price": 0.42,
"cat": "Bakery",
"src": "Estimate"
},
"scone": {
"id": "scone",
"name": "Plain scone (bake-off)",
"unit": "each",
"price": 0.32,
"cat": "Bakery",
"src": "Estimate"
},
"crackers": {
"id": "crackers",
"name": "Cheese crackers",
"unit": "kg",
"price": 8.0,
"cat": "Bakery",
"src": "Estimate"
},
"brandy_snap": {
"id": "brandy_snap",
"name": "Brandy snaps",
"unit": "each",
"price": 0.18,
"cat": "Bakery",
"src": "Estimate"
},
"cookie": {
"id": "cookie",
"name": "Choc & walnut cookie (bake)",
"unit": "each",
"price": 0.25,
"cat": "Bakery",
"src": "Estimate"
},
"garlic_bread": {
"id": "garlic_bread",
"name": "Garlic bread slice",
"unit": "each",
"price": 0.2,
"cat": "Bakery",
"src": "Estimate"
},
"tart_case": {
"id": "tart_case",
"name": "Sweet pastry tart case (individual)",
"unit": "each",
"price": 0.45,
"cat": "Bakery",
"src": "Estimate"
},
"flour": {
"id": "flour",
"name": "Plain flour",
"unit": "kg",
"price": 0.8,
"cat": "Dry",
"src": "Estimate"
},
"sr_flour": {
"id": "sr_flour",
"name": "Self-raising flour",
"unit": "kg",
"price": 0.9,
"cat": "Dry",
"src": "Estimate"
},
"panko": {
"id": "panko",
"name": "Panko breadcrumbs",
"unit": "kg",
"price": 4.0,
"cat": "Dry",
"src": "Estimate"
},
"sugar": {
"id": "sugar",
"name": "Caster sugar",
"unit": "kg",
"price": 1.15,
"cat": "Dry",
"src": "Estimate"
},
"brown_sugar": {
"id": "brown_sugar",
"name": "Dark brown sugar",
"unit": "kg",
"price": 1.9,
"cat": "Dry",
"src": "Estimate"
},
"dark_choc": {
"id": "dark_choc",
"name": "Dark chocolate 70%",
"unit": "kg",
"price": 12.5,
"cat": "Dry",
"src": "Estimate"
},
"milk_choc": {
"id": "milk_choc",
"name": "Milk chocolate",
"unit": "kg",
"price": 10.5,
"cat": "Dry",
"src": "Estimate"
},
"white_choc": {
"id": "white_choc",
"name": "White chocolate",
"unit": "kg",
"price": 12.0,
"cat": "Dry",
"src": "Estimate"
},
"cocoa": {
"id": "cocoa",
"name": "Cocoa powder",
"unit": "kg",
"price": 9.0,
"cat": "Dry",
"src": "Estimate"
},
"almonds": {
"id": "almonds",
"name": "Flaked almonds",
"unit": "kg",
"price": 12.0,
"cat": "Dry",
"src": "Estimate"
},
"walnuts": {
"id": "walnuts",
"name": "Walnuts",
"unit": "kg",
"price": 13.0,
"cat": "Dry",
"src": "Estimate"
},
"chickpeas": {
"id": "chickpeas",
"name": "Chickpeas (tinned, drained)",
"unit": "kg",
"price": 1.9,
"cat": "Dry",
"src": "Estimate"
},
"beans_mixed": {
"id": "beans_mixed",
"name": "Mixed beans (tinned)",
"unit": "kg",
"price": 1.5,
"cat": "Dry",
"src": "Estimate"
},
"baked_beans": {
"id": "baked_beans",
"name": "Baked beans",
"unit": "kg",
"price": 1.1,
"cat": "Dry",
"src": "Estimate"
},
"penne": {
"id": "penne",
"name": "Penne pasta (dry)",
"unit": "kg",
"price": 1.5,
"cat": "Dry",
"src": "Estimate"
},
"passata": {
"id": "passata",
"name": "Passata",
"unit": "kg",
"price": 1.2,
"cat": "Dry",
"src": "Estimate"
},
"tahini": {
"id": "tahini",
"name": "Tahini",
"unit": "kg",
"price": 8.0,
"cat": "Dry",
"src": "Estimate"
},
"hummus": {
"id": "hummus",
"name": "Hummus",
"unit": "kg",
"price": 4.5,
"cat": "Dry",
"src": "Estimate"
},
"dijon": {
"id": "dijon",
"name": "Dijon mustard",
"unit": "kg",
"price": 5.0,
"cat": "Dry",
"src": "Estimate"
},
"mayo": {
"id": "mayo",
"name": "Mayonnaise",
"unit": "kg",
"price": 3.2,
"cat": "Dry",
"src": "Estimate"
},
"capers": {
"id": "capers",
"name": "Capers / gherkins",
"unit": "kg",
"price": 6.0,
"cat": "Dry",
"src": "Estimate"
},
"curry_sauce": {
"id": "curry_sauce",
"name": "Katsu curry sauce",
"unit": "kg",
"price": 3.5,
"cat": "Dry",
"src": "Estimate"
},
"sesame": {
"id": "sesame",
"name": "Sesame seeds",
"unit": "kg",
"price": 5.5,
"cat": "Dry",
"src": "Estimate"
},
"soy": {
"id": "soy",
"name": "Soy sauce",
"unit": "l",
"price": 3.0,
"cat": "Dry",
"src": "Estimate"
},
"harissa": {
"id": "harissa",
"name": "Harissa paste",
"unit": "kg",
"price": 9.0,
"cat": "Dry",
"src": "Estimate"
},
"olive_tapenade": {
"id": "olive_tapenade",
"name": "Black olive tapenade",
"unit": "kg",
"price": 12.0,
"cat": "Dry",
"src": "Estimate"
},
"truffle_oil": {
"id": "truffle_oil",
"name": "Truffle oil",
"unit": "l",
"price": 30.0,
"cat": "Dry",
"src": "Estimate"
},
"chutney": {
"id": "chutney",
"name": "Chutney / relish",
"unit": "kg",
"price": 4.0,
"cat": "Dry",
"src": "Estimate"
},
"jam": {
"id": "jam",
"name": "Strawberry jam",
"unit": "kg",
"price": 3.2,
"cat": "Dry",
"src": "Estimate"
},
"toffee_sauce": {
"id": "toffee_sauce",
"name": "Toffee sauce",
"unit": "kg",
"price": 5.5,
"cat": "Dry",
"src": "Estimate"
},
"choc_sauce": {
"id": "choc_sauce",
"name": "Chocolate sauce",
"unit": "kg",
"price": 5.5,
"cat": "Dry",
"src": "Estimate"
},
"coffee": {
"id": "coffee",
"name": "Espresso / coffee",
"unit": "kg",
"price": 16.0,
"cat": "Dry",
"src": "Estimate"
},
"spices": {
"id": "spices",
"name": "Spices (gingerbread, star anise etc.)",
"unit": "kg",
"price": 15.0,
"cat": "Dry",
"src": "Estimate"
},
"chilli_flakes": {
"id": "chilli_flakes",
"name": "Chilli flakes",
"unit": "kg",
"price": 12.0,
"cat": "Dry",
"src": "Estimate"
},
"salt_pepper": {
"id": "salt_pepper",
"name": "Seasoning (salt, pepper)",
"unit": "kg",
"price": 2.0,
"cat": "Dry",
"src": "Estimate"
},
"veg_oil": {
"id": "veg_oil",
"name": "Rapeseed oil",
"unit": "l",
"price": 2.4,
"cat": "Dry",
"src": "Estimate"
},
"olive_oil": {
"id": "olive_oil",
"name": "Olive oil",
"unit": "l",
"price": 7.5,
"cat": "Dry",
"src": "Estimate"
},
"frying_oil": {
"id": "frying_oil",
"name": "Frying oil (per portion)",
"unit": "each",
"price": 0.12,
"cat": "Dry",
"src": "Estimate"
},
"vinegar": {
"id": "vinegar",
"name": "Vinegar",
"unit": "l",
"price": 1.8,
"cat": "Dry",
"src": "Estimate"
},
"honey": {
"id": "honey",
"name": "Honey",
"unit": "kg",
"price": 6.0,
"cat": "Dry",
"src": "Estimate"
},
"stock": {
"id": "stock",
"name": "Stock / bouillon (made up)",
"unit": "l",
"price": 0.6,
"cat": "Dry",
"src": "Estimate"
},
"gravy": {
"id": "gravy",
"name": "Gravy granules (made up)",
"unit": "l",
"price": 0.7,
"cat": "Dry",
"src": "Estimate"
},
"red_wine": {
"id": "red_wine",
"name": "Red wine (cooking)",
"unit": "l",
"price": 5.5,
"cat": "Dry",
"src": "Estimate"
},
"ale": {
"id": "ale",
"name": "Ale (cooking)",
"unit": "l",
"price": 3.0,
"cat": "Dry",
"src": "Estimate"
},
"brandy": {
"id": "brandy",
"name": "Brandy (cooking)",
"unit": "l",
"price": 14.0,
"cat": "Dry",
"src": "Estimate"
},
"cider": {
"id": "cider",
"name": "Cider (cooking)",
"unit": "l",
"price": 2.5,
"cat": "Dry",
"src": "Estimate"
},
"vanilla": {
"id": "vanilla",
"name": "Vanilla paste",
"unit": "kg",
"price": 60.0,
"cat": "Dry",
"src": "Estimate"
},
"gelatine": {
"id": "gelatine",
"name": "Gelatine / setting",
"unit": "each",
"price": 0.08,
"cat": "Dry",
"src": "Estimate"
},
"caramel": {
"id": "caramel",
"name": "Caramel (condensed / dulce)",
"unit": "kg",
"price": 5.0,
"cat": "Dry",
"src": "Estimate"
},
"agar_vegan_cream": {
"id": "agar_vegan_cream",
"name": "Vegan cream / chantilly",
"unit": "l",
"price": 4.5,
"cat": "Dry",
"src": "Estimate"
},
"yorkshire": {
"id": "yorkshire",
"name": "Yorkshire pudding (frozen)",
"unit": "each",
"price": 0.18,
"cat": "Frozen",
"src": "Estimate"
},
"pithivier_base": {
"id": "pithivier_base",
"name": "Puff pastry & sage (pithivier)",
"unit": "kg",
"price": 4.2,
"cat": "Bakery",
"src": "Estimate"
},
"apricot": {
"id": "apricot",
"name": "Apricots (for chutney)",
"unit": "kg",
"price": 7.0,
"cat": "Veg",
"src": "Estimate"
}
},
"preps": {
"p_soup": {
"id": "p_soup",
"name": "Soup of the day (batch)",
"yield": 20,
"lines": [
{
"t": "c",
"text": "Soup batch (changing recipe)",
"cost": 10.0
}
],
"by": "David, 22 Dec 2026",
"note": "Changing recipe — David costs it at about £10 a batch of 20.",
"checked": true
},
"p_focaccia": {
"id": "p_focaccia",
"name": "Homemade focaccia (batch)",
"yield": 20,
"lines": [
{
"t": "c",
"text": "Flour, yeast, oil, rosemary",
"cost": 4.0
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_garlic_oil": {
"id": "p_garlic_oil",
"name": "Confit garlic oil (batch)",
"yield": 90,
"lines": [
{
"t": "c",
"text": "Oil",
"cost": 3.2
},
{
"t": "c",
"text": "Garlic",
"cost": 1.3
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_terrine": {
"id": "p_terrine",
"name": "Chicken & ham hock terrine (batch)",
"yield": 40,
"lines": [
{
"t": "c",
"text": "Chicken",
"cost": 10.2
},
{
"t": "c",
"text": "Ham hocks",
"cost": 12.0
},
{
"t": "c",
"text": "Parsley",
"cost": 1.0
},
{
"t": "c",
"text": "Dijon",
"cost": 0.9
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_apricot": {
"id": "p_apricot",
"name": "Apricot chutney (batch)",
"yield": 31,
"lines": [
{
"t": "c",
"text": "Apricots",
"cost": 25.9
},
{
"t": "c",
"text": "Sugar",
"cost": 1.3
},
{
"t": "c",
"text": "Vinegar",
"cost": 0.24
},
{
"t": "c",
"text": "Spices / extras",
"cost": 0.5
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_brioche": {
"id": "p_brioche",
"name": "Toasted brioche (batch)",
"yield": 60,
"lines": [
{
"t": "c",
"text": "Brioche",
"cost": 27.69
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_rillettes": {
"id": "p_rillettes",
"name": "Smoked mackerel rillettes (batch)",
"yield": 40,
"lines": [
{
"t": "c",
"text": "Smoked mackerel",
"cost": 29.99
},
{
"t": "c",
"text": "Cream cheese",
"cost": 5.6
},
{
"t": "c",
"text": "Cream",
"cost": 4.5
},
{
"t": "c",
"text": "Lemon",
"cost": 0.4
},
{
"t": "c",
"text": "Herbs",
"cost": 0.5
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_croute": {
"id": "p_croute",
"name": "Sourdough croûtes (batch)",
"yield": 63,
"lines": [
{
"t": "c",
"text": "Sourdough, oil",
"cost": 26.55
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_pickle": {
"id": "p_pickle",
"name": "Pickled cucumber & fennel salad (batch)",
"yield": 21,
"lines": [
{
"t": "c",
"text": "Cucumber",
"cost": 2.0
},
{
"t": "c",
"text": "Fennel",
"cost": 1.89
},
{
"t": "c",
"text": "Vinegar",
"cost": 1.6
},
{
"t": "c",
"text": "Sugar, salt",
"cost": 0.5
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_batter": {
"id": "p_batter",
"name": "Beer batter (batch)",
"yield": 15,
"lines": [
{
"t": "c",
"text": "Flour, beer, raising agent",
"cost": 9.08
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_crushed_peas": {
"id": "p_crushed_peas",
"name": "Minted crushed peas (batch)",
"yield": 10,
"lines": [
{
"t": "c",
"text": "Peas, mint, butter",
"cost": 2.59
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_tc_chips": {
"id": "p_tc_chips",
"name": "Triple-cooked chips (batch)",
"yield": 40,
"lines": [
{
"t": "c",
"text": "Potatoes, oil",
"cost": 19.8
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_tartare": {
"id": "p_tartare",
"name": "Homemade tartare sauce (batch)",
"yield": 67,
"lines": [
{
"t": "c",
"text": "Mayonnaise, capers, gherkins, herbs",
"cost": 18.7
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_pie": {
"id": "p_pie",
"name": "Chef's steak & ale pie (30 portions)",
"yield": 30,
"lines": [
{
"t": "c",
"text": "Steak",
"cost": 72.9
},
{
"t": "c",
"text": "Wine",
"cost": 1.6
},
{
"t": "c",
"text": "Veg",
"cost": 12.0
},
{
"t": "c",
"text": "Herbs",
"cost": 1.0
},
{
"t": "c",
"text": "Gravy",
"cost": 7.0
},
{
"t": "c",
"text": "Jus",
"cost": 2.47
},
{
"t": "c",
"text": "Pastry (balance to £123.37)",
"cost": 26.4
}
],
"by": "David, 22 Dec 2026",
"note": "Pastry figure is the balance to David's batch total of £123.37 — please check.",
"checked": true
},
"p_mash": {
"id": "p_mash",
"name": "Buttered mash (30 portions)",
"yield": 30,
"lines": [
{
"t": "c",
"text": "Potatoes, butter, cream",
"cost": 8.6
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_greens": {
"id": "p_greens",
"name": "Seasonal greens (30 portions)",
"yield": 30,
"lines": [
{
"t": "c",
"text": "Greens",
"cost": 10.7
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_jus": {
"id": "p_jus",
"name": "Red wine jus (batch)",
"yield": 30,
"lines": [
{
"t": "c",
"text": "Red wine, stock, bones, veg",
"cost": 31.6
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_vegan_burger": {
"id": "p_vegan_burger",
"name": "Sweet potato & five bean burger mix (batch)",
"yield": 40,
"lines": [
{
"t": "c",
"text": "Sweet potato",
"cost": 10.0
},
{
"t": "c",
"text": "5 beans",
"cost": 5.22
},
{
"t": "c",
"text": "Spring onions",
"cost": 1.1
},
{
"t": "c",
"text": "Herbs",
"cost": 0.5
},
{
"t": "c",
"text": "Spices",
"cost": 0.5
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_chilli_jam": {
"id": "p_chilli_jam",
"name": "Chef's tomato & chilli jam (batch)",
"yield": 42,
"lines": [
{
"t": "c",
"text": "Tomatoes",
"cost": 5.7
},
{
"t": "c",
"text": "Ginger",
"cost": 0.5
},
{
"t": "c",
"text": "Chillies",
"cost": 1.0
},
{
"t": "c",
"text": "Garlic",
"cost": 1.0
},
{
"t": "c",
"text": "Vinegar",
"cost": 0.24
},
{
"t": "c",
"text": "Sugar",
"cost": 0.7
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"p_peppercorn": {
"id": "p_peppercorn",
"name": "Peppercorn sauce (batch)",
"yield": 20,
"lines": [
{
"t": "i",
"id": "double_cream",
"q": 1.0,
"u": "l"
},
{
"t": "i",
"id": "brandy",
"q": 0.1,
"u": "l"
},
{
"t": "i",
"id": "stock",
"q": 0.5,
"u": "l"
},
{
"t": "i",
"id": "spices",
"q": 0.03,
"u": "kg"
},
{
"t": "i",
"id": "shallot",
"q": 0.2,
"u": "kg"
},
{
"t": "i",
"id": "butter",
"q": 0.1,
"u": "kg"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"p_garlic_butter": {
"id": "p_garlic_butter",
"name": "Garlic butter (batch)",
"yield": 25,
"lines": [
{
"t": "i",
"id": "butter",
"q": 0.5,
"u": "kg"
},
{
"t": "i",
"id": "garlic",
"q": 0.05,
"u": "kg"
},
{
"t": "i",
"id": "herbs",
"q": 0.03,
"u": "kg"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"p_tc_onion": {
"id": "p_tc_onion",
"name": "Onion ring (portion)",
"yield": 1,
"lines": [
{
"t": "i",
"id": "onion_ring",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "frying_oil",
"q": 0.5,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"p_house_salad": {
"id": "p_house_salad",
"name": "House salad (portion)",
"yield": 1,
"lines": [
{
"t": "i",
"id": "mixed_leaf",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "cherry_tomato",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "cucumber",
"q": 0.1,
"u": "each"
},
{
"t": "i",
"id": "olive_oil",
"q": 10,
"u": "ml"
},
{
"t": "i",
"id": "vinegar",
"q": 5,
"u": "ml"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"p_red_cabbage": {
"id": "p_red_cabbage",
"name": "Braised red cabbage (batch)",
"yield": 20,
"lines": [
{
"t": "i",
"id": "red_cabbage",
"q": 2.0,
"u": "kg"
},
{
"t": "i",
"id": "brown_sugar",
"q": 0.15,
"u": "kg"
},
{
"t": "i",
"id": "vinegar",
"q": 0.2,
"u": "l"
},
{
"t": "i",
"id": "spices",
"q": 0.01,
"u": "kg"
},
{
"t": "i",
"id": "butter",
"q": 0.1,
"u": "kg"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"p_roast_pot": {
"id": "p_roast_pot",
"name": "Roast potatoes (portion)",
"yield": 1,
"lines": [
{
"t": "i",
"id": "potato",
"q": 200,
"u": "g"
},
{
"t": "i",
"id": "veg_oil",
"q": 15,
"u": "ml"
},
{
"t": "i",
"id": "herbs",
"q": 2,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"p_cauli_cheese": {
"id": "p_cauli_cheese",
"name": "Cauliflower cheese (portion)",
"yield": 1,
"lines": [
{
"t": "i",
"id": "cauliflower",
"q": 150,
"u": "g"
},
{
"t": "i",
"id": "cheddar",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "milk",
"q": 80,
"u": "ml"
},
{
"t": "i",
"id": "butter",
"q": 8,
"u": "g"
},
{
"t": "i",
"id": "flour",
"q": 8,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"p_toffee": {
"id": "p_toffee",
"name": "Toffee sauce (batch)",
"yield": 25,
"lines": [
{
"t": "i",
"id": "brown_sugar",
"q": 0.4,
"u": "kg"
},
{
"t": "i",
"id": "butter",
"q": 0.2,
"u": "kg"
},
{
"t": "i",
"id": "double_cream",
"q": 0.4,
"u": "l"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
}
},
"dishes": {
"d-cauliflower-almond-soup": {
"id": "d-cauliflower-almond-soup",
"name": "Cauliflower & Almond Soup",
"section": "Starters",
"desc": "Garlic crouton, toasted almonds",
"allergens": "Ce · Mi · G · TN · GFA",
"lines": [
{
"t": "i",
"id": "cauliflower",
"q": 150,
"u": "g"
},
{
"t": "i",
"id": "onion",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "stock",
"q": 200,
"u": "ml"
},
{
"t": "i",
"id": "double_cream",
"q": 30,
"u": "ml"
},
{
"t": "i",
"id": "almonds",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "sourdough",
"q": 25,
"u": "g"
},
{
"t": "i",
"id": "butter",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "garlic",
"q": 3,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-salt-crusted-pork-belly": {
"id": "d-salt-crusted-pork-belly",
"name": "Salt-Crusted Pork Belly",
"section": "Starters",
"desc": "Black pudding bonbon, cider apple compote, crackling",
"allergens": "G · E · Su",
"lines": [
{
"t": "i",
"id": "pork_belly",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "black_pudding",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "panko",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "eggs",
"q": 0.2,
"u": "each"
},
{
"t": "i",
"id": "apple",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "cider",
"q": 30,
"u": "ml"
},
{
"t": "i",
"id": "sugar",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "salt_pepper",
"q": 10,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-panko-cod-bites": {
"id": "d-panko-cod-bites",
"name": "Panko Cod Bites",
"section": "Starters",
"desc": "Katsu curry, fried ginger & garlic, spring onion, sesame, micro coriander",
"allergens": "Ce · F · So · G · E · Se",
"lines": [
{
"t": "i",
"id": "cod_fillet",
"q": 90,
"u": "g"
},
{
"t": "i",
"id": "panko",
"q": 25,
"u": "g"
},
{
"t": "i",
"id": "flour",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "eggs",
"q": 0.3,
"u": "each"
},
{
"t": "i",
"id": "curry_sauce",
"q": 50,
"u": "g"
},
{
"t": "i",
"id": "ginger",
"q": 5,
"u": "g"
},
{
"t": "i",
"id": "garlic",
"q": 3,
"u": "g"
},
{
"t": "i",
"id": "spring_onion",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "sesame",
"q": 2,
"u": "g"
},
{
"t": "i",
"id": "micro_herb",
"q": 2,
"u": "g"
},
{
"t": "i",
"id": "frying_oil",
"q": 1,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-creamy-dijon-leeks-in-a-filo-basket": {
"id": "d-creamy-dijon-leeks-in-a-filo-basket",
"name": "Creamy Dijon Leeks in a Filo Basket",
"section": "Starters",
"desc": "Goat’s cheese, caramelised shallot purée, leek straw",
"allergens": "Mi · Mu · G · Su",
"lines": [
{
"t": "i",
"id": "leek",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "filo",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "double_cream",
"q": 40,
"u": "ml"
},
{
"t": "i",
"id": "dijon",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "goats_cheese",
"q": 25,
"u": "g"
},
{
"t": "i",
"id": "shallot",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "butter",
"q": 10,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-braised-brisket-of-beef": {
"id": "d-braised-brisket-of-beef",
"name": "Braised Brisket of Beef",
"section": "Mains",
"desc": "Buttered chive mash, carrot & star anise purée, braised red cabbage, redcurrant jus",
"allergens": "Ce · Mi · Su",
"lines": [
{
"t": "i",
"id": "beef_brisket",
"q": 200,
"u": "g"
},
{
"t": "i",
"id": "red_wine",
"q": 50,
"u": "ml"
},
{
"t": "i",
"id": "stock",
"q": 150,
"u": "ml"
},
{
"t": "p",
"id": "p_mash",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "carrot",
"q": 80,
"u": "g"
},
{
"t": "i",
"id": "spices",
"q": 1,
"u": "g"
},
{
"t": "i",
"id": "jam",
"q": 15,
"u": "g"
},
{
"t": "p",
"id": "p_red_cabbage",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "herbs",
"q": 2,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-garlic-thyme-brined-chicken": {
"id": "d-garlic-thyme-brined-chicken",
"name": "Garlic & Thyme Brined Chicken",
"section": "Mains",
"desc": "Sweet potato fondant, honey-roast shallot, celeriac & Parmesan purée, cavolo nero, truffle cream",
"allergens": "Ce · Mi",
"lines": [
{
"t": "i",
"id": "chicken_supreme",
"q": 200,
"u": "g"
},
{
"t": "i",
"id": "sweet_potato",
"q": 150,
"u": "g"
},
{
"t": "i",
"id": "shallot",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "honey",
"q": 8,
"u": "g"
},
{
"t": "i",
"id": "celeriac",
"q": 80,
"u": "g"
},
{
"t": "i",
"id": "parmesan",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "cavolo_nero",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "double_cream",
"q": 40,
"u": "ml"
},
{
"t": "i",
"id": "truffle_oil",
"q": 3,
"u": "ml"
},
{
"t": "i",
"id": "butter",
"q": 15,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-black-olive-tapenade-crusted-salmon": {
"id": "d-black-olive-tapenade-crusted-salmon",
"name": "Black Olive Tapenade-Crusted Salmon",
"section": "Mains",
"desc": "Crushed lemon & dill potato cake, grilled Tenderstem, harissa cream",
"allergens": "F · Mi · G · E",
"lines": [
{
"t": "i",
"id": "salmon_fillet",
"q": 160,
"u": "g"
},
{
"t": "i",
"id": "olive_tapenade",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "panko",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "potato",
"q": 150,
"u": "g"
},
{
"t": "i",
"id": "lemon",
"q": 0.25,
"u": "each"
},
{
"t": "i",
"id": "herbs",
"q": 3,
"u": "g"
},
{
"t": "i",
"id": "tenderstem",
"q": 70,
"u": "g"
},
{
"t": "i",
"id": "harissa",
"q": 8,
"u": "g"
},
{
"t": "i",
"id": "double_cream",
"q": 30,
"u": "ml"
},
{
"t": "i",
"id": "butter",
"q": 10,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-hearty-autumn-vegetable-bowl": {
"id": "d-hearty-autumn-vegetable-bowl",
"name": "Hearty Autumn Vegetable Bowl",
"section": "Mains",
"desc": "Caramelised shallot hummus, crispy chickpeas, tahini dressing",
"allergens": "VE · Se",
"lines": [
{
"t": "i",
"id": "butternut",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "sweet_potato",
"q": 80,
"u": "g"
},
{
"t": "i",
"id": "cavolo_nero",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "shallot",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "hummus",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "chickpeas",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "tahini",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "lemon",
"q": 0.25,
"u": "each"
},
{
"t": "i",
"id": "olive_oil",
"q": 15,
"u": "ml"
},
{
"t": "i",
"id": "sesame",
"q": 3,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-10oz-ribeye-steak": {
"id": "d-10oz-ribeye-steak",
"name": "10oz Ribeye Steak",
"section": "Mains",
"desc": "Roast tomato, triple-cooked chips, onion ring, rocket & watercress salad, choice of sauce. Supplement: ribeye £8, rump £5",
"allergens": "Mu · G · Su · GFA",
"lines": [
{
"t": "i",
"id": "beef_ribeye",
"q": 290,
"u": "g"
},
{
"t": "i",
"id": "tomato",
"q": 80,
"u": "g"
},
{
"t": "p",
"id": "p_tc_chips",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_tc_onion",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "rocket",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "watercress",
"q": 10,
"u": "g"
},
{
"t": "p",
"id": "p_peppercorn",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "garlic",
"q": 2,
"u": "g"
},
{
"t": "i",
"id": "herbs",
"q": 1,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-8oz-rump-steak": {
"id": "d-8oz-rump-steak",
"name": "8oz Rump Steak",
"section": "Mains",
"desc": "Roast tomato, triple-cooked chips, onion ring, rocket & watercress salad, choice of sauce. Supplement: ribeye £8, rump £5",
"allergens": "Mu · G · Su · GFA",
"lines": [
{
"t": "i",
"id": "beef_rump",
"q": 230,
"u": "g"
},
{
"t": "i",
"id": "tomato",
"q": 80,
"u": "g"
},
{
"t": "p",
"id": "p_tc_chips",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_tc_onion",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "rocket",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "watercress",
"q": 10,
"u": "g"
},
{
"t": "p",
"id": "p_peppercorn",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "garlic",
"q": 2,
"u": "g"
},
{
"t": "i",
"id": "herbs",
"q": 1,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-dark-chocolate-tart": {
"id": "d-dark-chocolate-tart",
"name": "Dark Chocolate Tart",
"section": "Desserts",
"desc": "Blackcurrant sorbet, winter berry compote, white chocolate crystals",
"allergens": "Mi · So · G · E",
"lines": [
{
"t": "i",
"id": "tart_case",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "dark_choc",
"q": 45,
"u": "g"
},
{
"t": "i",
"id": "double_cream",
"q": 40,
"u": "ml"
},
{
"t": "i",
"id": "eggs",
"q": 0.3,
"u": "each"
},
{
"t": "i",
"id": "sorbet",
"q": 50,
"u": "ml"
},
{
"t": "i",
"id": "berries",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "white_choc",
"q": 5,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-sticky-toffee-gingerbread-sponge": {
"id": "d-sticky-toffee-gingerbread-sponge",
"name": "Sticky Toffee Gingerbread Sponge",
"section": "Desserts",
"desc": "Espresso cream, toffee sauce, vanilla-poached cherries",
"allergens": "Mi · G · E",
"lines": [
{
"t": "i",
"id": "sr_flour",
"q": 35,
"u": "g"
},
{
"t": "i",
"id": "brown_sugar",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "butter",
"q": 25,
"u": "g"
},
{
"t": "i",
"id": "eggs",
"q": 0.5,
"u": "each"
},
{
"t": "i",
"id": "spices",
"q": 2,
"u": "g"
},
{
"t": "p",
"id": "p_toffee",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "double_cream",
"q": 30,
"u": "ml"
},
{
"t": "i",
"id": "coffee",
"q": 2,
"u": "g"
},
{
"t": "i",
"id": "cherries",
"q": 30,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-caramel-mousse": {
"id": "d-caramel-mousse",
"name": "Caramel Mousse",
"section": "Desserts",
"desc": "Chocolate & walnut cookie, brandy snap tuile",
"allergens": "Mi · So · G · E · TN",
"lines": [
{
"t": "i",
"id": "caramel",
"q": 50,
"u": "g"
},
{
"t": "i",
"id": "double_cream",
"q": 60,
"u": "ml"
},
{
"t": "i",
"id": "gelatine",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "cookie",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "brandy_snap",
"q": 1,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-vegan-chocolate-orange-mousse": {
"id": "d-vegan-chocolate-orange-mousse",
"name": "Vegan Chocolate & Orange Mousse",
"section": "Desserts",
"desc": "Whipped dark chocolate mousse, topped with a vegan vanilla chantilly cream",
"allergens": "VE",
"lines": [
{
"t": "i",
"id": "dark_choc",
"q": 45,
"u": "g"
},
{
"t": "i",
"id": "agar_vegan_cream",
"q": 60,
"u": "ml"
},
{
"t": "i",
"id": "orange",
"q": 0.3,
"u": "each"
},
{
"t": "i",
"id": "sugar",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "vanilla",
"q": 1,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-selection-of-cheeses": {
"id": "d-selection-of-cheeses",
"name": "Selection of Cheeses",
"section": "Desserts",
"desc": "Grapes, celery, crackers, chutney",
"allergens": "Ce · Mi · G · Su · GFA",
"lines": [
{
"t": "i",
"id": "cheese_board",
"q": 90,
"u": "g"
},
{
"t": "i",
"id": "grapes",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "celery",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "crackers",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "chutney",
"q": 25,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-soup-of-the-day": {
"id": "d-soup-of-the-day",
"name": "Soup of the Day",
"section": "Starters",
"desc": "Homemade focaccia. Please ask your server for today’s allergens",
"allergens": "G · GFA",
"lines": [
{
"t": "p",
"id": "p_soup",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_focaccia",
"q": 1,
"u": "portion"
}
],
"by": "David, 22 Dec 2026",
"note": "David: soup £0.50 and focaccia £0.20 a portion.",
"checked": true
},
"d-padr-n-peppers": {
"id": "d-padr-n-peppers",
"name": "Padrón Peppers",
"section": "Starters",
"desc": "Chilli flakes, confit garlic oil",
"allergens": "VE",
"lines": [
{
"t": "i",
"id": "padron",
"q": 100,
"u": "g"
},
{
"t": "i",
"id": "chilli_flakes",
"q": 1,
"u": "g"
},
{
"t": "p",
"id": "p_garlic_oil",
"q": 1,
"u": "portion"
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"d-chicken-ham-hock-terrine": {
"id": "d-chicken-ham-hock-terrine",
"name": "Chicken & Ham Hock Terrine",
"section": "Starters",
"desc": "Apricot chutney, toasted brioche",
"allergens": "Mi · Mu · G · E · Su · GFA",
"lines": [
{
"t": "p",
"id": "p_terrine",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_apricot",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_brioche",
"q": 1,
"u": "portion"
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"d-smoked-mackerel-rillettes": {
"id": "d-smoked-mackerel-rillettes",
"name": "Smoked Mackerel Rillettes",
"section": "Starters",
"desc": "Pickled cucumber & fennel salad, sourdough croûtes",
"allergens": "F · Mi · G · Su · GFA",
"lines": [
{
"t": "p",
"id": "p_rillettes",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_croute",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_pickle",
"q": 1,
"u": "portion"
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"d-beer-battered-fish": {
"id": "d-beer-battered-fish",
"name": "Beer-Battered Fish",
"section": "Mains",
"desc": "Triple-cooked chips, minted crushed peas, homemade tartare sauce",
"allergens": "F · Mi · Mu · G · E · Su",
"lines": [
{
"t": "i",
"id": "haddock_fillet",
"q": 180,
"u": "g"
},
{
"t": "p",
"id": "p_batter",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_crushed_peas",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_tc_chips",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_tartare",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "micro_herb",
"q": 1.25,
"u": "g"
}
],
"by": "David, 22 Dec 2026",
"note": "David uses haddock at about £3 a portion.",
"checked": true
},
"d-chefs-steak-ale-pie": {
"id": "d-chefs-steak-ale-pie",
"name": "Chef’s Steak & Ale Pie",
"section": "Mains",
"desc": "Buttered mash, seasonal greens, red wine jus",
"allergens": "Ce · Mi · G · E · Su",
"lines": [
{
"t": "p",
"id": "p_pie",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_mash",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_greens",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_jus",
"q": 1,
"u": "portion"
}
],
"by": "David, 22 Dec 2026",
"note": "David costs the pie at £4.11 a portion (batch of 30).",
"checked": true
},
"d-sweet-potato-five-bean-vegan-burger": {
"id": "d-sweet-potato-five-bean-vegan-burger",
"name": "Sweet Potato & Five Bean Vegan Burger",
"section": "Mains",
"desc": "Brioche bun, chef’s tomato & chilli jam, baby gem, tomato",
"allergens": "VE · So · G",
"lines": [
{
"t": "p",
"id": "p_vegan_burger",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_chilli_jam",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "vegan_bun",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "baby_gem",
"q": 0.25,
"u": "each"
},
{
"t": "i",
"id": "tomato",
"q": 30,
"u": "g"
},
{
"t": "p",
"id": "p_tc_chips",
"q": 1,
"u": "portion"
}
],
"by": "David, 22 Dec 2026",
"note": "",
"checked": true
},
"d-classic-caesar-salad": {
"id": "d-classic-caesar-salad",
"name": "Classic Caesar Salad",
"section": "Mains",
"desc": "Torn sourdough croûtes, anchovy, shaved Parmesan. Add chicken £6.00 · add salmon £6.00 (F)",
"allergens": "F · Mi · Mu · G · E · GFA",
"lines": [
{
"t": "i",
"id": "baby_gem",
"q": 1.5,
"u": "each"
},
{
"t": "i",
"id": "sourdough",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "anchovy",
"q": 8,
"u": "g"
},
{
"t": "i",
"id": "parmesan",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "mayo",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "garlic",
"q": 2,
"u": "g"
},
{
"t": "i",
"id": "lemon",
"q": 0.15,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-premium-steak-burger": {
"id": "d-premium-steak-burger",
"name": "Premium Steak Burger",
"section": "From the grill",
"desc": "Two 4oz patties, streaky bacon, caramelised onions, smoked applewood cheese, relish, brioche bun, baby gem, tomato, skin-on fries",
"allergens": "Mi · Mu · G · E · Su · GFA",
"lines": [
{
"t": "i",
"id": "burger_patty",
"q": 2,
"u": "each"
},
{
"t": "i",
"id": "bacon_streaky",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "onion",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "applewood",
"q": 25,
"u": "g"
},
{
"t": "i",
"id": "brioche_bun",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "baby_gem",
"q": 0.25,
"u": "each"
},
{
"t": "i",
"id": "tomato",
"q": 30,
"u": "g"
},
{
"t": "p",
"id": "p_tc_chips",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "mayo",
"q": 15,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-creamy-mash": {
"id": "d-creamy-mash",
"name": "Creamy Mash",
"section": "Sides",
"desc": "",
"allergens": "Mi",
"lines": [
{
"t": "p",
"id": "p_mash",
"q": 1,
"u": "portion"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-skin-on-fries": {
"id": "d-skin-on-fries",
"name": "Skin-On Fries",
"section": "Sides",
"desc": "",
"allergens": "M/C: G",
"lines": [
{
"t": "i",
"id": "fries",
"q": 180,
"u": "g"
},
{
"t": "i",
"id": "frying_oil",
"q": 1,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-triple-cooked-chips": {
"id": "d-triple-cooked-chips",
"name": "Triple-Cooked Chips",
"section": "Sides",
"desc": "",
"allergens": "M/C: G",
"lines": [
{
"t": "p",
"id": "p_tc_chips",
"q": 1,
"u": "portion"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-onion-ring": {
"id": "d-onion-ring",
"name": "Onion Ring",
"section": "Sides",
"desc": "",
"allergens": "G · Su",
"lines": [
{
"t": "i",
"id": "onion_ring",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "frying_oil",
"q": 1,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-house-salad": {
"id": "d-house-salad",
"name": "House Salad",
"section": "Sides",
"desc": "",
"allergens": "Mu · Su",
"lines": [
{
"t": "p",
"id": "p_house_salad",
"q": 1,
"u": "portion"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-grilled-tenderstem": {
"id": "d-grilled-tenderstem",
"name": "Grilled Tenderstem",
"section": "Sides",
"desc": "",
"allergens": "Mi",
"lines": [
{
"t": "i",
"id": "tenderstem",
"q": 100,
"u": "g"
},
{
"t": "i",
"id": "butter",
"q": 8,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-seasonal-greens": {
"id": "d-seasonal-greens",
"name": "Seasonal Greens",
"section": "Sides",
"desc": "",
"allergens": "Mi",
"lines": [
{
"t": "p",
"id": "p_greens",
"q": 1,
"u": "portion"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-braised-red-cabbage": {
"id": "d-braised-red-cabbage",
"name": "Braised Red Cabbage",
"section": "Sides",
"desc": "",
"allergens": "Su",
"lines": [
{
"t": "p",
"id": "p_red_cabbage",
"q": 1,
"u": "portion"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-roast-striploin-of-beef": {
"id": "d-roast-striploin-of-beef",
"name": "Roast Striploin of Beef",
"section": "The Sunday roast",
"desc": "Yorkshire pudding",
"allergens": "Ce · Mi · G · E · Su",
"lines": [
{
"t": "i",
"id": "beef_striploin",
"q": 180,
"u": "g"
},
{
"t": "i",
"id": "yorkshire",
"q": 1,
"u": "each"
},
{
"t": "p",
"id": "p_roast_pot",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_greens",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "carrot",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "gravy",
"q": 120,
"u": "ml"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-roast-garlic-thyme-breast-of-chicken": {
"id": "d-roast-garlic-thyme-breast-of-chicken",
"name": "Roast Garlic & Thyme Breast of Chicken",
"section": "The Sunday roast",
"desc": "Sage & apricot stuffing",
"allergens": "Ce · Mi · G · E · Su",
"lines": [
{
"t": "i",
"id": "chicken_breast",
"q": 200,
"u": "g"
},
{
"t": "i",
"id": "sausage",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "apricot_dried",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "herbs",
"q": 2,
"u": "g"
},
{
"t": "p",
"id": "p_roast_pot",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_greens",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "carrot",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "gravy",
"q": 120,
"u": "ml"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-slow-roast-shoulder-of-pork": {
"id": "d-slow-roast-shoulder-of-pork",
"name": "Slow-Roast Shoulder of Pork",
"section": "The Sunday roast",
"desc": "Cider apple sauce",
"allergens": "Ce · Mi · G · Su",
"lines": [
{
"t": "i",
"id": "pork_shoulder",
"q": 200,
"u": "g"
},
{
"t": "i",
"id": "apple",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "sugar",
"q": 8,
"u": "g"
},
{
"t": "p",
"id": "p_roast_pot",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_greens",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "carrot",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "gravy",
"q": 120,
"u": "ml"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-butternut-squash-chestnut-sage-pithivier": {
"id": "d-butternut-squash-chestnut-sage-pithivier",
"name": "Butternut Squash, Chestnut & Sage Pithivier",
"section": "The Sunday roast",
"desc": "Served with a vegetarian gravy",
"allergens": "V · Ce · G · Su",
"lines": [
{
"t": "i",
"id": "puff_pastry",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "butternut",
"q": 150,
"u": "g"
},
{
"t": "i",
"id": "chestnut",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "herbs",
"q": 3,
"u": "g"
},
{
"t": "i",
"id": "eggs",
"q": 0.2,
"u": "each"
},
{
"t": "p",
"id": "p_roast_pot",
"q": 1,
"u": "portion"
},
{
"t": "p",
"id": "p_greens",
"q": 1,
"u": "portion"
},
{
"t": "i",
"id": "stock",
"q": 120,
"u": "ml"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-roast-potatoes": {
"id": "d-roast-potatoes",
"name": "Roast Potatoes",
"section": "Sides",
"desc": "",
"allergens": "Mi",
"lines": [
{
"t": "p",
"id": "p_roast_pot",
"q": 1,
"u": "portion"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-yorkshire-pudding": {
"id": "d-yorkshire-pudding",
"name": "Yorkshire Pudding",
"section": "Sides",
"desc": "",
"allergens": "Mi · G · E",
"lines": [
{
"t": "i",
"id": "yorkshire",
"q": 2,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-cauliflower-cheese": {
"id": "d-cauliflower-cheese",
"name": "Cauliflower Cheese",
"section": "Sides",
"desc": "",
"allergens": "Mi · G",
"lines": [
{
"t": "p",
"id": "p_cauli_cheese",
"q": 1,
"u": "portion"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-4oz-kids-burger": {
"id": "d-4oz-kids-burger",
"name": "4oz Kids Burger",
"section": "Mains",
"desc": "Tomato, lettuce, fries",
"allergens": "G",
"lines": [
{
"t": "i",
"id": "burger_patty",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "brioche_bun",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "tomato",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "baby_gem",
"q": 0.15,
"u": "each"
},
{
"t": "i",
"id": "fries",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "frying_oil",
"q": 0.5,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-sausage-mash": {
"id": "d-sausage-mash",
"name": "Sausage & Mash",
"section": "Mains",
"desc": "Gravy, with peas or beans",
"allergens": "Mi · Su",
"lines": [
{
"t": "i",
"id": "sausage",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "potato",
"q": 150,
"u": "g"
},
{
"t": "i",
"id": "butter",
"q": 10,
"u": "g"
},
{
"t": "i",
"id": "gravy",
"q": 80,
"u": "ml"
},
{
"t": "i",
"id": "peas",
"q": 60,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-fish-chips": {
"id": "d-fish-chips",
"name": "Fish & Chips",
"section": "Mains",
"desc": "With peas or beans",
"allergens": "F · G",
"lines": [
{
"t": "i",
"id": "fish_goujon",
"q": 100,
"u": "g"
},
{
"t": "i",
"id": "fries",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "peas",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "frying_oil",
"q": 0.5,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-chicken-nuggets": {
"id": "d-chicken-nuggets",
"name": "Chicken Nuggets",
"section": "Mains",
"desc": "With peas or beans",
"allergens": "G",
"lines": [
{
"t": "i",
"id": "nuggets",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "fries",
"q": 120,
"u": "g"
},
{
"t": "i",
"id": "peas",
"q": 60,
"u": "g"
},
{
"t": "i",
"id": "frying_oil",
"q": 0.5,
"u": "each"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-penne-pasta": {
"id": "d-penne-pasta",
"name": "Penne Pasta",
"section": "Mains",
"desc": "Tomato sauce, garlic bread",
"allergens": "V · G",
"lines": [
{
"t": "i",
"id": "penne",
"q": 80,
"u": "g"
},
{
"t": "i",
"id": "passata",
"q": 100,
"u": "g"
},
{
"t": "i",
"id": "onion",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "garlic_bread",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "cheddar",
"q": 10,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-childrens-half-roast": {
"id": "d-childrens-half-roast",
"name": "Children’s Half Roast",
"section": "Sundays only",
"desc": "Choice of beef, chicken, pork or butternut squash pithivier, with roast potatoes, root vegetables, seasonal greens & gravy",
"allergens": "Ce · Mi · G · E · Su",
"lines": [
{
"t": "i",
"id": "beef_striploin",
"q": 90,
"u": "g"
},
{
"t": "i",
"id": "yorkshire",
"q": 1,
"u": "each"
},
{
"t": "i",
"id": "potato",
"q": 120,
"u": "g"
},
{
"t": "p",
"id": "p_greens",
"q": 0.5,
"u": "portion"
},
{
"t": "i",
"id": "gravy",
"q": 80,
"u": "ml"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-selection-of-ice-creams": {
"id": "d-selection-of-ice-creams",
"name": "Selection of Ice Creams",
"section": "Desserts",
"desc": "",
"allergens": "V · Mi",
"lines": [
{
"t": "i",
"id": "ice_cream",
"q": 100,
"u": "ml"
},
{
"t": "i",
"id": "choc_sauce",
"q": 10,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-chocolate-brownie": {
"id": "d-chocolate-brownie",
"name": "Chocolate Brownie",
"section": "Desserts",
"desc": "Vanilla ice cream, chocolate sauce",
"allergens": "V · Mi · G",
"lines": [
{
"t": "i",
"id": "dark_choc",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "butter",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "sugar",
"q": 25,
"u": "g"
},
{
"t": "i",
"id": "eggs",
"q": 0.5,
"u": "each"
},
{
"t": "i",
"id": "flour",
"q": 12,
"u": "g"
},
{
"t": "i",
"id": "ice_cream",
"q": 60,
"u": "ml"
},
{
"t": "i",
"id": "choc_sauce",
"q": 15,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
},
"d-afternoon-tea-per-person": {
"id": "d-afternoon-tea-per-person",
"name": "Afternoon tea (per person)",
"section": "Afternoon tea",
"desc": "Sandwiches, savouries, sweets and scones",
"allergens": " ",
"lines": [
{
"t": "i",
"id": "smoked_salmon",
"q": 25,
"u": "g"
},
{
"t": "i",
"id": "cream_cheese",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "cucumber",
"q": 0.1,
"u": "each"
},
{
"t": "i",
"id": "sourdough",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "shortcrust",
"q": 35,
"u": "g"
},
{
"t": "i",
"id": "cheddar",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "shallot",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "croissant",
"q": 0.5,
"u": "each"
},
{
"t": "i",
"id": "ham_sliced",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "tomato",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "milk_choc",
"q": 20,
"u": "g"
},
{
"t": "i",
"id": "butter",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "apple",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "flour",
"q": 15,
"u": "g"
},
{
"t": "i",
"id": "double_cream",
"q": 30,
"u": "ml"
},
{
"t": "i",
"id": "dark_choc",
"q": 8,
"u": "g"
},
{
"t": "i",
"id": "scone",
"q": 2,
"u": "each"
},
{
"t": "i",
"id": "clotted_cream",
"q": 40,
"u": "g"
},
{
"t": "i",
"id": "jam",
"q": 30,
"u": "g"
},
{
"t": "i",
"id": "coffee",
"q": 8,
"u": "g"
}
],
"by": "Estimate — HosPRO, 22 Dec 2026",
"note": "",
"checked": false
}
},
"menus": {
"m-alacarte": {
"id": "m-alacarte",
"name": "À la carte (dinner)",
"type": "set",
"setPrices": [
{
"label": "Two courses",
"price": 35
},
{
"label": "Three courses",
"price": 42
}
],
"items": [
{
"dish": "d-cauliflower-almond-soup",
"section": "Starters",
"price": null
},
{
"dish": "d-salt-crusted-pork-belly",
"section": "Starters",
"price": null
},
{
"dish": "d-panko-cod-bites",
"section": "Starters",
"price": null
},
{
"dish": "d-creamy-dijon-leeks-in-a-filo-basket",
"section": "Starters",
"price": null
},
{
"dish": "d-braised-brisket-of-beef",
"section": "Mains",
"price": null
},
{
"dish": "d-garlic-thyme-brined-chicken",
"section": "Mains",
"price": null
},
{
"dish": "d-black-olive-tapenade-crusted-salmon",
"section": "Mains",
"price": null
},
{
"dish": "d-hearty-autumn-vegetable-bowl",
"section": "Mains",
"price": null
},
{
"dish": "d-10oz-ribeye-steak",
"section": "Mains",
"price": null,
"supp": 8
},
{
"dish": "d-8oz-rump-steak",
"section": "Mains",
"price": null,
"supp": 5
},
{
"dish": "d-dark-chocolate-tart",
"section": "Desserts",
"price": null
},
{
"dish": "d-sticky-toffee-gingerbread-sponge",
"section": "Desserts",
"price": null
},
{
"dish": "d-caramel-mousse",
"section": "Desserts",
"price": null
},
{
"dish": "d-vegan-chocolate-orange-mousse",
"section": "Desserts",
"price": null
},
{
"dish": "d-selection-of-cheeses",
"section": "Desserts",
"price": null
}
],
"note": "Ribeye supplement £8, rump £5."
},
"m-bar": {
"id": "m-bar",
"name": "Bar food",
"type": "alacarte",
"items": [
{
"dish": "d-soup-of-the-day",
"section": "Starters",
"price": 7.5
},
{
"dish": "d-padr-n-peppers",
"section": "Starters",
"price": 9.95
},
{
"dish": "d-chicken-ham-hock-terrine",
"section": "Starters",
"price": 12.95
},
{
"dish": "d-smoked-mackerel-rillettes",
"section": "Starters",
"price": 11.95
},
{
"dish": "d-beer-battered-fish",
"section": "Mains",
"price": 21.95
},
{
"dish": "d-chefs-steak-ale-pie",
"section": "Mains",
"price": 22.95
},
{
"dish": "d-sweet-potato-five-bean-vegan-burger",
"section": "Mains",
"price": 18.0
},
{
"dish": "d-classic-caesar-salad",
"section": "Mains",
"price": 16.5
},
{
"dish": "d-premium-steak-burger",
"section": "From the grill",
"price": 20.95
},
{
"dish": "d-10oz-ribeye-steak",
"section": "From the grill",
"price": 29.0
},
{
"dish": "d-8oz-rump-steak",
"section": "From the grill",
"price": 25.0
},
{
"dish": "d-creamy-mash",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-skin-on-fries",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-triple-cooked-chips",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-onion-ring",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-house-salad",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-grilled-tenderstem",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-seasonal-greens",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-braised-red-cabbage",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-dark-chocolate-tart",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-sticky-toffee-gingerbread-sponge",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-caramel-mousse",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-vegan-chocolate-orange-mousse",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-selection-of-cheeses",
"section": "Desserts",
"price": 14.5
}
]
},
"m-sunday": {
"id": "m-sunday",
"name": "Sunday lunch",
"type": "alacarte",
"items": [
{
"dish": "d-soup-of-the-day",
"section": "Starters",
"price": 7.5
},
{
"dish": "d-salt-crusted-pork-belly",
"section": "Starters",
"price": 9.5
},
{
"dish": "d-panko-cod-bites",
"section": "Starters",
"price": 9.5
},
{
"dish": "d-creamy-dijon-leeks-in-a-filo-basket",
"section": "Starters",
"price": 8.95
},
{
"dish": "d-padr-n-peppers",
"section": "Starters",
"price": 9.95
},
{
"dish": "d-chicken-ham-hock-terrine",
"section": "Starters",
"price": 12.95
},
{
"dish": "d-smoked-mackerel-rillettes",
"section": "Starters",
"price": 11.95
},
{
"dish": "d-roast-striploin-of-beef",
"section": "The Sunday roast",
"price": 23.95
},
{
"dish": "d-roast-garlic-thyme-breast-of-chicken",
"section": "The Sunday roast",
"price": 19.95
},
{
"dish": "d-slow-roast-shoulder-of-pork",
"section": "The Sunday roast",
"price": 20.95
},
{
"dish": "d-butternut-squash-chestnut-sage-pithivier",
"section": "The Sunday roast",
"price": 17.95
},
{
"dish": "d-beer-battered-fish",
"section": "Mains",
"price": 21.95
},
{
"dish": "d-black-olive-tapenade-crusted-salmon",
"section": "Mains",
"price": 21.95
},
{
"dish": "d-hearty-autumn-vegetable-bowl",
"section": "Mains",
"price": 16.95
},
{
"dish": "d-premium-steak-burger",
"section": "Mains",
"price": 20.95
},
{
"dish": "d-skin-on-fries",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-house-salad",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-grilled-tenderstem",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-seasonal-greens",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-braised-red-cabbage",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-roast-potatoes",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-yorkshire-pudding",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-cauliflower-cheese",
"section": "Sides",
"price": 4.5
},
{
"dish": "d-dark-chocolate-tart",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-sticky-toffee-gingerbread-sponge",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-caramel-mousse",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-vegan-chocolate-orange-mousse",
"section": "Desserts",
"price": 8.0
},
{
"dish": "d-selection-of-cheeses",
"section": "Desserts",
"price": 14.5
}
]
},
"m-children": {
"id": "m-children",
"name": "Children's menu",
"type": "set",
"setPrices": [
{
"label": "Main",
"price": 7.95
},
{
"label": "Main and dessert",
"price": 10.95
}
],
"items": [
{
"dish": "d-4oz-kids-burger",
"section": "Mains",
"price": null
},
{
"dish": "d-sausage-mash",
"section": "Mains",
"price": null
},
{
"dish": "d-fish-chips",
"section": "Mains",
"price": null
},
{
"dish": "d-chicken-nuggets",
"section": "Mains",
"price": null
},
{
"dish": "d-penne-pasta",
"section": "Mains",
"price": null
},
{
"dish": "d-childrens-half-roast",
"section": "Sundays only",
"price": null
},
{
"dish": "d-selection-of-ice-creams",
"section": "Desserts",
"price": null
},
{
"dish": "d-chocolate-brownie",
"section": "Desserts",
"price": null
}
]
},
"m-tea": {
"id": "m-tea",
"name": "Afternoon tea",
"type": "alacarte",
"items": [
{
"dish": "d-afternoon-tea-per-person",
"section": "Afternoon tea",
"price": 24.95,
"label": "Classic",
"extra": 0
},
{
"dish": "d-afternoon-tea-per-person",
"section": "Afternoon tea",
"price": 29.95,
"label": "Extra special",
"extra": 2.0
},
{
"dish": "d-afternoon-tea-per-person",
"section": "Afternoon tea",
"price": 39.95,
"label": "Champagne",
"extra": 6.5
}
]
}
}
};

/* ── The Clarendon v3 (22 Dec 2026, evening): breakfast. Items marked v3 are added once to a database that was seeded earlier. ── */
(function (S) {
  S.version = "2026-12-22c";
  S.settings.bk = { incl: 8.70, walk: 12.50, incVat: true, dish: "d-bk-cover", src: "prices" };
  const ing = [
    ["bacon_back", "Back bacon", "kg", 10.2, "Meat"], ["mushrooms", "Flat / button mushrooms", "kg", 4.2, "Veg"], ["hash_brown", "Hash browns (frozen)", "each", 0.12, "Frozen"],
    ["bread_white", "Sliced bread (toasting)", "kg", 2.2, "Bakery"], ["butter_portion", "Butter portions", "each", 0.07, "Dairy"], ["marmalade", "Marmalade / preserves", "kg", 3.4, "Dry"],
    ["orange_juice", "Orange juice", "l", 1.8, "Drinks"], ["tea_bag", "Tea bags", "each", 0.03, "Drinks"], ["yoghurt", "Natural / Greek yoghurt", "kg", 3.0, "Dairy"],
    ["granola", "Granola / cereals", "kg", 5.0, "Dry"], ["fruit_salad", "Fresh fruit (prepared)", "kg", 3.2, "Fruit"], ["danish", "Mini Danish pastry", "each", 0.32, "Bakery"],
    ["muffin_eng", "English muffin", "each", 0.25, "Bakery"], ["hollandaise_bk", "Hollandaise (made)", "kg", 6.5, "Sauces"], ["avocado", "Avocado", "each", 0.75, "Veg"]
  ];
  ing.forEach(([id, name, unit, price, cat]) => { if (!S.ingredients[id]) S.ingredients[id] = { id, name, unit, price, cat, src: "Estimate", v3: true }; });
  const d = (id, name, desc, lines, note) => (S.dishes[id] = { id, name, section: "Breakfast", desc, allergens: "", lines, by: "HosPRO estimate, 22 Dec 2026", checked: false, note, v3: true });
  const I = (id, q, u) => ({ t: "i", id, q, u });
  d("d-bk-cover", "Breakfast — average cover (buffet)", "What one guest takes from the buffet, on average",
    [I("bacon_back", 50, "g"), I("sausage", 60, "g"), I("eggs", 1.5, "each"), I("baked_beans", 80, "g"), I("mushrooms", 50, "g"), I("tomato", 60, "g"), I("hash_brown", 1, "each"), I("black_pudding", 25, "g"),
     I("bread_white", 70, "g"), I("butter_portion", 2, "each"), I("marmalade", 20, "g"), I("orange_juice", 200, "ml"), I("coffee", 14, "g"), I("milk", 60, "ml"), I("tea_bag", 0.5, "each"),
     I("yoghurt", 60, "g"), I("granola", 30, "g"), I("fruit_salad", 60, "g"), I("croissant", 0.5, "each"), I("danish", 0.5, "each"), { t: "c", text: "Buffet top-up and wastage allowance", cost: 0.40 }],
    "This is the cost per breakfast cover used in the P&L — inclusive (£8.70) and walk-in (£12.50) breakfasts. David: change quantities to what an average guest really eats, and the wastage allowance.");
  d("d-bk-full-english", "Full English breakfast", "Bacon, sausage, eggs, beans, mushrooms, tomato, hash brown, black pudding, toast",
    [I("bacon_back", 60, "g"), I("sausage", 120, "g"), I("eggs", 2, "each"), I("baked_beans", 100, "g"), I("mushrooms", 60, "g"), I("tomato", 80, "g"), I("hash_brown", 1, "each"), I("black_pudding", 40, "g"), I("bread_white", 70, "g"), I("butter_portion", 1, "each")],
    "Estimate — replace with David's breakdown when the breakfast menu is in.");
  d("d-bk-continental", "Continental breakfast", "Pastries, yoghurt, granola, fruit, toast and preserves",
    [I("croissant", 1, "each"), I("danish", 1, "each"), I("yoghurt", 100, "g"), I("granola", 40, "g"), I("fruit_salad", 100, "g"), I("bread_white", 35, "g"), I("butter_portion", 1, "each"), I("marmalade", 20, "g"), I("orange_juice", 200, "ml")],
    "Estimate — replace with David's breakdown when the breakfast menu is in.");
  d("d-bk-benedict", "Eggs Benedict / Royale", "Toasted muffin, poached eggs, ham or smoked salmon, hollandaise",
    [I("muffin_eng", 1, "each"), I("eggs", 2, "each"), I("ham_sliced", 40, "g"), I("hollandaise_bk", 50, "g")], "Estimate — replace with David's breakdown.");
  d("d-bk-avocado", "Smashed avocado on sourdough", "Poached eggs, chilli, sourdough toast",
    [I("avocado", 1, "each"), I("sourdough", 80, "g"), I("eggs", 2, "each")], "Estimate — replace with David's breakdown.");
  S.menus["m-breakfast"] = { id: "m-breakfast", name: "Breakfast", type: "alacarte", v3: true, created: "2026-12-22",
    note: "Inclusive breakfast is £8.70 (in the room rate); walk-in breakfast is £12.50. Both use the average cover cost. David: add the breakfast menu dishes here.",
    items: [{ dish: "d-bk-cover", section: "Buffet", price: 8.70, label: "inclusive (room rate)" }, { dish: "d-bk-cover", section: "Buffet", price: 12.50, label: "walk-in" },
      { dish: "d-bk-full-english", section: "Cooked to order", price: null }, { dish: "d-bk-benedict", section: "Cooked to order", price: null }, { dish: "d-bk-avocado", section: "Cooked to order", price: null },
      { dish: "d-bk-continental", section: "Continental", price: null }] };
})(window.MB_SEED);

/* ── v4 (22 Dec 2026, 21:30): David's bar menu costing sheet (bar_menu_food_costings.ods). His per-portion £ figures, exactly as written.
   Dishes marked v4 replace the same dish in a database seeded earlier (the old lines are kept in prevLines). ── */
(function (S) {
  S.version = "2026-12-22d";
  const C = (text, cost) => ({ t: "c", text, cost });
  const BY = "David's costing sheet, 22 Dec 2026";
  const set = (id, lines, note) => { const d = S.dishes[id]; if (!d) return; Object.assign(d, { lines, checked: true, by: BY, note: note || "", v4: true }); };
  const sauce = C("Choice of sauce — costed at peppercorn £1.08 (red wine jus £1.05, garlic butter £0.20)", 1.08);
  const steakSides = [C("Triple-cooked chips (batch £19.80)", 0.49), C("Roast tomato", 0.20), C("Onion ring (batch £12.80)", 0.42), C("Rocket (£3.50)", 0.11), C("Watercress (£2.50)", 0.16), C("House dressing (batch £8.40)", 0.42), sauce];
  set("d-soup-of-the-day", [C("Soup of the day (batch £10)", 0.50), C("Focaccia (batch £4)", 0.20)], "David: a changing recipe that often uses up stock, so hard to cost exactly — but very cheap.");
  set("d-padr-n-peppers", [C("Padrón peppers (2kg £15)", 0.75), C("Chilli flakes", 0.01), C("Garlic oil (batch £4.50)", 0.05)]);
  set("d-chicken-ham-hock-terrine", [C("Chicken & ham hock terrine (batch £24.10)", 0.60), C("Apricot chutney (batch £27.94)", 0.90), C("Brioche (batch £27.69)", 0.46)]);
  set("d-smoked-mackerel-rillettes", [C("Smoked mackerel rillettes (batch £40.99)", 1.02), C("Sourdough croûte (batch £26.55)", 0.42), C("Pickled cucumber & fennel salad (batch £5.99)", 0.29)]);
  set("d-beer-battered-fish", [C("Haddock", 3.00), C("Beer batter (batch £9.08)", 0.60), C("Crushed peas (batch £2.59)", 0.25), C("Triple-cooked chips (batch £19.80)", 0.49), C("Tartare sauce (batch £18.70)", 0.28), C("Pea shoots", 0.05)]);
  set("d-chefs-steak-ale-pie", [C("Steak & ale pie (batch of 30, £123.37)", 4.11), C("Mash (batch of 30, £8.60)", 0.28), C("Greens (batch of 30, £10.70)", 0.35), C("Red wine jus (batch £31.60)", 1.05)]);
  set("d-sweet-potato-five-bean-vegan-burger", [C("Sweet potato & 5 bean patty (batch £17.32)", 0.43), C("Chilli jam (batch £9.14)", 0.22), C("Baby gem", 0.22), C("Tomato", 0.10), C("Skin-on fries (batch £12.29)", 1.29), C("Brioche roll", 0.43)]);
  set("d-classic-caesar-salad", [C("Baby gem", 2.20), C("Caesar dressing (batch £23.59)", 0.50), C("Anchovy (£15.98)", 0.53), C("Croutons (batch £26.55)", 0.42), C("Parmesan (£16.80)", 0.33)], "Add chicken / add salmon (£6.00 each) not costed yet.");
  set("d-premium-steak-burger", [C("Steak burger", 1.98), C("Brioche bun", 0.43), C("Baby gem", 0.22), C("Tomato", 0.10), C("Streaky bacon", 0.32), C("Applewood cheese slice", 0.30), C("Caramelised onions", 0.12), C("Burger relish (batch £11.50)", 0.11), C("Skin-on fries (batch £12.29)", 1.29)]);
  set("d-8oz-rump-steak", [C("8oz rump", 4.87)].concat(steakSides));
  set("d-10oz-ribeye-steak", [C("10oz ribeye", 7.80)].concat(steakSides));
  set("d-creamy-mash", [C("Creamy mash", 0.28)]);
  set("d-skin-on-fries", [C("Skin-on fries (batch £12.29)", 1.29)]);
  set("d-triple-cooked-chips", [C("Triple-cooked chips (batch £19.80)", 0.49)]);
  set("d-onion-ring", [C("Onion ring (batch £12.80)", 0.42)], "David's figure is per onion ring — check how many go in a side portion.");
  set("d-seasonal-greens", [C("Seasonal greens", 0.35)]);
  set("d-braised-red-cabbage", [C("Braised red cabbage (batch £14.81)", 0.49)]);
})(window.MB_SEED);
