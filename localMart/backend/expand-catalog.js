// LocalMart catalog v1. Copy beside seed.js. Preview: node expand-catalog.js
// Commit inserts: node expand-catalog.js --apply
// All new shops, prices, coordinates and inventory are fictional demo data.
const db = require("mongoose");
const { createHash } = require("node:crypto");
const Store = require("./src/models/store");
const Item = require("./src/models/item");
const User = require("./src/models/user");
const catalog = `
#Green Basket|produce
fruit|Fresh fruit for a snack or breakfast bowl|Papaya:1 kg:59;Watermelon:2 kg:95;Pomegranate:2 pcs:110;Guava:500 g:48
vegetables|Fresh vegetables for curry or stir fry|Carrots:500 g:38;Green beans:250 g:32;Cauliflower:1 head:47;Baby potatoes:1 kg:55
herbs|Aromatic greens for chutneys and garnishes|Mint leaves:1 bunch:15;Coriander leaves:1 bunch:12;Curry leaves:50 g:10;Sweet basil:40 g:42
#Daily Bread|bakery
bread|Bakery staple for toast or sandwiches|Whole wheat loaf:400 g:65;Sourdough:500 g:195;Multigrain bread:400 g:89;Pav buns:6 pcs:42
desserts|Sweet baked treat for a tea break|Fudge brownies:2 pcs:110;Cinnamon roll:1 pc:65;Vanilla cupcakes:4 pcs:145;Lemon tart:1 pc:85
savouries|Savoury pastry for an evening snack|Vegetable puff:2 pcs:55;Paneer roll:1 pc:70;Mushroom pie:1 pc:99;Cheese straws:100 g:85
#Paper Plane|stationery
writing|Writing supplies for lectures and exams|Ballpoint pens:10 blue:70;Black fineliners:3 pcs:129;Fountain pen:medium nib:245;Mechanical pencil:0.5 mm:75
paper|Paper for class notes and revision|Ruled notebook:200 pages:79;Index cards:100 cards:85;Spiral pad:A4:120;Pocket diary:A6:69
art|Drawing materials for sketches and illustrations|Oil pastels:12 shades:89;Sketchbook:A4:180;Colour pencils:24 shades:240;Charcoal sticks:6 pcs:140
#Sunrise Dairy|dairy
yogurt|Chilled yogurt for a breakfast bowl|Greek yogurt:150 g:72;Mango yogurt:100 g:42;Strawberry yogurt:100 g:45;Hung curd:200 g:85
cheese|Cheese for pizza and toasted sandwiches|Mozzarella:200 g:165;Cheddar slices:10 slices:149;Cheese cubes:8 pcs:135;Smoked gouda:100 g:220
milk drinks|Chilled dairy drink for a quick refreshment|Rose milk:200 ml:35;Sweet lassi:250 ml:45;Spiced buttermilk:200 ml:25;Chocolate milk:200 ml:38
#The Pantry|staples
pulses|Dried pulses for dal and protein rich meals|Toor dal:1 kg:159;Chana dal:500 g:66;Whole moong:500 g:79;Red lentils:500 g:69
grains|Pantry staple for rice bowls and family lunches|Basmati rice:1 kg:149;Ponni rice:1 kg:85;Foxtail millet:500 g:95;Quinoa:500 g:210
breakfast|Quick breakfast for busy mornings|Poha:500 g:58;Ragi flakes:250 g:89;Fruit muesli:400 g:219;Corn flakes:300 g:129
#Thread House|clothing
summer wear|Light everyday clothing for hot weather|Cotton polo:M:420;Linen shirt:L:899;Sleeveless vest:M:190;Cotton shorts:L:350
winter wear|Warm layers for cool evenings|Fleece hoodie:L:850;Wool scarf:grey:350;Knit beanie:navy:220;Zip jacket:M:950
accessories|Everyday accessories for college or travel|Webbing belt:adjustable:250;Printed bandana:cotton:129;Pocket wallet:tan:399;Bucket hat:blue:295
#Spice Route|spices|grocery|Katpadi|12.974|79.146|4.7|12
ground spices|Ground seasoning for Indian curries|Turmeric powder:100 g:39;Kashmiri chilli:100 g:70;Coriander powder:100 g:46;Cumin powder:100 g:65
whole spices|Whole spices for biryani and fragrant rice|Cinnamon sticks:50 g:75;Cloves:25 g:65;Green cardamom:25 g:135;Bay leaves:20 g:29
masala|Spice blend for home cooking|Sambar powder:100 g:65;Rasam mix:100 g:62;Garam masala:100 g:95;Pav bhaji masala:100 g:84
tempering|Seasoning for dal and South Indian dishes|Mustard seeds:100 g:28;Cumin seeds:100 g:66;Fenugreek seeds:100 g:32;Dried red chilli:100 g:69
#Steep and Sip|beverages|grocery|Gandhi Nagar|12.960|79.143|4.5|5
tea|Brew for an afternoon tea break|Assam black tea:250 g:145;Masala chai:200 g:170;Darjeeling tea:100 g:235;Ginger tea:25 bags:110
infusions|Caffeine free herbal drink for evenings|Chamomile flowers:20 bags:199;Peppermint infusion:20 bags:165;Hibiscus petals:50 g:120;Lemongrass infusion:15 bags:98
coffee|Coffee for a morning caffeine boost|Instant coffee:50 g:145;Filter coffee blend:200 g:175;Arabica beans:250 g:420;Cold brew packs:4 bags:240
juice|Fruit drink best served chilled|Orange juice:1 litre:125;Pineapple juice:1 litre:110;Apple juice:200 ml:32;Mixed berry juice:250 ml:65
#Crunch Corner|snacks|general|VIT Main Road|12.972|79.161|4.6|10
salty snacks|Crunchy snacks for movie night|Potato chips:90 g:40;Tortilla chips:150 g:85;Salted popcorn:100 g:65;Cheese crackers:120 g:75
sweets|Sweet chocolate treat for gifting or dessert|Dark chocolate:80 g:149;Milk chocolate:50 g:65;Cocoa truffles:6 pcs:220;Hazelnut wafer:40 g:45
nuts|Roasted snack for a study break|Roasted peanuts:200 g:68;Salted cashews:100 g:145;Roasted makhana:60 g:99;Pistachios:100 g:185
biscuits|Baked biscuits to pair with chai|Oat cookies:150 g:79;Butter biscuits:200 g:59;Ginger snaps:100 g:70;Chocolate chip cookies:150 g:99
#Kitchen Shelf|kitchenware|general|Viruthampet|12.954|79.137|4.4|15
cookware|Stovetop cookware for everyday meals|Dosa tawa:28 cm:799;Steel kadai:2 litres:650;Frying pan:24 cm:595;Saucepan:1 litre:430
utensils|Hand tools for preparing and serving food|Steel ladle:30 cm:120;Wooden spatula:28 cm:95;Vegetable peeler:steel:65;Wire whisk:25 cm:110
storage|Reusable food storage for leftovers or meal prep|Glass jar:750 ml:160;Lunch box:3 sections:320;Steel container:500 ml:195;Spice box:7 cups:490
tableware|For setting the dining table|Dinner plates:4 pcs:580;Ceramic bowls:2 pcs:240;Steel tumblers:4 pcs:320;Dessert spoons:6 pcs:165
#Switch Point|electronics|appliance|Katpadi|12.981|79.135|4.8|8
charging|Power accessories for mobile phones|USB C cable:1 metre:199;Wall charger:20 W:599;Power bank:10000 mAh:1299;Car charger:dual USB:399
audio|Personal audio for music and calls|Wired earphones:3.5 mm:349;Bluetooth earbuds:with case:1299;On ear headphones:foldable:950;Neckband headset:wireless:799
computer|Laptop accessories for a study desk|Wireless mouse:2.4 GHz:449;Compact keyboard:USB:650;Laptop stand:adjustable:699;Mouse pad:25 cm:149
connectivity|Adapters for connecting extra devices|USB hub:4 ports:549;HDMI cable:2 metres:280;Card reader:microSD:199;USB C adapter:to USB A:165
#Stride Hub|footwear|shoe|Gandhi Nagar|12.962|79.149|4.3|20
sports shoes|Athletic footwear for exercise|Running shoes:UK 8:1599;Training shoes:UK 9:1399;Badminton shoes:UK 7:1899;Walking shoes:UK 8:1150
casual shoes|Comfortable everyday footwear for campus|Canvas sneakers:UK 8:899;Slip on shoes:UK 7:790;White trainers:UK 9:1299;Denim sneakers:UK 6:849
sandals|Open footwear for summer|Flip flops:UK 8:199;Pool slides:UK 9:349;Strap sandals:UK 7:575;Cork sandals:UK 6:799
shoe care|Accessories for maintaining footwear|Shoe polish:black 50 g:89;Shoe brush:wood:135;Flat laces:white pair:59;Shoe cleaner:100 ml:185
#Clean Nest|household|general|Sathuvachari|12.936|79.164|4.6|10
laundry|Laundry supplies for washing clothes|Detergent powder:1 kg:135;Liquid detergent:1 litre:199;Fabric conditioner:500 ml:110;Laundry soap:250 g:32
cleaning|Home cleaning for floors and surfaces|Floor cleaner:1 litre:155;Glass spray:500 ml:105;Tile cleaner:500 ml:135;All purpose cleaner:750 ml:160
dishwashing|Dish cleaning after meals|Dishwash gel:500 ml:95;Scrub pads:4 pcs:60;Dishwash bar:200 g:25;Bottle brush:long handle:80
housekeeping|Tools for dusting and cleaning rooms|Microfibre cloths:3 pcs:140;Spin mop:with bucket:999;Dustpan set:with brush:155;Coconut broom:1 pc:95
#Petal Care|personal care|general|Brahmapuram|12.968|79.169|4.7|6
hair care|Daily hair care and grooming|Coconut hair oil:200 ml:119;Mild shampoo:180 ml:149;Hair conditioner:150 ml:170;Wide tooth comb:1 pc:65
oral care|Dental hygiene for your morning routine|Mint toothpaste:150 g:98;Soft toothbrush:2 pcs:85;Dental floss:30 m:110;Mouthwash:250 ml:155
bath|Bath essentials for a shower|Neem soap:100 g:40;Rose body wash:250 ml:199;Bath sponge:1 pc:70;Bath towel:cotton:349
skin care|Everyday skin care for face and hands|Face wash:100 ml:149;Hand cream:60 ml:110;Aloe gel:100 g:125;Lip balm:10 g:85
#Campus Sports|sports|general|VIT Main Road|12.971|79.153|4.9|12
cricket|Cricket equipment for a weekend match|Tennis cricket bat:full size:850;Tennis balls:3 pcs:165;Plastic stumps:3 with base:350;Bat grip:rubber:95
badminton|Practice gear for the badminton court|Badminton racket:aluminium:699;Nylon shuttles:6 pcs:499;Racket grip:2 pcs:140;Badminton net:6 metres:550
fitness|Equipment for exercise at home|Yoga mat:6 mm:520;Skipping rope:adjustable:150;Resistance bands:3 levels:385;Dumbbell pair:2 kg each:699
football|Kit for football practice|Football:size 5:699;Shin guards:pair:260;Goalkeeper gloves:M:480;Training cones:6 pcs:199
#Little Library|books|general|Katpadi|12.979|79.144|4.5|5
coding|Programming book for beginners|Python basics:paperback:299;SQL practice workbook:120 pages:245;JavaScript guide:paperback:365;C++ exercises:150 problems:350
interview prep|Study material for placement interviews|Data structures handbook:paperback:399;Aptitude workbook:300 questions:250;System design primer:paperback:480;Database concepts:paperback:315
fiction|Leisure reading for a quiet evening|Mystery anthology:12 stories:199;Fantasy adventure:paperback:265;Science fiction collection:8 stories:245;Campus novel:paperback:175
languages|Language learning for everyday conversation|Spoken Tamil:beginner:145;Hindi phrasebook:pocket:110;English grammar:workbook:189;French vocabulary:flashcards:165
#Bloom Yard|gardening|general|Thottapalayam|12.929|79.135|4.6|8
plants|Indoor greenery for a desk or windowsill|Money plant:small pot:160;Snake plant:15 cm pot:245;Jade plant:small pot:195;Spider plant:hanging pot:230
seeds|Grow fresh vegetables on a balcony|Tomato seeds:40 seeds:39;Chilli seeds:50 seeds:45;Spinach seeds:20 g:35;Okra seeds:25 g:49
soil|For potting and caring for container plants|Potting mix:2 kg:120;Coco peat:650 g:85;Vermicompost:1 kg:98;Perlite:500 g:125
tools|Tools for a small home garden|Hand trowel:steel:140;Pruning shears:1 pair:299;Watering can:2 litres:185;Garden gloves:pair:95
#Pet Patch|pet supplies|general|Gandhi Nagar|12.964|79.140|4.7|15
dog food|Food and snacks for dogs|Adult dog kibble:1 kg:320;Puppy biscuits:200 g:125;Chicken dog treats:100 g:150;Dog wet food:150 g:79
cat food|Meals and treats for cats|Tuna cat pouch:85 g:65;Dry kitten food:450 g:225;Salmon cat treats:60 g:135;Chicken cat kibble:1 kg:425
toys|Interactive toys for pets|Dog chew rope:30 cm:145;Cat feather wand:1 pc:99;Rubber fetch ball:7 cm:110;Cat tunnel:foldable:399
pet care|Essentials for pet grooming and cleaning|Pet brush:1 pc:175;Dog shampoo:200 ml:245;Cat litter:5 kg:390;Pet wipes:40 pcs:120
#Frozen Spoon|frozen food|grocery|Sathuvachari|12.931|79.151|4.4|10
ice cream|Frozen dessert for a sweet craving|Vanilla ice cream:500 ml:155;Chocolate ice cream:500 ml:180;Mango kulfi:4 sticks:140;Strawberry cone:100 ml:55
quick meals|Ready to heat frozen meals|Frozen parathas:5 pcs:105;Vegetable momos:12 pcs:165;Frozen chapati:10 pcs:89;Spinach dumplings:10 pcs:179
frozen vegetables|Prepped vegetables for quick cooking|Green peas:500 g:95;Sweet corn:500 g:99;Mixed vegetables:500 g:110;Broccoli florets:250 g:120
party snacks|Frozen bites for a party or movie night|Potato wedges:400 g:135;Cheese bites:250 g:199;French fries:500 g:149;Veg nuggets:300 g:145
#Silver Leaf|jewellery|jewelry|Vellore Fort Road|12.925|79.133|4.8|18
earrings|Fashion earrings for festive outfits|Pearl style studs:pair:175;Brass jhumkas:pair:249;Hoop earrings:pair:155;Beaded drops:pair:195
bracelets|Wrist accessories for gifting|Charm bracelet:adjustable:199;Thread bracelet:handwoven:95;Brass cuff:open:270;Glass bangles:set of 12:125
necklaces|Costume jewellery for party wear|Pendant chain:45 cm:249;Beaded necklace:50 cm:295;Velvet choker:adjustable:150;Layered chain:two strand:320
hair accessories|Accessories for styling hair|Floral clips:4 pcs:89;Satin scrunchies:3 pcs:99;Beaded hairband:1 pc:120;Metal hairpins:6 pcs:65
`;
function check(condition, reason) {
  if (!condition) throw Object.assign(new Error(reason), { safe: true });
}
function parse() {
  const shops = [];
  for (const row of catalog.trim().split(/\r?\n/)) {
    if (row.startsWith("#")) {
      const [name, department, type, area, lat, lng, rating, discount] = row
        .slice(1)
        .split("|");
      shops.push({
        name,
        department,
        details: type
          ? {
              store_name: name,
              location: area,
              lat: +lat,
              lng: +lng,
              discount: +discount,
              rating: +rating,
              category: type + "_store",
            }
          : null,
        products: [],
      });
    } else {
      const shop = shops.at(-1);
      const [group, use, items] = row.split("|");
      for (const entry of items.split(";")) {
        const [item_name, unit, price] = entry.split(":");
        check(
          item_name && unit && Number.isInteger(+price) && +price > 0,
          "Invalid product data",
        );
        const tags = [
          ...new Set([
            shop.department,
            group,
            ...item_name.toLowerCase().split(" "),
          ]),
        ];
        shop.products.push({
          item_name,
          price: +price,
          stock: 6 + (+price % 23),
          tags,
          item_description: unit + " · " + use + ".",
        });
      }
    }
  }
  check(
    shops.length === 20 &&
      shops.every((s, i) => s.products.length === (i < 6 ? 12 : 16)),
    "Unexpected catalog size",
  );
  return shops;
}
// Stable IDs guard against two simultaneous imports. Never replace existing documents.
function id(key) {
  return new db.Types.ObjectId(
    createHash("sha256")
      .update("localmart-demo-v1/" + key)
      .digest("hex")
      .slice(0, 24),
  );
}
const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");
async function expand(apply) {
  check(
    db.connection.name === "localmart",
    "Expected the database name localmart. Check DB_CONNECT.",
  );
  const shops = parse();
  return db.connection.transaction(
    async (session) => {
      const admin = await User.findOne({
        emailId: "admin@localmart.test",
        role: "admin",
      })
        .select("_id")
        .session(session);
      check(admin, "Original LocalMart admin not found. Check the database.");
      const stores = await Store.find()
        .select("store_name owner_id")
        .session(session)
        .lean();
      const items = await Item.find()
        .select("store_id item_name")
        .session(session)
        .lean();
      const known = new Set(
        items.map((i) => i.store_id + "/" + norm(i.item_name)),
      );
      const newStores = [],
        newItems = [];
      for (const shop of shops) {
        const matches = stores.filter(
          (s) => norm(s.store_name) === norm(shop.name),
        );
        check(matches.length <= 1, "Duplicate store name: " + shop.name);
        let store = matches[0];
        if (!store) {
          check(shop.details, "Missing original store: " + shop.name);
          store = new Store({
            ...shop.details,
            _id: id(shop.name),
            owner_id: admin._id,
          });
          await store.validate();
          newStores.push(store);
        } else {
          check(
            String(store.owner_id) === String(admin._id),
            "Unexpected owner: " + shop.name,
          );
          check(
            !shop.details || String(store._id) === String(id(shop.name)),
            "A custom store already uses the name " +
              shop.name +
              ". No import.",
          );
        }
        for (const product of shop.products) {
          const key = store._id + "/" + norm(product.item_name);
          if (known.has(key)) continue;
          const doc = new Item({
            ...product,
            _id: id(key),
            store_id: store._id,
          });
          await doc.validate();
          newItems.push(doc);
          known.add(key);
        }
      }
      if (apply) {
        if (newStores.length) await Store.insertMany(newStores, { session });
        if (newItems.length) await Item.insertMany(newItems, { session });
      }
      return {
        stores: stores.length,
        items: items.length,
        addStores: newStores.length,
        addItems: newItems.length,
      };
    },
    { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
  );
}
async function main() {
  const args = process.argv.slice(2);
  check(
    !args.length || (args.length === 1 && args[0] === "--apply"),
    "Use node expand-catalog.js with no flags or --apply",
  );
  const apply = args.length === 1;
  require("dotenv").config({ quiet: true });
  const uri = process.env.DB_CONNECT;
  check(
    uri && uri.startsWith("mongodb+srv://"),
    "Expected an Atlas DB_CONNECT in backend/.env",
  );
  await db.connect(uri, {
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: 15000,
  });
  const { stores, items, addStores, addItems } = await expand(apply);
  console.log("Database: localmart");
  console.log("Before: " + stores + " stores, " + items + " products");
  console.log(
    (apply ? "Inserted: " : "Would add: ") +
      addStores +
      " stores, " +
      addItems +
      " products",
  );
  console.log(
    (apply ? "Committed: " : "Expected: ") +
      (stores + addStores) +
      " stores, " +
      (items + addItems) +
      " products",
  );
  if (!apply) console.log("Preview only. No changes made.");
}
module.exports = expand;
if (require.main === module)
  main()
    .catch((e) => {
      console.error(
        e.safe
          ? e.message
          : "Import failed (" +
              e.name +
              "). Check Atlas connectivity and permissions. Preview again before retrying.",
      );
      process.exitCode = 1;
    })
    .finally(() => db.disconnect());
