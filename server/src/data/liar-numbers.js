// The Liar's Numbers deck. Server-only. Add new groups at the end so room history indexes stay valid.
// Each pair uses one unit and shared bounds. Pair questions whose everyday answers naturally overlap.
export const QUESTIONS = [];

function add(tag, unit, min, max, contexts, questions) {
  for (const context of contexts) {
    const [q, decoy] = questions(context);
    QUESTIONS.push({ q, decoy, unit, min, max, tag });
  }
}

add('chai', '', 0, 12,
  [['chai', 'coffee'], ['green tea', 'herbal tea'], ['lassi', 'milk'], ['water', 'nimbu pani'], ['juice', 'fizzy drink']],
  ([a, b]) => [`How many servings of ${a} would you have on a hot day?`, `How many servings of ${b} would you have on a hot day?`]);

add('chai', 'minutes', 0, 60,
  ['a cup of doodh patti', 'a mug of green tea', 'a cold coffee', 'a glass of lassi', 'a glass of sugarcane juice'],
  (x) => [`How many minutes would you take to finish ${x} at home?`, `How many minutes would you wait in line to buy ${x}?`]);

add('desi food', '', 0, 16,
  [['rotis', 'slices of toast'], ['small samosas', 'pakoras'], ['seekh kebabs', 'chicken wings'], ['jalebis', 'gulab jamuns'], ['chapli kebabs', 'shami kebabs']],
  ([a, b]) => [`How many ${a} would you put out for two hungry guests?`, `How many ${b} would you put out for two hungry guests?`]);

add('desi food', 'minutes', 0, 120,
  ['a plate of biryani', 'a bun kebab and chips', 'a bowl of haleem', 'a plate of nihari', 'a paratha roll'],
  (x) => [`How long would you travel for a really good version of ${x}?`, `How long would you wait for delivery of ${x}?`]);

add('desi food', '', 0, 20,
  [['parathas', 'naan'], ['bhaturas', 'puris'], ['dahi baray', 'mini samosas'], ['momo dumplings', 'small spring rolls'], ['kinnows', 'pears']],
  ([a, b]) => [`How many ${a} would you buy for an afternoon get-together of four?`, `How many ${b} would you buy for an afternoon get-together of four?`]);

add('desi food', 'days', 0, 7,
  [['daal', 'chana'], ['rice', 'roti'], ['achar', 'chutney'], ['yoghurt', 'salad'], ['eggs', 'oats']],
  ([a, b]) => [`In a good week, on how many days would you eat ${a}?`, `In a good week, on how many days would you eat ${b}?`]);

add('desi food', '', 0, 30,
  ['a small falooda stall', 'a tiny gol gappay stall', 'a kulfi cart', 'a fresh juice stand', 'a chip shop'],
  (x) => [`How many items would you put on the menu at ${x}?`, `How many things on display would make you stop at ${x}?`]);

add('desi food', 'minutes', 0, 180,
  ['Sunday halwa puri', 'a homemade karahi dinner', 'a picnic lunch', 'a family barbecue', 'a sehri meal'],
  (x) => [`How many minutes would you set aside to eat ${x} together?`, `How many minutes would you spend shopping for ${x}?`]);

add('work', 'minutes', 0, 120,
  ['a Monday team check-in', 'a one-to-one with a manager', 'a design review', 'a Friday wrap-up', 'a project kickoff'],
  (x) => [`How many minutes would you book for ${x}?`, `How many minutes would you spend writing a short recap of ${x}?`]);

add('work', '', 0, 30,
  ['a team lunch', 'an office birthday', 'a welcome breakfast', 'a games afternoon at work', 'an end-of-year tea'],
  (x) => [`How many people would make ${x} feel lively?`, `How many servings of snacks would you bring to ${x}?`]);

