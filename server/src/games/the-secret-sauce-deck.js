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

// Jan 1, 2027: more rules, appended for the same reason.
// Word rules
for (const [part, inside] of [['ai', 'rain'], ['ea', 'bread'], ['ck', 'duck'], ['ll', 'yellow'], ['st', 'castle'], ['art', 'party'], ['age', 'village'], ['and', 'sandwich']]) {
  add('hidden', `Contains “${part}”`, (word) => word.includes(part), inside, 'onion');
}
for (const [suffix, inside] of [['ake', 'snake'], ['ight', 'night'], ['ain', 'train'], ['ock', 'clock'], ['et', 'carpet']]) {
  add('suffix', `Ends with “${suffix}”`, (word) => word.endsWith(suffix), inside, 'tomato');
}
add('vowels', 'Has at least three different vowels (A, E, I, O, U)', (w) => new Set(vowels(w)).size >= 3, 'dinosaur', 'banana');
add('vowels', 'Has vowels and consonants taking turns all the way (Y counts as a consonant)', (w) => w.length > 1 && !/[aeiou]{2}|[^aeiou]{2}/.test(w), 'tomato', 'carrot');
add('vowels', 'Has A and E in it', (w) => w.includes('a') && w.includes('e'), 'table', 'chair');
add('pattern', 'Has a vowel as its second letter (A, E, I, O, U)', (w) => /^.[aeiou]/.test(w), 'lemon', 'bread');
add('pattern', 'Starts with a letter from the word “GOAT”', (w) => 'goat'.includes(w[0]), 'tiger', 'lion');
add('pattern', 'Has a first letter that comes later in the alphabet than its last', (w) => w[0] > w.at(-1), 'pizza', 'carrot');
add('length', 'Has five to seven letters', (w) => w.length >= 5 && w.length <= 7, 'orange', 'pineapple');

