// The browser never loads the deck. It receives starter words and, after Solve, four labels.
import { shuffled } from '../../../web/the-secret-sauce/js/engine.js';

const rules = [];
const add = (family, label, check, inside, outside) => {
  rules.push({ family, label, check, inside, outside });
};

const starts = 'apple banana candle donut egg flower grape hat ice jam kite lemon moon nut orange pizza queen rain sun tiger umbrella vase whale yogurt zebra';
for (const inside of starts.split(' ')) {
  const letter = inside[0];
  add('first', `Starts with ${letter.toUpperCase()}`, (word) => word.startsWith(letter), inside, letter === 'a' ? 'pear' : 'apple');
}

const ends = 'pasta crab music bread cake leaf frog brush taxi ski milk bell drum lion piano cup car bus cat menu snow box cherry buzz';
for (const inside of ends.split(' ')) {
  const letter = inside.at(-1);
  if (letter === 'i' && inside === 'ski') continue;
  add('last', `Ends with ${letter.toUpperCase()}`, (word) => word.endsWith(letter), inside, letter === 'e' ? 'cat' : 'cake');
}

const middle = 'cat book taco panda peach waffle tiger whale milk jacket skate olive dream onion lemon apple queen train desk boat gum oven kiwi taxi yogurt pizza';
for (const [index, inside] of middle.split(' ').entries()) {
  const letter = String.fromCharCode(97 + index);
  add('letter', `Contains the letter ${letter.toUpperCase()}`, (word) => word.includes(letter), inside, 'cat'.includes(letter) ? 'pie' : 'cat');
}

const prefixes = [
  ['un', 'unhappy'], ['re', 'rewind'], ['pre', 'preview'], ['over', 'overcook'], ['under', 'underwater'],
  ['out', 'outdoor'], ['up', 'upstairs'], ['down', 'downhill'], ['dis', 'dislike'], ['mis', 'misspell'],
  ['im', 'impossible'], ['ex', 'exit'], ['be', 'before'], ['air', 'airport'], ['sun', 'sunflower'],
  ['back', 'backpack'], ['play', 'playground'], ['book', 'bookshop'], ['snow', 'snowman'], ['sea', 'seaside'],
];
for (const [prefix, inside] of prefixes) {
  add('prefix', `Starts with “${prefix}”`, (word) => word.startsWith(prefix), inside, 'tomato');
}

const suffixes = [
  ['ing', 'jumping'], ['ed', 'baked'], ['ly', 'slowly'], ['er', 'farmer'], ['est', 'smallest'],
  ['ful', 'hopeful'], ['less', 'careless'], ['ness', 'kindness'], ['ment', 'payment'], ['able', 'washable'],
  ['tion', 'station'], ['y', 'sunny'], ['ship', 'friendship'], ['ous', 'famous'], ['ish', 'greenish'],
  ['ball', 'football'], ['man', 'snowman'], ['day', 'birthday'], ['light', 'moonlight'], ['berry', 'blueberry'],
];
for (const [suffix, inside] of suffixes) {
  if (suffix === 'y') continue; // Already in the last-letter family.
  add('suffix', `Ends with “${suffix}”`, (word) => word.endsWith(suffix), inside, 'tomato');
}

const fragments = [
  ['one', 'stone'], ['two', 'twofold'], ['three', 'threes'], ['four', 'fourth'], ['ten', 'tennis'],
  ['red', 'bored'], ['blue', 'bluebird'], ['green', 'greenhouse'], ['cat', 'scatter'], ['dog', 'hotdog'],
  ['ant', 'plant'], ['bee', 'beetle'], ['cow', 'cowboy'], ['egg', 'eggplant'], ['ice', 'rice'],
  ['pie', 'piece'], ['hat', 'what'], ['car', 'carpet'], ['ear', 'heart'], ['eye', 'eyelash'],
  ['rain', 'train'], ['star', 'restart'], ['moon', 'honeymoon'], ['fish', 'selfish'], ['tree', 'street'],
];
for (const [part, inside] of fragments) {
  add('hidden', `Contains “${part}”`, (word) => word.includes(part), inside, 'tomato');
}