add('work', '', 0, 20,
  [['notebooks', 'pens'], ['sticky note pads', 'highlighters'], ['charging cables', 'adapters'], ['coffee mugs', 'water bottles'], ['spare folders', 'binder clips']],
  ([a, b]) => [`How many spare ${a} would you keep for a small team?`, `How many spare ${b} would you keep for a small team?`]);

add('work', 'hours', 0, 12,
  ['a first day in a new job', 'a release day', 'a day at a conference', 'a day working from a café', 'a day preparing for a presentation'],
  (x) => [`During ${x}, how many hours would you want with notifications muted?`, `During ${x}, how many hours would you want to work with someone else?`]);

add('work', 'minutes', 0, 90,
  ['email', 'a shared team chat', 'a project board', 'a shared calendar', 'a shared drive'],
  (x) => [`How many minutes a day would you set aside to catch up on ${x}?`, `How many minutes would you spend helping a new coworker learn to use ${x}?`]);

add('work', '', 0, 20,
  [['browser tabs', 'open documents'], ['team channels', 'group chats'], ['draft emails', 'unread messages'], ['desk stickers', 'desk photos'], ['meeting reminders', 'calendar alerts']],
  ([a, b]) => [`How many ${a} could you have before it felt cluttered?`, `How many ${b} could you have before it felt cluttered?`]);

add('work', 'minutes', 0, 120,
  ['onboarding a teammate', 'troubleshooting a video call', 'planning a team outing', 'choosing a team mascot', 'sorting out a shared spreadsheet'],
  (x) => [`How many minutes would you spend preparing for ${x}?`, `How many minutes would you ask a colleague to set aside for ${x}?`]);

add('work', '', 0, 15,
  ['a small team project', 'a shared office bookshelf', 'a team playlist', 'a staff newsletter', 'a lunch club'],
  (x) => [`How many people would you ask to help put together ${x}?`, `How many suggestions would you collect before starting ${x}?`]);

add('cricket', '', 0, 12,
  ['a work cricket club', 'a street cricket team', 'a school reunion team', 'a family tape-ball team', 'a neighbourhood evening team'],
  (x) => [`How many friends would you ask to join ${x}?`, `How many evenings a month would you play with ${x}?`]);

add('cricket', 'minutes', 0, 120,
  ['a tape-ball match', 'a cricket practice', 'an office badminton match', 'a five-a-side football game', 'a table tennis evening'],
  (x) => [`How long would you travel to play in ${x}?`, `How long would you watch ${x} if your friends were playing?`]);

add('cricket', '', 0, 30,
  [['cricket highlights', 'commentary clips'], ['football recaps', 'goal compilations'], ['PSL clips', 'player interviews'], ['fielding videos', 'batting tutorials'], ['bowling clips', 'funny sports clips']],
  ([a, b]) => [`How many ${a} would you happily watch in one sitting?`, `How many ${b} would you happily watch in one sitting?`]);

add('cricket', '', 0, 24,
  ['a PSL watch party', 'a rainy-day cricket watch party', 'a highlights night', 'a sports quiz', 'an afternoon watching the big match'],
  (x) => [`How many chairs would you set out for ${x}?`, `How many small bags of crisps would you buy for ${x}?`]);

add('travel', 'minutes', 0, 180,
  ['a crowded evening bazaar', 'a long bridge', 'a toll plaza', 'a busy roundabout', 'a level crossing'],
  (x) => [`How many extra minutes would you drive to go around ${x}?`, `How many minutes would you wait in traffic near ${x} before rerouting?`]);

add('travel', 'minutes', 0, 180,
  ['a rickshaw ride', 'a city bus ride', 'a metro ride', 'a carpool', 'a bike ride'],
  (x) => [`How many minutes would you allow for ${x} to meet a friend across town?`, `How many minutes would you allow for ${x} to get to an appointment across town?`]);

add('travel', 'kilometres', 0, 50,
  ['buy fresh naan', 'meet a friend for chai', 'take a short evening walk in a park', 'pick up a favourite dessert', 'try a new breakfast place'],
  (x) => [`On a free day, how far would you go to ${x}?`, `On a busy day, how far would you go out of your way to ${x}?`]);