// Topic rules (plurals count too)
const newestTopics = [
  ['food', 'Is a breakfast food', 'pancake', 'lasagna', 'pancake waffle cereal porridge oatmeal oats toast egg omelette omelet bacon muesli granola croissant bagel paratha yogurt yoghurt halwapuri nihari muffin sausage frenchtoast crepe puri hashbrown cornflakes'],
  ['food', 'Is a South Asian dish', 'biryani', 'burger', 'biryani nihari haleem karahi korma qorma pulao samosa pakora daal dal kebab kabab tikka halwa kheer roti naan paratha chapati chaat raita zarda keema qeema kofta paya paye saag sajji pakoda chana curry tandoori dosa idli vada khichdi'],
  ['food', 'Is a fast food item', 'burger', 'salad', 'burger hamburger cheeseburger pizza fries hotdog nuggets nugget shawarma taco burrito sandwich wrap friedchicken onionrings milkshake kebab wings'],
  ['food', 'Is a dairy product', 'butter', 'bread', 'milk butter cheese yogurt yoghurt cream ghee curd paneer icecream buttermilk custard lassi kefir whey cheddar mozzarella'],
  ['food', 'Is a hot drink', 'coffee', 'lemonade', 'coffee tea chai cocoa hotchocolate espresso latte cappuccino mocha americano macchiato greentea kahwa qehwa cortado flatwhite'],
  ['food', 'Is a vegetable that is green', 'broccoli', 'carrot', 'broccoli spinach lettuce cabbage kale cucumber peas pea okra zucchini courgette celery asparagus beans greenbeans sprouts leek chard arugula artichoke capsicum watercress'],
  ['food', 'Is a food that grows underground', 'potato', 'spinach', 'potato onion garlic carrot turnip ginger radish beet beetroot parsnip yam sweetpotato shallot turmeric swede rutabaga cassava taro peanut radishes'],
  ['food', 'Is a dessert made with milk or cream', 'custard', 'apple', 'custard pudding icecream kheer kulfi rabri rasmalai cheesecake trifle sundae milkshake pannacotta tiramisu gelato mousse firni falooda ricepudding'],
  ['food', 'Is a way of cooking food', 'fry', 'eat', 'fry frying boil boiling bake baking roast roasting grill grilling steam steaming saute toast toasting stew stewing poach poaching barbecue simmer simmering microwave braise smoke'],
  ['food', 'Tastes sour', 'lemon', 'honey', 'lemon lime vinegar tamarind grapefruit yogurt yoghurt pickle cranberry sourdough kimchi sauerkraut rhubarb buttermilk curd amla'],

  ['animals', 'Is an animal with horns or antlers', 'goat', 'horse', 'goat cow bull buffalo deer moose elk reindeer antelope gazelle ram sheep rhino rhinoceros yak ox bison markhor ibex giraffe caribou stag impala kudu oryx wildebeest gnu springbok'],
  ['animals', 'Is an animal with stripes or spots', 'zebra', 'elephant', 'zebra tiger leopard cheetah giraffe jaguar dalmatian ladybug ladybird bee wasp hyena skunk raccoon clownfish okapi chipmunk badger ocelot hornet bumblebee lynx serval tapir'],
  ['animals', 'Is an animal that lives in the sea', 'octopus', 'camel', 'octopus whale shark dolphin squid jellyfish seahorse starfish crab lobster tuna stingray orca seal walrus eel clam oyster swordfish cod porpoise shrimp prawn turtle sardine mackerel narwhal urchin seaurchin cuttlefish mussel scallop coral sealion clownfish pufferfish barracuda herring manatee dugong'],
  ['animals', 'Is an animal that is mostly awake at night', 'owl', 'pigeon', 'owl bat hedgehog badger raccoon moth firefly possum opossum hamster aardvark fox skunk porcupine cockroach bushbaby cricket tarsier'],
  ['animals', 'Is an animal found in hot deserts', 'camel', 'penguin', 'camel scorpion lizard snake meerkat fennec tortoise vulture coyote gecko jerboa dromedary rattlesnake gerbil oryx addax roadrunner'],
  ['animals', 'Is an amphibian', 'frog', 'lizard', 'frog toad newt salamander axolotl tadpole caecilian bullfrog treefrog'],
  ['animals', 'Is a place where an animal lives', 'nest', 'office', 'nest den burrow hive beehive kennel stable barn web cave coop sty pigsty aquarium lair anthill cage zoo sett warren cowshed dovecote lodge'],
  ['animals', 'Is an extinct animal', 'dinosaur', 'elephant', 'dinosaur mammoth dodo tyrannosaurus triceratops stegosaurus velociraptor pterodactyl thylacine quagga trilobite diplodocus brachiosaurus megalodon trex ammonite raptor tyrannosaurusrex sabertooth auroch aurochs mastodon'],
  ['animals', 'Is a part of a bird', 'feather', 'paw', 'feather beak wing claw talon tail crest bill foot feet leg eye breast neck'],
  ['animals', 'Is an arachnid or an insect', 'scorpion', 'snail', 'scorpion spider tarantula tick mite ant bee wasp beetle butterfly moth fly mosquito cricket grasshopper flea ladybug ladybird dragonfly termite cockroach hornet locust louse firefly mantis cicada weevil earwig aphid blackwidow bumblebee gnat bedbug'],

  ['home', 'Is found in a bathroom', 'toothbrush', 'stapler', 'toothbrush toothpaste toilet sink shower bathtub bath soap shampoo conditioner towel mirror tap basin loofah razor toiletpaper comb mouthwash lota bathmat scale sponge cabinet plunger bidet faucet'],
  ['home', 'Is found in a bedroom', 'pillow', 'oven', 'pillow bed blanket mattress wardrobe duvet quilt sheet lamp nightstand alarmclock dresser closet bedsheet teddybear curtain mirror comforter headboard bunkbed cushion'],
  ['home', 'Uses electricity', 'television', 'candle', 'television tv fridge refrigerator computer laptop microwave toaster lamp lightbulb fan heater printer washingmachine dishwasher iron hairdryer blender vacuum phone charger radio speaker airconditioner kettle oven freezer robot doorbell monitor mixer router drill projector dryer bulb light lift elevator tablet camera'],
  ['home', 'Is used to hold a drink', 'mug', 'plate', 'mug cup glass bottle flask thermos teacup jug pitcher goblet tumbler can carton pint sippycup wineglass teapot chalice straw decanter canteen carafe jar'],
  ['home', 'Is jewellery', 'necklace', 'belt', 'necklace ring bracelet earring bangle anklet brooch pendant chain locket tiara crown cufflink choker nosering watch jhumka payal'],
  ['home', 'Is something with buttons', 'remote', 'pillow', 'remote shirt calculator keyboard phone telephone elevator lift coat cardigan blazer controller microwave camera doorbell waistcoat jacket washingmachine radio kurta tv television blouse sherwani gamepad suit'],
  ['home', 'Is something you can sit on', 'bench', 'ladder', 'bench chair sofa couch stool armchair beanbag saddle swing throne floor cushion ottoman settee pew bed recliner seat sofabed rockingchair charpai grass carpet wheelchair rug highchair deckchair'],
  ['home', 'Is sharp', 'needle', 'spoon', 'needle knife razor scissors sword thorn pin axe saw dagger blade nail claw glass tooth teeth cactus spear arrow sharpener hook fang talon chisel scalpel machete tack thumbtack spike fork katana cleaver skewer syringe'],
  ['home', 'Is usually made of paper', 'newspaper', 'bottle', 'newspaper book magazine envelope notebook map poster ticket letter receipt diary dictionary card postcard origami stamp leaflet calendar menu page novel comic money banknote wallpaper tissue napkin notepad certificate kite paperplane confetti paperbag'],
  ['home', 'Is usually round', 'ball', 'book', 'ball wheel coin plate pizza button ring globe moon sun orange marble donut doughnut tyre tire cd planet pea football basketball pancake roti chapati bubble earth cookie biscuit frisbee bangle hoop clock pearl record ladoo drum lollipop melon watermelon burger tennisball cricketball'],
  ['home', 'Is something cold', 'ice', 'fire', 'ice snow icecream fridge freezer refrigerator iceberg popsicle icecube snowman igloo winter glacier snowball antarctica kulfi frost slush snowflake hail sorbet gelato blizzard milkshake icicle arctic gola'],
  ['home', 'Is something very hot', 'lava', 'snow', 'lava fire sun oven volcano flame stove desert magma furnace lightning kettle star candle campfire bonfire boilingwater iron steam ember coal summer tandoor grill toaster heater inferno'],

  ['office', 'Is a school subject', 'maths', 'stapler', 'math maths mathematics science history geography english art music biology chemistry physics urdu literature economics computing french spanish drama pe algebra islamiat religion spelling geometry civics sociology psychology arabic accounting'],
  ['office', 'Is found in a classroom', 'blackboard', 'bathtub', 'blackboard whiteboard desk chair teacher student chalk book pencil pen globe map marker ruler eraser clock bell projector bag schoolbag backpack table poster textbook notebook pupil door window'],
  ['office', 'Works in a hospital', 'nurse', 'pilot', 'nurse doctor surgeon paramedic midwife pharmacist receptionist cleaner dentist radiologist cardiologist anaesthetist anesthesiologist physiotherapist pediatrician paediatrician porter psychiatrist neurologist dermatologist consultant'],
  ['office', 'Wears a uniform at work', 'police', 'author', 'police policeman policewoman policeofficer nurse pilot soldier firefighter fireman chef guard securityguard postman mailman sailor flightattendant steward waiter paramedic referee umpire captain general astronaut conductor officer doctor surgeon admiral'],
  ['office', 'Is used for writing or drawing', 'pencil', 'scissors', 'pencil pen crayon marker chalk highlighter quill brush paintbrush charcoal keyboard typewriter stylus ink paint pastel biro fountainpen feltpen ballpoint'],

  ['people', 'Is a feeling or emotion', 'anger', 'elbow', 'anger angry happy happiness sad sadness joy fear scared surprise surprised love hate jealous jealousy excited excitement nervous lonely loneliness proud pride shame guilt disgust bored boredom calm envy hope grief anxious anxiety confused confusion shy embarrassed embarrassment worry worried lonesome rage relief curious curiosity afraid furious upset gratitude grateful'],
  ['people', 'Is a part of the leg or foot', 'knee', 'elbow', 'knee ankle toe heel thigh calf shin foot feet sole toenail hamstring kneecap arch hip'],
  ['people', 'Is an organ inside the body', 'heart', 'elbow', 'heart lung liver kidney brain stomach bladder intestine pancreas spleen gallbladder appendix gut colon womb uterus oesophagus esophagus'],
  ['people', 'Comes in pairs on the body', 'ear', 'nose', 'ear eye hand foot feet arm leg knee elbow shoulder ankle wrist eyebrow cheek lung kidney thumb heel hip nostril thigh lip palm shin temple armpit calf eyelid'],
  ['people', 'Is a title for royalty', 'prince', 'teacher', 'king queen prince princess emperor empress sultan duke duchess tsar czar pharaoh shah maharaja raja rani nawab monarch shehzada shehzadi kaiser sultana badshah malika'],
  ['people', 'Is a character from fairy tales or legends', 'dragon', 'farmer', 'dragon unicorn mermaid fairy giant witch wizard troll elf goblin ogre princess prince dwarf phoenix ghost vampire werewolf genie cinderella rapunzel pixie gnome jinn centaur cyclops griffin pegasus zombie minotaur monster snowwhite aladdin knight king queen leprechaun merman yeti'],
  ['people', 'Is one of the five senses', 'smell', 'dream', 'sight smell hearing touch taste'],

  ['outdoors', 'Is found at a beach', 'seashell', 'escalator', 'seashell shell sand towel umbrella wave sea ocean crab seagull sunscreen sandcastle bucket spade surfboard lifeguard palm palmtree sun water starfish swimsuit bikini boat rock pebble seaweed deckchair camel volleyball parasol'],
  ['outdoors', 'Is found in a garden', 'rosebush', 'escalator', 'rosebush flower grass tree bush plant rose hedge shed lawn soil worm butterfly bee gnome bench fountain fence hose swing pond leaf snail weed lawnmower shovel rake greenhouse flowerpot bird tulip daisy watering wateringcan birdbath sprinkler ladybug path pot seed vegetable'],
  ['outdoors', 'Is found in a jungle or rainforest', 'monkey', 'iceberg', 'monkey tiger snake parrot vine tree gorilla jaguar toucan frog leopard elephant river orangutan anaconda sloth python mosquito waterfall ape chimpanzee panther macaw spider fern banana crocodile orchid piranha moss bamboo insect'],
  ['outdoors', 'Is a planet or other object in space', 'comet', 'kite', 'comet planet star moon sun asteroid meteor galaxy satellite nebula mercury venus earth mars jupiter saturn uranus neptune pluto blackhole supernova meteorite spacestation rocket milkyway meteoroid quasar constellation titan europa ceres'],
  ['outdoors', 'Is a metal', 'copper', 'plastic', 'copper iron gold silver steel aluminium aluminum tin lead zinc nickel platinum bronze brass mercury titanium chrome chromium cobalt uranium magnesium tungsten lithium sodium calcium potassium manganese palladium'],
  ['outdoors', 'Is a part of a tree or plant', 'leaf', 'paw', 'leaf leaves root branch trunk stem bark twig flower petal seed fruit thorn bud blossom stalk sap pollen bulb acorn bough cone pinecone nut shoot sepal stamen'],

  ['places', 'Is a country in Asia', 'pakistan', 'france', 'pakistan india china japan iran iraq turkey nepal bangladesh srilanka afghanistan indonesia malaysia thailand vietnam korea southkorea northkorea philippines singapore saudiarabia qatar kuwait oman yemen jordan syria lebanon israel palestine uae bahrain bhutan maldives myanmar burma cambodia laos mongolia kazakhstan uzbekistan tajikistan turkmenistan kyrgyzstan russia azerbaijan armenia georgia brunei taiwan cyprus unitedarabemirates timorleste easttimor'],
  ['places', 'Is a country in Europe', 'france', 'brazil', 'france germany spain italy portugal england scotland wales ireland netherlands holland belgium switzerland austria poland sweden norway denmark finland iceland greece turkey russia ukraine romania bulgaria hungary croatia serbia slovakia slovenia albania estonia latvia lithuania luxembourg malta monaco montenegro moldova belarus bosnia macedonia northmacedonia czechia andorra liechtenstein cyprus kosovo uk britain unitedkingdom greatbritain vatican vaticancity sanmarino georgia armenia azerbaijan kazakhstan'],
  ['places', 'Is a city in Pakistan', 'lahore', 'mumbai', 'lahore karachi islamabad rawalpindi peshawar quetta multan faisalabad sialkot gujranwala hyderabad sukkur gujrat bahawalpur sargodha abbottabad murree gilgit skardu mardan swat larkana jhelum sahiwal okara gwadar kasur muzaffarabad mirpur nawabshah kohat bannu chakwal attock jhang sheikhupura mansehra wah khanewal vehari'],
  ['places', 'Is a capital city', 'london', 'karachi', 'london paris rome madrid berlin tokyo beijing islamabad delhi newdelhi cairo moscow ottawa canberra washington washingtondc dhaka kabul tehran baghdad riyadh doha ankara athens lisbon vienna dublin oslo stockholm copenhagen helsinki warsaw prague budapest brussels amsterdam bern nairobi bangkok jakarta manila hanoi seoul singapore kathmandu colombo damascus beirut amman muscat abudhabi havana lima santiago bogota brasilia buenosaires mexicocity wellington edinburgh cardiff belfast kyiv kiev bucharest sofia belgrade zagreb reykjavik tunis algiers rabat tripoli khartoum addisababa accra abuja dakar harare pretoria capetown kampala male thimphu kualalumpur baku tbilisi yerevan tashkent astana bishkek dushanbe ashgabat jerusalem sanaa manama kuwait kuwaitcity caracas quito montevideo lapaz sucre asuncion luanda lusaka maputo bratislava ljubljana tallinn riga vilnius minsk luxembourg monaco valletta nicosia sarajevo skopje tirana podgorica pristina'],
  ['places', 'Is a place where you can buy things', 'supermarket', 'library', 'supermarket shop store market mall bazaar bakery pharmacy bookshop bookstore grocery boutique kiosk butcher florist chemist restaurant cafe canteen stall airport cinema petrolstation gasstation icecreamparlour departmentstore showroom minimart'],
  ['places', 'Is a building for prayer or worship', 'mosque', 'office', 'mosque church temple cathedral synagogue chapel gurdwara mandir masjid abbey monastery shrine pagoda basilica minster kaaba'],
  ['places', 'Is a language', 'urdu', 'pakistan', 'urdu english punjabi pashto sindhi balochi arabic french spanish german italian chinese mandarin japanese korean hindi bengali persian farsi turkish russian portuguese dutch greek latin swahili tamil telugu marathi gujarati polish swedish norwegian danish finnish hebrew vietnamese thai malay indonesian nepali welsh irish hungarian romanian czech ukrainian cantonese saraiki hindko kashmiri brahui tagalog filipino sanskrit icelandic bulgarian serbian croatian somali zulu afrikaans pushto dari kurdish catalan gaelic esperanto'],

  ['transport', 'Is something with wheels', 'skateboard', 'canoe', 'skateboard car bus truck bicycle bike motorcycle motorbike scooter train tram van taxi rickshaw tractor trolley wheelchair pram pushchair stroller suitcase wagon cart wheelbarrow ambulance jeep unicycle tricycle lorry rollerskate plane airplane aeroplane fireengine firetruck bulldozer rollerblade limousine caravan shoppingcart tonga chariot carriage forklift officechair coach pickup'],
  ['transport', 'Is found at an airport', 'runway', 'saddle', 'runway plane airplane aeroplane pilot passport luggage suitcase gate terminal ticket passenger helicopter security trolley escalator lounge boardingpass customs baggage hangar flightattendant taxi controltower visa bag jet immigration scanner'],

  ['play', 'Is an Olympic sport', 'swimming', 'chess', 'swimming athletics gymnastics hockey fieldhockey football soccer boxing wrestling judo taekwondo cycling rowing archery fencing diving tennis badminton volleyball basketball handball golf sailing shooting weightlifting tabletennis surfing skateboarding triathlon equestrian canoeing kayaking rugby climbing breaking skiing snowboarding curling bobsleigh luge iceskating icehockey skating skeleton biathlon javelin marathon hurdles discus sprinting running longjump highjump polevault shotput waterpolo figureskating breakdancing pentathlon decathlon karate baseball softball cricket squash lacrosse'],
  ['play', 'Is a musical instrument you blow into', 'flute', 'violin', 'flute trumpet saxophone clarinet oboe trombone tuba recorder harmonica bagpipe bagpipes whistle bassoon horn frenchhorn bugle cornet piccolo shehnai bansuri panflute kazoo didgeridoo euphonium vuvuzela ocarina conch panpipes melodica'],
  ['play', 'Is a card game', 'poker', 'chess', 'poker snap uno rummy bridge solitaire blackjack rung whist hearts spades gofish oldmaid thulla bluff teenpatti war patience pinochle canasta cribbage cheat speed crazyeights baccarat euchre'],
  ['play', 'Is found at a birthday party', 'balloon', 'stapler', 'balloon cake candle present gift music games game friends friend banner confetti partyhat hat clown pinata cupcake icecream birthdaycake juice pizza guest card streamer magician decoration family samosa crisps chips knife photo'],
  ['play', 'Is a superhero', 'batman', 'mickey', 'batman superman spiderman ironman hulk thor wonderwoman captainamerica flash aquaman blackwidow blackpanther wolverine deadpool antman hawkeye supergirl batgirl robin catwoman captainmarvel greenlantern daredevil cyborg storm drstrange doctorstrange shazam msmarvel starlord groot falcon greenarrow vision cyclops shaktimaan krrish'],
  ['play', 'Is a cartoon character or animated hero', 'shrek', 'einstein', 'shrek spongebob tom jerry mickey minnie donald goofy pikachu doraemon nobita simba elsa anna olaf nemo dory garfield scooby scoobydoo popeye tweety bugs bugsbunny peppa dora pooh tigger bambi dumbo mowgli moana mulan ariel woody buzz homer bart lisa marge pluto daffy naruto goku ben benten bluey patrick squidward donkey fiona minions minion rapunzel cinderella aladdin jasmine belle ash pingu oggy burka mickeymouse donaldduck winniethepooh snoopy peppapig shinchan tarzan pinocchio baloo'],
];
Object.assign(irregular, {
  tooth: 'teeth', leaf: 'leaves', wolf: 'wolves', potato: 'potatoes', elf: 'elves', dwarf: 'dwarves', buffalo: 'buffaloes', volcano: 'volcanoes',
});
for (const [family, label, inside, outside, words] of newestTopics) {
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