const vowels = (word) => [...word].filter((letter) => 'aeiou'.includes(letter));
const lengthWords = ['ox', 'hat', 'cake', 'pizza', 'bottle', 'pumpkin', 'elephant', 'pineapple', 'watermelon'];
for (const [index, inside] of lengthWords.entries()) {
  const length = index + 2;
  add('length', `Has exactly ${length} letters`, (word) => word.length === length, inside, length === 3 ? 'cake' : 'hat');
}
for (const [index, inside] of ['sky', 'cat', 'cake', 'tomato', 'avocado', 'cauliflower'].entries()) {
  add('vowels', `Has exactly ${index} vowels (A, E, I, O, U)`, (word) => vowels(word).length === index, inside, index === 1 ? 'sky' : 'cat');
}
add('length', 'Has an even number of letters', (w) => w.length % 2 === 0, 'lime', 'plums');
add('length', 'Has an odd number of letters', (w) => w.length % 2 === 1, 'peach', 'plum');
add('length', 'Has more than six letters', (w) => w.length > 6, 'pumpkin', 'pear');
add('length', 'Has fewer than four letters', (w) => w.length < 4, 'cup', 'bottle');
add('pattern', 'Has two identical letters in a row', (w) => /(.)\1/.test(w), 'coffee', 'tea');
add('pattern', 'Starts and ends with the same letter', (w) => w.length > 1 && w[0] === w.at(-1), 'tent', 'train');
add('pattern', 'Reads the same backward and forward (at least two letters)', (w) => w.length > 1 && [...w].reverse().join('') === w, 'radar', 'radio');
add('pattern', 'Has a repeated letter anywhere', (w) => new Set(w).size < w.length, 'paper', 'desk');
add('pattern', 'Uses each letter only once', (w) => new Set(w).size === w.length, 'straw', 'berry');
add('pattern', 'Has two vowels next to each other (A, E, I, O, U)', (w) => /[aeiou]{2}/.test(w), 'boat', 'camp');
add('pattern', 'Has three consonants in a row (Y counts as a consonant)', (w) => /[^aeiou]{3}/.test(w), 'street', 'beach');
add('pattern', 'Has exactly one letter repeated twice in a row', (w) => (w.match(/([a-z])\1/g) || []).length === 1 && !/(.)\1\1/.test(w), 'apple', 'coffee');
add('vowels', 'Starts with a vowel (A, E, I, O, U)', (w) => /^[aeiou]/.test(w), 'orange', 'lemon');
add('vowels', 'Ends with a vowel (A, E, I, O, U)', (w) => /[aeiou]$/.test(w), 'banana', 'melon');
add('vowels', 'Has more vowels than consonants (Y counts as a consonant)', (w) => vowels(w).length * 2 > w.length, 'audio', 'pumpkin');
add('vowels', 'Only uses one kind of vowel (A, E, I, O, U)', (w) => new Set(vowels(w)).size === 1, 'banana', 'orange');
add('hidden', 'Contains a number word from one through ten', (w) => /one|two|three|four|five|six|seven|eight|nine|ten/.test(w), 'stone', 'chair');

const categories = [
  ['Is an English weekday', 'monday tuesday wednesday thursday friday saturday sunday', 'january'],
  ['Is an English month', 'january february march april may june july august september october november december', 'monday'],
  ['Is a whole number from zero through ten, spelled out', 'zero one two three four five six seven eight nine ten', 'eleven'],
  ['Names one of the four seasons', 'spring summer autumn fall winter', 'july'],
  ['Names a planet in our solar system', 'mercury venus earth mars jupiter saturn uranus neptune', 'pluto'],
  ['Names one of the four main compass directions', 'north east south west', 'up'],
  ['Names one of the four playing-card suits', 'hearts diamonds clubs spades', 'joker'],
  ['Names one of the seven colors of the rainbow', 'red orange yellow green blue indigo violet', 'pink'],
];
for (const [label, words, outside] of categories) {
  const members = words.split(' ');
  add('category', label, (w) => members.includes(w), members[0], outside);
}