add('travel', '', 0, 20,
  ['a day trip to the hills', 'a drive to the coast', 'a trip to visit cousins', 'a drive to a big wedding', 'a weekend road trip with coworkers'],
  (x) => [`How many breaks would you plan for ${x}?`, `How many places would you aim to see during ${x}?`]);

add('travel', 'minutes', 0, 120,
  ['a train station', 'an intercity bus terminal', 'a ferry dock', 'a coach stop', 'an airport departures entrance'],
  (x) => [`How many minutes early would you arrive at ${x} when travelling with friends?`, `How many minutes early would you get to ${x} to see someone off?`]);

add('travel', '', 0, 30,
  ['a walk around Lahore', 'a seaside trip in Karachi', 'an afternoon in Islamabad', 'a morning in Peshawar', 'a trip to a hill town'],
  (x) => [`How many photos would you keep from ${x}?`, `How many short videos would you save from ${x}?`]);

add('weddings', 'minutes', 0, 180,
  ['a mehndi', 'a nikah ceremony', 'a wedding reception', 'a valima lunch', 'a dholki'],
  (x) => [`How many minutes would you spend getting ready for ${x}?`, `How many minutes early would you leave to travel to ${x} across town?`]);

add('weddings', '', 0, 40,
  ['an outdoor wedding', 'a small mehndi', 'a family engagement', 'a valima in a garden', 'a cousins’ reunion'],
  (x) => [`How many group photos would you take at ${x}?`, `How many photos from ${x} would you share with relatives?`]);

add('weddings', '', 0, 20,
  ['a wedding dinner', 'an Eid buffet', 'a big birthday lunch', 'a family brunch', 'an office potluck'],
  (x) => [`How many savoury dishes would you offer at ${x}?`, `How many dishes in total would you try at ${x}?`]);

add('weddings', 'hours', 0, 10,
  ['a dholki at a friend’s house', 'a wedding reception for a coworker', 'a cousin’s mehndi', 'a neighbour’s valima', 'a small engagement dinner'],
  (x) => [`How many hours would you expect to spend at ${x}?`, `How many hours would you be willing to travel to attend ${x}?`]);

add('ramadan', '', 0, 16,
  [['dates', 'figs'], ['fruit chaat bowls', 'yoghurt cups'], ['lemonade glasses', 'lassi glasses'], ['pakoras', 'mini cutlets'], ['roti pieces', 'naan pieces']],
  ([a, b]) => [`How many ${a} would you put on a small iftar table for friends?`, `How many ${b} would you put on a small iftar table for friends?`]);

add('ramadan', 'minutes', 0, 120,
  ['hosting an iftar', 'going to an iftar with friends', 'a family sehri', 'meal prep for the first fast', 'Eid breakfast'],
  (x) => [`How long would you set aside to get ready for ${x}?`, `How long would you spend buying groceries for ${x}?`]);

add('ramadan', 'days', 0, 30,
  [['make a jug of Rooh Afza', 'slice up fruit to share'], ['visit a night market', 'go for an evening stroll'], ['bring food to a neighbour', 'take dessert to a friend'], ['try a new pakora recipe', 'try a different fruit chaat'], ['have a quick sehri', 'set out an iftar plate in advance']],
  ([a, b]) => [`Over a whole Ramadan, on how many days would you want to ${a}?`, `Over a whole Ramadan, on how many days would you want to ${b}?`]);

add('ramadan', '', 0, 25,
  ['an Eid tea', 'the first iftar of Ramadan', 'a family iftar', 'a neighbourhood iftar', 'a post-iftar chai gathering'],
  (x) => [`How many guests would you invite to ${x}?`, `How many cups would you have ready for ${x}?`]);