// Keep new rules after the original deck so saved room queues retain their rule indices.
export const ORIGINAL_DECK_SIZE = rules.length;
const fruit = 'apple apricot avocado banana blackberry blueberry cantaloupe cherry coconut date dragonfruit fig grape grapefruit guava jackfruit kiwi lemon lime lychee mango melon mulberry nectarine orange papaya passionfruit peach pear persimmon pineapple plum pomegranate raspberry strawberry tangerine watermelon';
const yellowFruit = 'banana lemon pineapple mango papaya quince starfruit yellowwatermelon';
const fastRunners = 'cheetah pronghorn ostrich greyhound grayhound horse gazelle hare antelope springbok zebra';
const topics = [
  ['food', 'Is a fruit', 'apple', 'chair', fruit + ' quince starfruit yellowwatermelon mandarin pomelo clementine kumquat yuzu honeydew muskmelon'],
  ['food', 'Is a fruit commonly yellow when ripe or cut open', 'banana', 'raspberry', yellowFruit],
  ['food', 'Is a citrus fruit', 'lemon', 'mango', 'lemon lime orange grapefruit tangerine mandarin pomelo clementine kumquat yuzu'],
  ['food', 'Is a fruit with a single hard pit', 'peach', 'grape', 'peach plum cherry apricot nectarine mango avocado lychee date'],
  ['food', 'Is a kind of melon', 'watermelon', 'pineapple', 'watermelon cantaloupe honeydew muskmelon'],
  ['food', 'Is a berry in everyday cooking', 'strawberry', 'watermelon', 'strawberry blueberry raspberry blackberry mulberry gooseberry cranberry elderberry boysenberry'],
  ['food', 'Is commonly sold as a dried fruit', 'raisin', 'lettuce', 'raisin date prune fig apricot cranberry'],
  ['food', 'Is a vegetable commonly eaten as a root', 'carrot', 'cabbage', 'carrot beet beetroot radish turnip parsnip rutabaga'],
  ['food', 'Is a type of bread', 'bagel', 'bacon', 'bagel baguette pita naan roti ciabatta sourdough focaccia brioche pretzel tortilla lavash chapati'],
  ['food', 'Is a type of pasta', 'spaghetti', 'broccoli', 'spaghetti macaroni penne fusilli rigatoni ravioli tortellini linguine fettuccine lasagna lasagne farfalle tagliatelle'],
  ['food', 'Is a type of cheese', 'cheddar', 'chowder', 'cheddar mozzarella parmesan feta brie gouda ricotta camembert paneer halloumi stilton'],
  ['food', 'Is a sweet treat', 'brownie', 'sandwich', 'brownie cupcake cookie cake doughnut donut pudding custard halwa jalebi kulfi fudge candy chocolate cheesecake icecream sundae taffy macaroon macaron'],
  ['food', 'Is something you drink', 'lemonade', 'cupcake', 'lemonade water tea coffee milk juice soda cola smoothie lassi cocoa espresso latte cappuccino milkshake cider kombucha'],
  ['food', 'Is a spice', 'cinnamon', 'broccoli', 'cinnamon cumin coriander turmeric paprika nutmeg cardamom saffron ginger clove cayenne pepper vanilla'],
  ['food', 'Is a sauce or condiment', 'ketchup', 'lettuce', 'ketchup mustard mayonnaise mayo salsa chutney relish hummus tahini sriracha gravy vinaigrette aioli'],
  ['food', 'Is a pizza topping', 'pepperoni', 'popsicle', 'pepperoni mushroom olive onion pineapple anchovy jalapeno sausage bacon basil mozzarella pepper tomato salami chicken'],

  ['animals', 'Is an animal commonly known for running fast', 'cheetah', 'tortoise', fastRunners],
  ['animals', 'Is a bird', 'pigeon', 'rabbit', 'pigeon eagle sparrow parrot crow raven robin owl penguin ostrich emu kiwi duck goose swan flamingo hawk falcon turkey chicken peacock woodpecker seagull gull heron crane pelican puffin hummingbird stork magpie blackbird starling'],
  ['animals', 'Is a bird that cannot fly', 'penguin', 'parrot', 'penguin ostrich emu kiwi cassowary rhea kakapo'],
  ['animals', 'Is a bird of prey', 'eagle', 'pigeon', 'eagle hawk falcon owl kite osprey kestrel harrier vulture buzzard'],
  ['animals', 'Is a kind of fish', 'salmon', 'dolphin', 'salmon tuna trout cod haddock mackerel sardine anchovy goldfish catfish carp guppy shark eel halibut flounder sole tilapia pike perch herring bass'],
  ['animals', 'Is an animal with a shell', 'tortoise', 'giraffe', 'tortoise turtle snail clam oyster mussel scallop crab lobster nautilus conch abalone limpet'],
  ['animals', 'Is an insect', 'butterfly', 'spider', 'butterfly moth bee wasp ant termite beetle ladybug dragonfly fly mosquito cricket grasshopper flea louse cockroach weevil firefly mantis cicada hornet ladybird'],
  ['animals', 'Is a reptile', 'crocodile', 'salamander', 'crocodile alligator snake turtle tortoise lizard gecko iguana chameleon python cobra viper skink caiman'],
  ['animals', 'Is a wild cat', 'leopard', 'giraffe', 'leopard lion tiger cheetah jaguar lynx bobcat cougar puma ocelot serval caracal panther'],
  ['animals', 'Is a dog breed', 'poodle', 'kitten', 'poodle beagle dachshund pug labrador goldenretriever husky bulldog greyhound boxer saluki doberman dalmatian chihuahua rottweiler collie corgi'],
  ['animals', 'Is a mammal that lives primarily in water', 'dolphin', 'ostrich', 'dolphin whale orca porpoise manatee dugong seal walrus narwhal'],
  ['animals', 'Is an animal commonly kept on farms', 'goat', 'wolf', 'goat cow bull sheep pig donkey horse alpaca llama chicken hen rooster duck goose turkey buffalo'],

  ['home', 'Is something you can wear on your head', 'helmet', 'jacket', 'helmet hat cap beanie bonnet beret hijab turban scarf bandana crown tiara visor headband earmuffs'],
  ['home', 'Is a type of footwear', 'sneaker', 'hoodie', 'sneaker shoe sandal boot slipper loafer heel clog flipflop trainer moccasin'],
  ['home', 'Is mainly used for eating or serving at the table', 'fork', 'comb', 'fork spoon knife chopstick plate bowl platter ladle saucer napkin teaspoon tablespoon'],
  ['home', 'Is something used to clean', 'broom', 'pencil', 'broom mop vacuum sponge soap detergent brush duster squeegee bleach disinfectant scrubber cloth'],
  ['home', 'Is something that tells time', 'watch', 'plate', 'watch clock stopwatch hourglass sundial timer chronometer'],
  ['home', 'Is a container for carrying things', 'backpack', 'blanket', 'backpack suitcase basket bag briefcase purse tote satchel trolley hamper crate lunchbox'],
  ['home', 'Is a piece of furniture', 'sofa', 'lamp', 'sofa couch chair stool table dresser wardrobe bed desk ottoman bench shelf nightstand armchair bookcase cupboard cabinet'],
  ['home', 'Is usually found in a pencil case', 'eraser', 'kettle', 'eraser rubber pencil pen marker sharpener ruler compass protractor highlighter crayon'],
  ['home', 'Is usually found in a toolbox', 'wrench', 'teapot', 'wrench hammer screwdriver pliers spanner chisel hacksaw clamp drill mallet file level ratchet saw'],
  ['home', 'Is something you use when it rains', 'umbrella', 'sunglasses', 'umbrella raincoat poncho rainboots wellies galoshes slicker'],
  ['home', 'Is something used for bedding', 'blanket', 'toaster', 'blanket pillow sheet quilt duvet comforter pillowcase mattress bedspread'],
  ['home', 'Is a kitchen appliance', 'toaster', 'stapler', 'toaster microwave oven stove kettle blender mixer fridge refrigerator freezer dishwasher airfryer coffeemaker'],

  ['outdoors', 'Is something often seen in the night sky', 'moon', 'cloud', 'moon star planet meteor constellation satellite galaxy aurora'],
  ['outdoors', 'Is a kind of severe storm', 'tornado', 'rainbow', 'tornado hurricane typhoon cyclone blizzard thunderstorm hailstorm sandstorm duststorm'],
  ['outdoors', 'Is a natural body of water', 'lake', 'road', 'lake pond river stream creek sea ocean lagoon bay gulf brook estuary'],
  ['outdoors', 'Is a natural landform', 'volcano', 'stadium', 'volcano mountain hill cliff valley plateau dune island canyon ravine ridge cave waterfall'],
  ['outdoors', 'Is a flower', 'tulip', 'cactus', 'tulip rose daisy orchid lily sunflower marigold hibiscus jasmine lavender lotus poppy dahlia carnation chrysanthemum peony violet snowdrop'],
  ['outdoors', 'Is a type of tree', 'maple', 'grass', 'maple oak pine cedar birch willow elm spruce fir ash beech walnut magnolia cypress poplar sequoia palm redwood'],
  ['outdoors', 'Is something you might pack for camping', 'tent', 'sofa', 'tent tarp flashlight lantern compass cooler matches lighter backpack hammock stove sleepingbag waterbottle thermos'],
  ['outdoors', 'Is a precious or decorative gemstone', 'sapphire', 'sandpaper', 'sapphire ruby emerald diamond opal garnet amethyst topaz turquoise jade aquamarine moonstone peridot zircon quartz onyx'],

  ['transport', 'Is a vehicle used on land', 'bus', 'canoe', 'bus car taxi van truck bicycle bike motorcycle scooter train tram jeep ambulance tractor bulldozer rickshaw skateboard'],
  ['transport', 'Is a type of watercraft', 'canoe', 'tractor', 'canoe kayak ferry yacht sailboat boat ship raft dinghy barge submarine paddleboat rowboat'],
  ['transport', 'Is a vehicle that flies', 'helicopter', 'submarine', 'helicopter airplane aeroplane plane glider jet airship blimp seaplane drone rocket'],
  ['transport', 'Is a part of a bicycle', 'pedal', 'saddlebag', 'pedal chain saddle wheel tire tyre spoke handlebar frame crank fork gear brake reflector bell kickstand'],
  ['transport', 'Is a road vehicle used by emergency responders', 'ambulance', 'caravan', 'ambulance firetruck fireengine policecar rescuevan'],

  ['play', 'Is a sport played with a ball', 'cricket', 'swimming', 'cricket football soccer basketball volleyball tennis baseball softball rugby fieldhockey netball golf handball dodgeball polo squash pickleball bowling futsal'],
  ['play', 'Is a competitive swimming stroke', 'butterfly', 'badminton', 'butterfly backstroke breaststroke freestyle crawl'],
  ['play', 'Is an instrument you strike or shake', 'tambourine', 'saxophone', 'tambourine drum bongo conga xylophone triangle cymbal maraca maracas gong timpani castanets cajon djembe'],
  ['play', 'Is a musical instrument with strings', 'violin', 'trumpet', 'violin viola cello guitar harp banjo ukulele mandolin sitar sarod lute fiddle oud bass'],
  ['play', 'Is a traditional chess piece', 'knight', 'wizard', 'knight bishop rook pawn queen king'],
  ['play', 'Is something found at a playground', 'seesaw', 'wardrobe', 'seesaw swing slide sandbox roundabout carousel monkeybars climbingframe'],
  ['play', 'Is a pose or move in gymnastics', 'cartwheel', 'moonwalk', 'cartwheel handstand headstand roundoff somersault backflip frontflip split handspring'],
  ['play', 'Is a film genre', 'comedy', 'popcorn', 'comedy horror thriller romance action animation documentary western fantasy drama mystery musical adventure'],
];