add('load-shedding', '', 0, 12,
  [['torches', 'power banks'], ['battery fans', 'rechargeable lanterns'], ['charged phones', 'battery lamps'], ['candle holders', 'spare batteries'], ['USB lights', 'charging cables']],
  ([a, b]) => [`How many ${a} would you keep handy for load-shedding?`, `How many ${b} would you keep handy for load-shedding?`]);

add('load-shedding', 'minutes', 0, 180,
  ['a spreadsheet', 'a meal plan', 'an online form', 'a video call', 'a game with friends'],
  (x) => [`If the power went out during ${x}, how long would you wait before moving somewhere else?`, `If the internet went out during ${x}, how long would you wait before trying mobile data?`]);

add('load-shedding', 'hours', 0, 24,
  ['a rechargeable desk fan', 'an emergency lantern', 'a pocket power bank', 'a small backup battery for Wi-Fi', 'a camping light'],
  (x) => [`How many hours of run time would you look for in ${x}?`, `How many hours would you expect to use ${x} during a long power cut?`]);

add('home', 'minutes', 0, 120,
  ['unexpected guests', 'a friend coming for chai', 'a cousin staying the night', 'a weekend book club', 'an evening of board games'],
  (x) => [`How many minutes would you spend tidying up for ${x}?`, `How many minutes would you spend preparing snacks for ${x}?`]);

add('home', '', 0, 20,
  [['mugs', 'glasses'], ['throw pillows', 'cushions'], ['bath towels', 'hand towels'], ['storage baskets', 'shoe boxes'], ['placemats', 'coasters']],
  ([a, b]) => [`How many ${a} would you keep in a small flat shared by two people?`, `How many ${b} would you keep in a small flat shared by two people?`]);

add('home', 'days', 0, 30,
  [['sweeping the balcony', 'wiping the windowsills'], ['rearranging a shelf', 'sorting a drawer'], ['washing bed linen', 'washing the bath towels'], ['watering a houseplant', 'dusting a bookshelf'], ['checking the spice cupboard', 'checking the freezer']],
  ([a, b]) => [`How many days would you usually go between jobs like ${a}?`, `How many days would you usually go between jobs like ${b}?`]);

add('home', 'minutes', 0, 180,
  ['assembling a small shelf', 'repotting houseplants', 'decluttering a cupboard', 'putting up wall decorations', 'rearranging a room'],
  (x) => [`How many minutes would you enjoy spending on ${x}?`, `How many minutes would you spend helping a friend with ${x}?`]);

add('home', '', 0, 20,
  ['a bedside table', 'a work desk at home', 'a coffee table', 'a kitchen counter', 'a bathroom shelf'],
  (x) => [`How many things could you leave on ${x} before it felt cluttered?`, `How many things would you expect to move when wiping down ${x}?`]);

add('weekends', 'hours', 0, 24,
  ['on a rainy Saturday', 'after a long work week', 'during a quiet long weekend', 'on a Sunday with no plans', 'on the first day of a staycation'],
  (x) => [`How many hours would you like to spend reading or watching TV ${x}?`, `How many hours would you like to spend sleeping in or napping ${x}?`]);

add('weekends', 'minutes', 0, 180,
  ['a morning at a bookstore', 'an afternoon at a museum', 'a visit to a craft fair', 'a stroll around a flea market', 'a trip to a plant nursery'],
  (x) => [`How many minutes would you comfortably spend on ${x}?`, `How many minutes would you travel for ${x}?`]);

add('weekends', '', 0, 15,
  [['activities', 'places to eat'], ['bookshops', 'cafés'], ['parks', 'markets'], ['new foods to try', 'people to visit'], ['things to photograph', 'errands']],
  ([a, b]) => [`On a Saturday out, how many ${a} would you put on your list?`, `On a Saturday out, how many ${b} would you put on your list?`]);

add('weekends', 'minutes', 0, 120,
  ['a picnic in the park', 'a morning on a rooftop', 'an afternoon at the beach', 'a barbecue in a garden', 'a walk by a lake'],
  (x) => [`How many minutes of sunshine would you enjoy during ${x}?`, `How many minutes would you want in the shade during ${x}?`]);