const irregular = {
  goose: 'geese', louse: 'lice', knife: 'knives', shelf: 'shelves',
  mango: 'mangoes', tomato: 'tomatoes', mosquito: 'mosquitoes', bus: 'buses', compass: 'compasses',
};
const unchangedPlural = new Set('sheep fish deer moose bass salmon trout cod herring tuna mackerel pike perch carp tilapia'.split(' '));
function plural(word) {
  if (irregular[word]) return irregular[word];
  if (unchangedPlural.has(word) || word.endsWith('s')) return word;
  if (/[^aeiou]y$/.test(word)) return word.slice(0, -1) + 'ies';
  if (/(ch|sh|x|z)$/.test(word)) return word + 'es';
  return word + 's';
}

for (const [family, label, inside, outside, words] of topics) {
  const members = new Set(words.split(' ').flatMap((word) => [word, plural(word)]));
  add('topic:' + family, label, (word) => members.has(word), inside, outside);
}

// Dec 3: more rules, appended after everything above so saved room queues keep their indices.
// Word rules
for (const [part, inside] of [['oo', 'book'], ['ee', 'tree'], ['th', 'bath'], ['sh', 'shop'], ['ch', 'chair'], ['ow', 'snow']]) {
  add('hidden', `Contains “${part}”`, (word) => word.includes(part), inside, 'tomato');
}
for (const [prefix, inside] of [['in', 'inside'], ['bed', 'bedroom'], ['fire', 'firework'], ['water', 'waterfall'], ['hand', 'handbag']]) {
  add('prefix', `Starts with “${prefix}”`, (word) => word.startsWith(prefix), inside, 'tomato');
}
for (const [suffix, inside] of [['ist', 'artist'], ['ward', 'backward'], ['room', 'classroom'], ['land', 'island'], ['cake', 'pancake'], ['fly', 'butterfly'], ['house', 'lighthouse']]) {
  add('suffix', `Ends with “${suffix}”`, (word) => word.endsWith(suffix), inside, 'tomato');
}
add('first', 'Starts with a letter from A to M', (w) => w[0] >= 'a' && w[0] <= 'm', 'mango', 'pear');
add('first', 'Starts with a letter from N to Z', (w) => w[0] >= 'n' && w[0] <= 'z', 'zebra', 'apple');
add('pattern', 'Has its letters in alphabetical order', (w) => [...w].every((c, i) => i === 0 || w[i - 1] <= c), 'almost', 'banana');
add('pattern', 'Has the same letter three or more times', (w) => [...new Set(w)].some((c) => w.split(c).length > 3), 'banana', 'apple');
add('pattern', 'Starts and ends with a consonant (Y counts as a consonant)', (w) => /^[^aeiou]/.test(w) && /[^aeiou]$/.test(w), 'carrot', 'apple');
add('pattern', 'Starts with two consonants (Y counts as a consonant)', (w) => /^[^aeiou]{2}/.test(w), 'tree', 'tea');
add('pattern', 'Ends with two consonants (Y counts as a consonant)', (w) => /[^aeiou]{2}$/.test(w), 'desk', 'desktop');
add('pattern', 'Ends with a double letter', (w) => /(.)\1$/.test(w), 'grass', 'glasses');
add('vowels', 'Starts and ends with a vowel (A, E, I, O, U)', (w) => /^[aeiou]/.test(w) && /[aeiou]$/.test(w), 'avocado', 'onion');