add('weather', 'minutes', 0, 120,
  ['a monsoon shower', 'a dusty wind', 'a patch of thick fog', 'a sudden heatwave', 'a chilly morning'],
  (x) => [`How long would you postpone a walk because of ${x}?`, `How long would you postpone a grocery run because of ${x}?`]);

add('weather', '°C', 0, 45,
  [['working at a computer', 'reading indoors'], ['a nap', 'watching a film'], ['cooking with friends', 'eating with friends'], ['a walk outside', 'a picnic outside'], ['a badminton game', 'a gentle bike ride']],
  ([a, b]) => [`What temperature in Celsius feels ideal for ${a}?`, `What temperature in Celsius feels ideal for ${b}?`]);

add('weather', '', 0, 20,
  ['a very rainy day', 'a week of humid weather', 'a cold weekend', 'a hot day with no breeze', 'a windy evening'],
  (x) => [`How many drinks would you have at home on ${x}?`, `How many snack breaks would you take on ${x}?`]);

add('travel', 'nights', 0, 30,
  ['Murree', 'Hunza', 'Lahore', 'Karachi', 'Islamabad'],
  (x) => [`How many nights would make an ideal holiday in ${x}?`, `How many nights would you book if you were visiting friends in ${x}?`]);

add('travel', '', 0, 25,
  ['a cottage in the hills', 'a borrowed beach hut', 'a hotel room for a weekend', 'a tent for a night', 'a guest room with friends'],
  (x) => [`How many small things would you take to feel at home in ${x}?`, `How many things would you expect to unpack right away in ${x}?`]);

add('travel', 'hours', 0, 18,
  ['a good lake view', 'a quiet beach', 'a famous food street', 'a scenic train ride', 'a mountain sunrise'],
  (x) => [`How many hours would you travel to see ${x} on a weekend?`, `How many hours would you spend on a guided outing to see ${x}?`]);

add('phone', 'hours', 0, 24,
  [['on your phone', 'on a laptop'], ['listening to audio', 'watching short videos'], ['looking at screens', 'with your phone out of reach'], ['messaging people', 'talking to people in person'], ['using apps for fun', 'watching television']],
  ([a, b]) => [`How many hours would you typically spend ${a} on a free day?`, `How many hours would you typically spend ${b} on a free day?`]);

add('phone', '', 0, 40,
  [['apps', 'widgets'], ['friends’ chats', 'family chats'], ['downloaded podcasts', 'downloaded playlists'], ['weather alerts', 'news alerts'], ['selfies', 'photos of your lunch']],
  ([a, b]) => [`How many ${a} would you want easy access to on your phone?`, `How many ${b} would you want easy access to on your phone?`]);

add('phone', 'minutes', 0, 120,
  ['a shopping app', 'a food delivery app', 'a video app', 'a game app', 'a messaging app'],
  (x) => [`How many minutes would you give yourself to explore ${x} for the first time?`, `How many minutes would you spend helping someone set up ${x}?`]);

add('kitchen', '', 0, 24,
  [['ingredients', 'dirty dishes'], ['spice jars', 'sauce bottles'], ['bowls', 'plates'], ['food containers', 'small jars'], ['cookie cutters', 'silicone moulds']],
  ([a, b]) => [`How many ${a} would make a kitchen counter look crowded?`, `How many ${b} would make a kitchen counter look crowded?`]);

add('kitchen', 'minutes', 0, 180,
  ['a bowl of soup', 'stuffed parathas', 'a tray of biscuits', 'a fruit salad', 'a vegetable pulao'],
  (x) => [`How many minutes would you spend making ${x} as a treat?`, `How many minutes would you spend showing a friend how to make ${x}?`]);

add('kitchen', 'days', 0, 31,
  [['a mango dessert', 'a banana dessert'], ['a spicy noodle dish', 'a spicy rice dish'], ['a grilled sandwich', 'a baked potato'], ['a bowl of pasta', 'a bowl of soup'], ['a fresh fruit shake', 'a cold coffee']],
  ([a, b]) => [`On how many days in a month would you enjoy having ${a}?`, `On how many days in a month would you enjoy having ${b}?`]);

add('kitchen', '', 0, 15,
  ['a sandwich', 'a bowl of noodles', 'a small pizza', 'a baked potato', 'a bowl of yoghurt'],
  (x) => [`How many toppings would you put on ${x}?`, `How many topping choices would you want when ordering ${x}?`]);

add('shopping', 'minutes', 0, 180,
  ['a new backpack', 'a gift for a colleague', 'a set of headphones', 'a birthday cake', 'a new pair of trainers'],
  (x) => [`How many minutes would you spend comparing options online for ${x}?`, `How many minutes would you spend looking around the shops for ${x}?`]);

add('shopping', '', 0, 24,
  ['a local bookshop', 'a stationery shop', 'a bakery', 'a flower stall', 'a second-hand shop'],
  (x) => [`How many things would you browse at ${x} before settling on one?`, `How many things would you look at again before leaving ${x} empty-handed?`]);

add('shopping', '%', 0, 100,
  ['a jacket you like', 'a game on your wish list', 'a pair of shoes you want', 'a nice desk lamp', 'a cookbook you’ve been eyeing'],
  (x) => [`What percent discount would make you buy ${x} today?`, `What percent would you want to save by waiting a month to buy ${x}?`]);

add('shopping', 'rupees', 0, 10000,
  [['two takeaway drinks', 'two bakery snacks'], ['a small bunch of flowers', 'a box of chocolates'], ['a greeting card and some wrapping paper', 'a notebook and a pen'], ['a simple lunch for one', 'a slice of cake and a drink'], ['a desk plant', 'a reusable lunch box']],
  ([a, b]) => [`In rupees, what would you happily pay for ${a}?`, `In rupees, what would you happily pay for ${b}?`]);

add('games', 'minutes', 0, 180,
  ['a game of carrom', 'a team trivia night', 'a game of Ludo', 'a drawing game', 'a card game with friends'],
  (x) => [`How many minutes would you want ${x} to last?`, `How many minutes would you spend teaching someone ${x}?`]);

add('games', '', 0, 25,
  ['a word game', 'a memory game', 'a simple puzzle game', 'a desktop racing game', 'a rhythm game'],
  (x) => [`How many rounds of ${x} would you play before switching games?`, `How many practice rounds of ${x} would you try before playing for points?`]);

add('games', 'minutes', 0, 120,
  ['a small jigsaw puzzle', 'a tricky riddle', 'a crossword with friends', 'a maze puzzle', 'a brain teaser at work'],
  (x) => [`How long would you keep going on ${x} before asking for a hint?`, `How long would you spend helping a friend with ${x}?`]);

add('games', '', 1, 24,
  [['a living-room game of charades', 'a team drawing game'], ['a friendly Ludo tournament', 'a simple card tournament'], ['a scavenger hunt', 'an escape-room-style game'], ['a carrom evening', 'a table tennis meetup'], ['an online puzzle race', 'a multiplayer word game']],
  ([a, b]) => [`How many people would make ${a} feel just right?`, `How many people would make ${b} feel just right?`]);

add('music', '', 0, 40,
  ['a commute', 'a picnic', 'a study session', 'a family dinner', 'a long queue'],
  (x) => [`How many tracks would you put in a playlist for ${x}?`, `How many tracks would you usually get through during ${x}?`]);

add('music', 'minutes', 0, 180,
  ['a live qawwali set', 'an acoustic gig', 'a drum performance', 'a school choir concert', 'a street musician’s set'],
  (x) => [`How many minutes would you happily listen to ${x}?`, `How many minutes would you stand outside waiting to hear ${x}?`]);