// Topic rules (plurals count too)
const moreTopics = [
  ['food', 'Is a nut', 'almond', 'raisin', 'almond cashew walnut peanut pistachio hazelnut pecan chestnut macadamia'],
  ['food', 'Is a grain or cereal crop', 'wheat', 'carrot', 'wheat rice oat oats barley corn maize millet rye sorghum quinoa'],
  ['food', 'Is a leafy green vegetable', 'spinach', 'carrot', 'spinach lettuce cabbage kale chard arugula watercress'],
  ['food', 'Is a meal of the day', 'breakfast', 'snack', 'breakfast brunch lunch dinner supper'],

  ['home', 'Is a room in a house', 'kitchen', 'garden', 'kitchen bedroom bathroom lounge livingroom diningroom attic basement hallway garage pantry study cellar loft'],
  ['home', 'Is clothing worn on the upper body', 'shirt', 'trousers', 'shirt tshirt blouse sweater jumper hoodie jacket coat kurta cardigan vest waistcoat blazer'],
  ['home', 'Is clothing worn on the legs', 'jeans', 'jacket', 'jeans trousers shorts leggings pants skirt shalwar pajamas pyjamas tights'],

  ['office', 'Is a piece of computer equipment', 'keyboard', 'pencil', 'keyboard mouse monitor screen printer laptop speaker webcam headset headphones router scanner microphone charger'],
  ['office', 'Is usually found on an office desk', 'stapler', 'sofa', 'stapler monitor keyboard mouse notepad pen pencil mug calendar lamp phone diary paperclip folder'],
  ['office', 'Is a job or profession', 'teacher', 'school', 'doctor teacher nurse chef cook pilot farmer driver baker dentist lawyer engineer plumber electrician tailor barber carpenter painter accountant waiter cashier librarian firefighter mechanic architect pharmacist journalist designer programmer scientist vet'],

  ['people', 'Is a family member', 'sister', 'friend', 'mother father mum mom dad sister brother aunt uncle cousin grandmother grandfather grandma grandpa niece nephew son daughter wife husband parent'],
  ['people', 'Is a part of the face', 'nose', 'elbow', 'eye nose mouth ear cheek chin forehead eyebrow eyelash lip jaw nostril'],
  ['people', 'Is a part of the hand', 'thumb', 'knee', 'finger thumb palm knuckle fingernail nail wrist'],

  ['animals', 'Is a baby animal', 'puppy', 'dog', 'puppy kitten calf lamb foal cub chick duckling piglet joey fawn tadpole gosling'],
  ['animals', 'Is a rodent', 'squirrel', 'cat', 'mouse rat squirrel hamster gerbil beaver porcupine chipmunk guineapig capybara'],
  ['animals', 'Is a kind of monkey or ape', 'gorilla', 'bear', 'monkey ape gorilla chimpanzee chimp orangutan baboon gibbon macaque'],
  ['animals', 'Is an animal that moves by hopping', 'kangaroo', 'snake', 'kangaroo wallaby rabbit hare frog toad grasshopper flea'],
  ['animals', 'Is a sound an animal makes', 'moo', 'sing', 'moo oink baa woof bark meow miaow purr quack neigh hiss roar growl chirp tweet buzz cluck howl squeak bleat honk'],

  ['outdoors', 'Is a kind of weather', 'drizzle', 'river', 'rain snow hail sleet fog mist drizzle wind thunder lightning frost sunshine storm drought heatwave breeze'],
  ['outdoors', 'Is a continent', 'asia', 'india', 'africa antarctica asia australia europe oceania northamerica southamerica'],

  ['shapes', 'Is a shape', 'triangle', 'paper', 'circle square triangle rectangle oval diamond star hexagon pentagon octagon heart cube sphere cone cylinder pyramid crescent'],
  ['shapes', 'Is a color', 'purple', 'paint', 'red orange yellow green blue purple pink brown black white grey gray violet indigo maroon navy beige turquoise gold silver'],
  ['measures', 'Is a unit of time', 'minute', 'clock', 'second minute hour day week month year decade century fortnight millennium'],
  ['measures', 'Is a unit for measuring length or distance', 'metre', 'litre', 'metre meter centimetre centimeter millimetre millimeter kilometre kilometer inch foot feet yard mile'],
  ['measures', 'Is a unit for measuring weight', 'kilogram', 'kilometre', 'gram kilogram kilo pound ounce ton tonne milligram'],

  ['transport', 'Is a part of a car', 'bumper', 'saddle', 'wheel tire tyre engine bumper headlight mirror seatbelt horn brake clutch dashboard windscreen windshield bonnet hood trunk boot exhaust wiper'],

  ['play', 'Is a game played on a board', 'chess', 'cricket', 'chess ludo carrom checkers draughts backgammon'],
  ['play', 'Is something you would see at a cricket match', 'wicket', 'goalpost', 'bat ball wicket stump bail umpire bowler batter batsman scoreboard pitch boundary pad helmet glove fielder'],
  ['play', 'Is a craft done with thread or yarn', 'knitting', 'painting', 'knitting crochet embroidery sewing weaving quilting stitching'],
  ['play', 'Is a style of dance', 'ballet', 'opera', 'ballet salsa tango waltz bhangra disco hiphop tapdance breakdance kathak foxtrot samba flamenco'],
];
Object.assign(irregular, { mouse: 'mice', calf: 'calves', foot: 'feet' });
for (const [family, label, inside, outside, words] of moreTopics) {
  const members = new Set(words.split(' ').flatMap((word) => [word, plural(word)]));
  add('topic:' + family, label, (word) => members.has(word), inside, outside);
}

export const isTopic = (family) => family.startsWith('topic:');

export const DECK = rules;

export function judgeOptions(rule, random) {
  const others = shuffled(DECK.filter((entry) => entry !== rule), random);
  // Prefer distractors consistent with both starter examples. Testing fresh words then helps.
  const topic = isTopic(rule.family);
  const ranked = others.map((entry) => ({
    entry,
    distance: Number(!entry.check(rule.inside)) + Number(entry.check(rule.outside)),
    differentStyle: Number(isTopic(entry.family) !== topic),
  })).sort((a, b) => a.distance - b.distance || a.differentStyle - b.differentStyle);
  return shuffled([rule, ...ranked.slice(0, 3).map(({ entry }) => entry)], random);
}