add('music', '', 0, 30,
  ['an upbeat pop song', 'a classic ghazal', 'a favourite TV theme', 'a song from a wedding', 'a catchy ad jingle'],
  (x) => [`How many times could you hear ${x} in a day before getting tired of it?`, `How many times would you replay ${x} to learn the words?`]);

add('entertainment', '', 0, 15,
  [['short comedy episodes', 'short cooking videos'], ['movie trailers', 'music videos'], ['craft tutorials', 'travel clips'], ['nature clips', 'animal videos'], ['cartoon episodes', 'game show clips']],
  ([a, b]) => [`How many ${a} would you watch to unwind after dinner?`, `How many ${b} would you watch to unwind after dinner?`]);

add('entertainment', 'minutes', 0, 180,
  ['a mystery film', 'a family comedy', 'a travel documentary', 'an animated film', 'a film about cricket'],
  (x) => [`How many minutes would you give ${x} before deciding whether to finish it?`, `How many minutes would you wait for ${x} to start before doing something else?`]);

add('entertainment', 'hours', 0, 16,
  ['a detective novel', 'a funny comic collection', 'a book of travel stories', 'a book of folk tales', 'a short sci-fi novel'],
  (x) => [`How many hours in a weekend would you spend reading ${x}?`, `How many hours in a weekend would you listen to an audiobook of ${x}?`]);

add('outdoors', 'kilometres', 0, 40,
  ['near a lake', 'along the coast', 'on a quiet city street', 'near a hill station', 'through a large park'],
  (x) => [`On a pleasant afternoon, how far would you walk ${x}?`, `On a busy morning, how far would you walk ${x} for some fresh air?`]);

add('outdoors', 'minutes', 0, 180,
  [['stretching', 'taking an easy walk'], ['jump rope', 'dancing'], ['badminton', 'table tennis'], ['cycling', 'skating'], ['swimming', 'playing catch']],
  ([a, b]) => [`How many minutes of ${a} sounds fun on a free afternoon?`, `How many minutes of ${b} sounds fun on a free afternoon?`]);

add('outdoors', '', 0, 20,
  ['a park picnic', 'a short hike', 'a riverside lunch', 'a morning of birdwatching', 'a night of stargazing'],
  (x) => [`How many friends would you invite on ${x}?`, `How many snacks would you pack for ${x}?`]);

add('routines', 'minutes', 0, 180,
  ['a weekday breakfast', 'a quick shower', 'a morning stretch', 'a walk after dinner', 'a break away from your desk'],
  (x) => [`How many minutes would you set aside for ${x} on a busy day?`, `How many minutes would you set aside for ${x} on a relaxed day?`]);

add('routines', 'hours', 0, 24,
  ['before an early meeting', 'after a late dinner', 'on the first night of a holiday', 'on Friday night', 'after a busy family gathering'],
  (x) => [`How many hours of sleep would you aim for ${x}?`, `How many hours would you be happy to go without checking your phone ${x}?`]);

add('routines', '', 0, 30,
  ['a short morning at work', 'a busy afternoon at home', 'a free Sunday', 'a quiet weekday evening', 'a Friday afternoon'],
  (x) => [`How many small chores would you plan for ${x}?`, `How many short breaks would you plan for ${x}?`]);

add('routines', 'days', 0, 31,
  [['a packed lunch', 'a homemade breakfast'], ['a short walk', 'a few stretches'], ['a handwritten list', 'a phone reminder'], ['a zero-alarm morning', 'a slow breakfast'], ['a phone-free meal', 'a short reading break']],
  ([a, b]) => [`In a good month, on how many days would you make time for ${a}?`, `In a good month, on how many days would you make time for ${b}?`]);

add('friends', '', 0, 30,
  ['a homemade pizza evening', 'a tea tasting', 'a waffle breakfast', 'a pasta potluck', 'a cake-decorating afternoon'],
  (x) => [`How many people would you invite to ${x} at your place?`, `How many servings would you bring to ${x} if a friend was hosting?`]);

add('friends', 'days', 0, 60,
  ['a casual dinner', 'a game night', 'a group hike', 'a weekend lunch', 'an evening of karaoke'],
  (x) => [`How many days ahead would you invite friends to ${x}?`, `How many days’ notice would you want before joining friends for ${x}?`]);

add('friends', 'minutes', 0, 120,
  ['a coffee catch-up', 'a group video call', 'a walk with a friend', 'a lunch break with coworkers', 'a phone call with a cousin'],
  (x) => [`How many minutes would you have free for ${x} on a weekday?`, `How many minutes would you find time for ${x} on a weekend?`]);

add('friends', '', 0, 20,
  [['movies', 'shows'], ['recipes', 'restaurants'], ['hiking spots', 'picnic spots'], ['cafés', 'bakeries'], ['playlists', 'podcasts']],
  ([a, b]) => [`How many ${a} would you suggest when a friend asks for ideas?`, `How many ${b} would you want a friend to suggest when you ask for ideas?`]);

add('making things', 'minutes', 0, 180,
  ['making a paper kite', 'doodling a greeting card', 'decorating a notebook', 'making a bead bracelet', 'painting a small plant pot'],
  (x) => [`How many minutes would you enjoy spending on ${x} by yourself?`, `How many minutes would you spend showing a friend the basics of ${x}?`]);

add('making things', '', 0, 24,
  ['a bookmark', 'a handmade card', 'a paper lantern', 'a painted mug', 'a tote bag'],
  (x) => [`How many colours would you use to decorate ${x}?`, `How many little decorations would you put on ${x}?`]);

add('learning', 'minutes', 0, 120,
  ['simple origami', 'a new board game', 'a few chords on a guitar', 'basic photo editing', 'a few words in a new language'],
  (x) => [`How long would you spend on a first lesson in ${x}?`, `How long would you spend practising ${x} before taking a break?`]);

add('learning', '', 0, 20,
  ['a shortcut on your keyboard', 'a line in a poem', 'a tricky dance move', 'a new word in another language', 'a new way to fold a paper plane'],
  (x) => [`How many attempts would you give yourself to learn ${x}?`, `How many times would you show a friend ${x} if they wanted to learn it?`]);

add('occasions', '', 0, 30,
  [['cushions', 'floor mats'], ['paper lanterns', 'balloons'], ['small candles', 'little bouquets'], ['string lights', 'paper decorations'], ['serving bowls', 'trays']],
  ([a, b]) => [`How many ${a} would you use for a small garden gathering?`, `How many ${b} would you use for a small garden gathering?`]);

add('occasions', 'hours', 0, 12,
  ['a rooftop dinner', 'an Eid open house', 'a reunion picnic', 'a birthday board-game night', 'a neighbour’s garden party'],
  (x) => [`How many hours would you keep free to attend ${x}?`, `How many hours would you spend helping set up ${x}?`]);

add('occasions', '', 0, 35,
  ['a craft table at a party', 'a dessert table at a party', 'a tea station at a party', 'a games table at a party', 'a photo corner at a party'],
  (x) => [`How many items would you set out at ${x}?`, `How many people could gather around ${x} before it felt crowded?`]);

add('imagined', 'days', 0, 30,
  ['someone to water your plants', 'a home library with unlimited books', 'a bicycle whenever you wanted one', 'a personal chai maker', 'a quiet room all to yourself'],
  (x) => [`If you could have ${x} for free, on how many days this month would you make use of the offer?`, `If you could have ${x} for free, how many days would you try the offer before deciding whether to keep it?`]);

add('imagined', '', 0, 20,
  [['pens', 'notebooks'], ['biscuits', 'tea bags'], ['board games', 'comic books'], ['umbrellas', 'raincoats'], ['small plant pots', 'packets of seeds']],
  ([a, b]) => [`If a shop gave away ${a} for a day, how many would you take for yourself or friends?`, `If a shop gave away ${b} for a day, how many would you take for yourself or friends?`]);
