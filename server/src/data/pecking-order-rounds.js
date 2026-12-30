// Pecking Order’s rounds: the source of the D1 table pecking_categories. The Worker never imports this file; after an
// edit run scripts/build-decks.mjs (it writes the migration). The browser gets item names in a shuffled order and
// sees the values only at the reveal. Each category has 5 or more items; a round uses 5 of them, so rounds vary.
//
// Rules for adding a category (test/engine.test.mjs checks the first three):
// - at least 5 items, no duplicate names, values strictly ordered with no ties;
// - clear gaps: years at least 2 apart, other numbers at least 10% apart (or `gap` apart when given);
// - well-known, well-established values only. Leave out anything disputed or that changes often, and say in
//   `note` where a changing value comes from (census, estimate year...).
//
// Fields: prompt (the topic), ends (labels for the top and bottom of the list), dir ('asc': smallest value at
// the top), fmt ('year' | 'num' | 'millions' | 'area'), unit (after the number), cmp (how the lower item compares
// to the one above it, for the "Only 1 of 5 knew…" stat), tags ('pk' for the Pakistan deck).

export const ROUNDS = [];

const OLD_NEW = ['Oldest', 'Newest'];

function add(id, prompt, ends, items, opts = {}) {
  ROUNDS.push({
    id, prompt, ends, items,
    dir: opts.dir || 'asc',
    fmt: opts.fmt || 'num',
    unit: opts.unit || '',
    cmp: opts.cmp || (opts.fmt === 'year' ? 'came after' : 'is bigger than'),
    note: opts.note || '',
    tags: opts.tags || [],
    gap: opts.gap,
  });
}

/** Oldest at the top. */
const years = (id, prompt, items, opts = {}) => add(id, prompt, OLD_NEW, items, { fmt: 'year', ...opts });
const born = (id, prompt, items, opts = {}) =>
  add(id, prompt, ['Born first', 'Born last'], items, { fmt: 'year', cmp: 'was born after', ...opts });
const pk = { tags: ['pk'] };

/* ---------------------------------------------------------------- Tech, apps and brands */

years('apps', 'Websites and apps: launch year', [
  ['Google', 1998], ['Wikipedia', 2001], ['Facebook', 2004], ['Twitter', 2006], ['WhatsApp', 2009],
  ['Snapchat', 2011], ['ChatGPT', 2022],
]);
years('apple', 'Apple products: launch year', [
  ['Macintosh', 1984], ['iMac', 1998], ['iPod', 2001], ['iPhone', 2007], ['iPad', 2010], ['Apple Watch', 2015],
  ['Vision Pro', 2024],
]);
years('web-classics', 'Internet classics: launch year', [
  ['Hotmail', 1996], ['MSN Messenger', 1999], ['LinkedIn', 2003], ['YouTube', 2005], ['Instagram', 2010],
  ['Telegram', 2013],
]);
years('google', 'Google products: launch year', [
  ['Google Search', 1998], ['Gmail', 2004], ['Google Translate', 2006], ['Google Chrome', 2008],
  ['Google Drive', 2012], ['Google Photos', 2015],
]);
years('consoles', 'Game consoles: first release', [
  ['Atari 2600', 1977], ['Game Boy', 1989], ['PlayStation', 1994], ['PlayStation 2', 2000], ['Nintendo Wii', 2006],
  ['PlayStation 4', 2013], ['Nintendo Switch', 2017],
]);
years('phones', 'Famous phones: launch year', [
  ['Motorola DynaTAC (first handheld mobile)', 1983], ['Nokia 3310', 2000], ['Motorola Razr V3', 2004],
  ['iPhone', 2007], ['Samsung Galaxy S', 2010], ['Google Pixel', 2016],
]);
years('windows', 'Windows versions: release year', [
  ['Windows 95', 1995], ['Windows 98', 1998], ['Windows XP', 2001], ['Windows Vista', 2007], ['Windows 7', 2009],
  ['Windows 10', 2015], ['Windows 11', 2021],
]);
years('services', 'Online services: launch year', [
  ['Yahoo!', 1994], ['Netflix', 1997], ['Skype', 2003], ['Spotify', 2008], ['Zoom', 2013], ['Disney+', 2019],
]);
years('tech-cos', 'Tech companies: founding year', [
  ['Nokia', 1865], ['IBM', 1911], ['Samsung', 1938], ['Sony', 1946], ['Intel', 1968], ['Microsoft', 1975],
  ['Google', 1998],
]);
years('phone-makers', 'Phone makers: founding year', [
  ['Motorola', 1928], ['Apple', 1976], ['Huawei', 1987], ['Oppo', 2004], ['Xiaomi', 2010], ['OnePlus', 2013],
]);
years('food-brands', 'Food brands: founding year', [
  ['Cadbury', 1824], ['Heinz', 1869], ["Kellogg's", 1906], ['KitKat', 1935], ["M&M's", 1941], ['Nutella', 1964],
  ['Starbucks', 1971],
]);
years('food-firsts', 'Food and drink: first sold', [
  ['Coca-Cola', 1886], ['Sliced bread', 1928], ['Nescafé instant coffee', 1938], ['Instant noodles', 1958],
  ['Pringles', 1968], ['Red Bull', 1987],
]);
years('fast-food', 'Fast-food chains: founding year', [
  ["McDonald's", 1940], ["Dunkin'", 1950], ['Pizza Hut', 1958], ["Domino's", 1960], ['Subway', 1965],
  ['Starbucks', 1971], ['Five Guys', 1986],
]);
years('car-brands', 'Car brands: founding year', [
  ['Ford', 1903], ['Rolls-Royce', 1906], ['Chevrolet', 1911], ['BMW', 1916], ['Toyota', 1937], ['Honda', 1948],
  ['Lamborghini', 1963], ['Tesla', 2003],
]);
years('car-models', 'Famous cars: launch year', [
  ['Ford Model T', 1908], ['Volkswagen Beetle', 1938], ['Mini', 1959], ['Ford Mustang', 1964],
  ['Toyota Corolla', 1966], ['Honda Civic', 1972], ['Toyota Prius', 1997], ['Tesla Model S', 2012],
]);
years('fashion', 'Fashion brands: founding year', [
  ["Levi's", 1853], ['Chanel', 1910], ['Gucci', 1921], ['H&M', 1947], ['Adidas', 1949], ['Zara', 1975],
]);
years('companies', 'Famous companies: founding year', [
  ['Disney', 1923], ['LEGO', 1932], ['IKEA', 1943], ['Walmart', 1962], ['Amazon', 1994], ['Airbnb', 2008],
]);
years('iphones', 'iPhones: release year', [
  ['iPhone (first)', 2007], ['iPhone 4', 2010], ['iPhone 6', 2014], ['iPhone X', 2017], ['iPhone 12', 2020],
  ['iPhone 15', 2023],
]);
years('code', 'Programming languages: first released', [
  ['Fortran', 1957], ['C', 1972], ['C++', 1985], ['Python', 1991], ['Java', 1995], ['Go', 2009], ['Swift', 2014],
]);
add('data-units', 'Units of digital storage', ['Smallest', 'Largest'], [
  ['Bit', 1, '1 bit'], ['Byte', 8, '8 bits'], ['Kilobyte', 8e3, '1,000 bytes'], ['Megabyte', 8e6, '1,000 KB'],
  ['Gigabyte', 8e9, '1,000 MB'], ['Terabyte', 8e12, '1,000 GB'], ['Petabyte', 8e15, '1,000 TB'],
]);

/* ---------------------------------------------------------------- History, culture, firsts */

years('inventions', 'Everyday inventions', [
  ['Telephone', 1876], ['Light bulb (Edison)', 1879], ['Zip fastener', 1913], ['Ballpoint pen', 1938],
  ['Microwave oven', 1945], ['Velcro', 1955], ['Email', 1971], ['Sticky notes', 1980],
]);
years('communication', 'Ways to talk: first time', [
  ["Gutenberg's printing press", 1440, 'c. 1440'], ["Bell's first phone call", 1876], ["Marconi's radio", 1895],
  ['First TV demonstration', 1926], ['First mobile phone call', 1973], ['First text message (SMS)', 1992],
  ['First tweet', 2006],
]);
years('transport', 'Transport milestones', [
  ['First steam locomotive', 1804], ["Wright brothers' first flight", 1903], ['Ford Model T', 1908],
  ['First jet airliner (Comet)', 1952], ["Japan's bullet train", 1964], ['Concorde enters service', 1976],
]);
years('events', 'World events', [
  ['Titanic sinks', 1912], ['First FIFA World Cup', 1930], ['World War II ends', 1945],
  ['First person on the Moon', 1969], ['Berlin Wall falls', 1989], ['Euro coins and notes arrive', 2002],
  ['COVID-19 declared a pandemic', 2020],
]);
years('space', 'Space firsts', [
  ['Sputnik, first satellite', 1957], ['Yuri Gagarin, first person in space', 1961], ['Moon landing', 1969],
  ['First Space Shuttle launch', 1981], ['Hubble telescope launched', 1990], ['First crew on the ISS', 2000],
  ['James Webb telescope launched', 2021],
]);
years('medicine', 'Medical breakthroughs', [
  ["Jenner's smallpox vaccine", 1796], ['X-rays discovered', 1895], ['Insulin first used', 1922],
  ['Penicillin discovered', 1928], ['DNA double helix', 1953], ['First heart transplant', 1967],
  ['First test-tube baby', 1978],
]);
years('structures', 'Famous structures: completed', [
  ['Great Pyramid of Giza', -2560, 'c. 2560 BC'], ['Colosseum', 80, 'AD 80'], ['Taj Mahal', 1653],
  ['Statue of Liberty', 1886], ['Eiffel Tower', 1889], ['Empire State Building', 1931],
  ['Sydney Opera House', 1973], ['Burj Khalifa', 2010],
]);
years('engineering', 'Engineering landmarks: opened', [
  ['London Underground', 1863], ['Suez Canal', 1869], ['Brooklyn Bridge', 1883], ['Tower Bridge', 1894],
  ['Panama Canal', 1914], ['Sydney Harbour Bridge', 1932], ['Golden Gate Bridge', 1937], ['Channel Tunnel', 1994],
]);
years('attractions', 'Tourist attractions: opened', [
  ['The Louvre (as a museum)', 1793], ['Big Ben (first chimes)', 1859], ['Disneyland', 1955],
  ['Walt Disney World', 1971], ['Disneyland Paris', 1992], ['London Eye', 2000], ['Dubai Mall', 2008],
]);
years('paintings', 'Famous paintings', [
  ['The Birth of Venus', 1485, 'c. 1485'], ['Mona Lisa', 1503, 'c. 1503'],
  ['Girl with a Pearl Earring', 1665, 'c. 1665'], ['The Starry Night', 1889], ['The Scream', 1893],
  ['The Persistence of Memory', 1931], ['Guernica', 1937],
]);
years('books', 'Famous books: published', [
  ['Don Quixote', 1605], ['Pride and Prejudice', 1813], ["Alice's Adventures in Wonderland", 1865],
  ['Dracula', 1897], ['The Hobbit', 1937], ['Nineteen Eighty-Four', 1949], ["Harry Potter and the Philosopher's Stone", 1997],
]);
years('toys', 'Toys: first sold', [
  ['Teddy bear', 1902], ['Monopoly', 1935], ['Play-Doh', 1956], ['Barbie', 1959], ['Uno', 1971],
  ["Rubik's Cube", 1974], ['Tamagotchi', 1996],
]);
years('video-games', 'Video games: release year', [
  ['Pong', 1972], ['Space Invaders', 1978], ['Pac-Man', 1980], ['Super Mario Bros.', 1985],
  ['Pokémon Red and Green', 1996], ['Minecraft (full release)', 2011], ['GTA V', 2013], ['Fortnite', 2017],
]);
years('films', 'Blockbuster films: release year', [
  ['The Wizard of Oz', 1939], ['Star Wars', 1977], ['Jurassic Park', 1993], ['Titanic', 1997],
  ["Harry Potter and the Philosopher's Stone", 2001], ['Avatar', 2009], ['Avengers: Endgame', 2019],
  ['Oppenheimer', 2023],
]);
years('animated', 'Animated films: release year', [
  ['Snow White and the Seven Dwarfs', 1937], ['Cinderella', 1950], ['The Jungle Book', 1967],
  ['The Little Mermaid', 1989], ['Toy Story', 1995], ['Shrek', 2001], ['Frozen', 2013], ['Encanto', 2021],
]);
years('pixar', 'Pixar films: release year', [
  ['Toy Story', 1995], ["A Bug's Life", 1998], ['Monsters, Inc.', 2001], ['Finding Nemo', 2003], ['Cars', 2006],
  ['WALL-E', 2008], ['Inside Out', 2015], ['Coco', 2017],
]);
years('star-wars', 'Star Wars films: release year', [
  ['A New Hope', 1977], ['The Empire Strikes Back', 1980], ['Return of the Jedi', 1983], ['The Phantom Menace', 1999],
  ['Attack of the Clones', 2002], ['Revenge of the Sith', 2005], ['The Force Awakens', 2015],
]);
years('bond', 'James Bond actors: first Bond film', [
  ['Sean Connery', 1962], ['George Lazenby', 1969], ['Roger Moore', 1973], ['Timothy Dalton', 1987],
  ['Pierce Brosnan', 1995], ['Daniel Craig', 2006],
]);
years('bollywood', 'Bollywood films: release year', [
  ['Mughal-e-Azam', 1960], ['Sholay', 1975], ['Dilwale Dulhania Le Jayenge', 1995], ['Kuch Kuch Hota Hai', 1998],
  ['Lagaan', 2001], ['3 Idiots', 2009], ['Dangal', 2016], ['Pathaan', 2023],
]);
years('tv', 'TV shows: first aired', [
  ['Tom and Jerry', 1940], ['The Simpsons', 1989], ['Friends', 1994], ['The Office (US)', 2005],
  ['Breaking Bad', 2008], ['Game of Thrones', 2011], ['Stranger Things', 2016], ['Squid Game', 2021],
]);
years('superheroes', 'Superheroes: first comic', [
  ['Superman', 1938], ['Wonder Woman', 1941], ['Spider-Man', 1962], ['Black Panther', 1966], ['Wolverine', 1974],
  ['Deadpool', 1991],
]);
years('cartoons', 'Cartoon characters: debut', [
  ['Mickey Mouse', 1928], ['Donald Duck', 1934], ['Bugs Bunny', 1940], ['Scooby-Doo', 1969], ['Garfield', 1978],
  ['Pikachu', 1996], ['SpongeBob SquarePants', 1999], ['Peppa Pig', 2004],
]);
years('songs', 'Hit songs: release year', [
  ['Heartbreak Hotel (Elvis)', 1956], ['Imagine (John Lennon)', 1971], ['Bohemian Rhapsody (Queen)', 1975],
  ['Thriller (Michael Jackson)', 1982], ['Smells Like Teen Spirit (Nirvana)', 1991], ['Gangnam Style (PSY)', 2012],
  ['Despacito', 2017],
]);
years('independence', 'Countries: independence year', [
  ['United States', 1776], ['Brazil', 1822], ['Belgium', 1830], ['Norway', 1905], ['Ireland', 1922],
  ['Indonesia', 1945], ['India', 1947], ['Bangladesh', 1971],
]);
years('universities', 'Universities: founded', [
  ['Al-Qarawiyyin (Fez)', 859], ['Oxford', 1096, 'c. 1096'], ['Cambridge', 1209], ['Harvard', 1636], ['MIT', 1861],
  ['Stanford', 1885], ['LUMS (Lahore)', 1984],
]);
years('clubs', 'Football clubs: founded', [
  ['Manchester United', 1878], ['Arsenal', 1886], ['Liverpool', 1892], ['Barcelona', 1899], ['Real Madrid', 1902],
  ['Chelsea', 1905], ['Paris Saint-Germain', 1970], ['Inter Miami', 2018],
]);

/* ---------------------------------------------------------------- Famous people */

born('scientists', 'Scientists', [
  ['Galileo Galilei', 1564], ['Isaac Newton', 1643], ['Charles Darwin', 1809], ['Nikola Tesla', 1856],
  ['Marie Curie', 1867], ['Albert Einstein', 1879], ['Stephen Hawking', 1942],
]);
born('business', 'Business leaders', [
  ['Warren Buffett', 1930], ['Bill Gates', 1955], ['Tim Cook', 1960], ['Jeff Bezos', 1964], ['Elon Musk', 1971],
  ['Mark Zuckerberg', 1984],
]);
born('musicians', 'Musicians', [
  ['Mozart', 1756], ['Beethoven', 1770], ['Elvis Presley', 1935], ['Freddie Mercury', 1946],
  ['Michael Jackson', 1958], ['Beyoncé', 1981], ['Taylor Swift', 1989], ['Billie Eilish', 2001],
]);
born('leaders', 'Leaders in history', [
  ['Julius Caesar', -100, '100 BC'], ['Genghis Khan', 1162, 'c. 1162'], ['Napoleon Bonaparte', 1769],
  ['Abraham Lincoln', 1809], ['Mahatma Gandhi', 1869], ['Nelson Mandela', 1918], ['Queen Elizabeth II', 1926],
  ['Barack Obama', 1961],
]);
born('footballers', 'Footballers', [
  ['Pelé', 1940], ['Diego Maradona', 1960], ['Zinedine Zidane', 1972], ['David Beckham', 1975],
  ['Ronaldinho', 1980], ['Cristiano Ronaldo', 1985], ['Lionel Messi', 1987], ['Kylian Mbappé', 1998],
]);
born('writers', 'Writers', [
  ['William Shakespeare', 1564], ['Jane Austen', 1775], ['Charles Dickens', 1812], ['Mark Twain', 1835],
  ['Agatha Christie', 1890], ['J. R. R. Tolkien', 1892], ['George Orwell', 1903], ['J. K. Rowling', 1965],
]);
born('actors', 'Actors', [
  ['Charlie Chaplin', 1889], ['Marilyn Monroe', 1926], ['Tom Hanks', 1956], ['Tom Cruise', 1962],
  ['Shah Rukh Khan', 1965], ['Will Smith', 1968], ['Leonardo DiCaprio', 1974], ['Zendaya', 1996],
]);
born('cricketers', 'Cricketers', [
  ['Don Bradman', 1908], ['Viv Richards', 1952], ['Brian Lara', 1969], ['Sachin Tendulkar', 1973],
  ['MS Dhoni', 1981], ['AB de Villiers', 1984], ['Virat Kohli', 1988], ['Ben Stokes', 1991],
]);

/* ---------------------------------------------------------------- Food */

add('kcal-100g', 'Calories in 100 g', ['Fewest', 'Most'], [
  ['Cucumber', 15], ['Watermelon', 30], ['Apple', 52], ['Banana', 89], ['Cooked white rice', 130],
  ['White bread', 265], ['Cheddar cheese', 403], ['Butter', 717], ['Olive oil', 884],
], { unit: ' kcal', cmp: 'has more calories than', note: 'Per 100 g, USDA values, rounded.' });
add('kcal-100g-2', 'Calories in 100 g', ['Fewest', 'Most'], [
  ['Tomato', 18], ['Orange', 47], ['Boiled potato', 87], ['Boiled egg', 155], ['White sugar', 387],
  ['Peanuts', 567], ['Coconut oil', 862],
], { unit: ' kcal', cmp: 'has more calories than', note: 'Per 100 g, USDA values, rounded.' });
add('kcal-serving', 'Calories in one serving', ['Fewest', 'Most'], [
  ['Cup of black coffee', 2], ['Whole cucumber', 45], ['Medium apple', 95], ['Can of cola (330 ml)', 139],
  ['Slice of cheese pizza', 285], ['Whole large pepperoni pizza', 2300],
], { unit: ' kcal', cmp: 'has more calories than', note: 'Typical servings, rounded; brands and sizes vary.' });
add('protein', 'Protein in 100 g', ['Least', 'Most'], [
  ['Apple', 0.3], ['Cooked rice', 2.7], ['Milk', 3.4], ['Cooked lentils', 9], ['Egg', 13], ['Cheddar cheese', 25],
  ['Cooked chicken breast', 31],
], { unit: ' g', cmp: 'has more protein than', note: 'Per 100 g, USDA values, rounded.' });
add('fruit-weight', 'Fruit: typical weight', ['Lightest', 'Heaviest'], [
  ['Grape', 5], ['Strawberry', 12], ['Kiwi', 75], ['Apple', 180], ['Mango', 350], ['Pineapple', 1500],
  ['Watermelon', 8000],
], { unit: ' g', cmp: 'is heavier than', note: 'A typical single fruit, rounded.' });
add('scoville', 'Chilli heat (Scoville units)', ['Mildest', 'Hottest'], [
  ['Bell pepper', 0], ['Jalapeño', 5000], ['Cayenne pepper', 40000], ['Habanero', 250000],
  ['Ghost pepper (bhut jolokia)', 1000000], ['Carolina Reaper', 1640000],
], { unit: ' SHU', cmp: 'is hotter than', gap: 1000, note: 'Typical Scoville heat units; single peppers vary.' });

/* ---------------------------------------------------------------- Animals */

add('animal-weight', 'Animals: adult weight', ['Lightest', 'Heaviest'], [
  ['Chicken', 2.5], ['House cat', 4], ['Labrador', 30], ['Lion', 190], ['Horse', 500], ['Giraffe', 1200],
  ['African elephant', 6000], ['Blue whale', 140000],
], { unit: ' kg', cmp: 'is heavier than', note: 'Typical adults, rounded.' });
add('animal-speed', 'Animals: top speed', ['Slowest', 'Fastest'], [
  ['Garden snail', 0.05], ['Tortoise', 0.3], ['Chicken', 14], ['Fastest human sprinter', 45], ['Lion', 80],
  ['Cheetah', 110], ['Peregrine falcon (diving)', 390],
], { unit: ' km/h', cmp: 'is faster than', note: 'Approximate top speeds.' });
add('lifespan', 'Animals: how long they live', ['Shortest', 'Longest'], [
  ['Mayfly (adult)', 0.003, 'about 1 day'], ['Hamster', 2, 'about 2 years'], ['Dog', 12, 'about 12 years'],
  ['Horse', 28, 'about 28 years'], ['Elephant', 65, 'about 65 years'], ['Giant tortoise', 100, '100+ years'],
  ['Bowhead whale', 200, '200+ years'],
], { cmp: 'lives longer than', note: 'Typical lifespans; individuals vary.' });
add('gestation', 'Animals: pregnancy length', ['Shortest', 'Longest'], [
  ['Mouse', 20], ['Cat', 65], ['Lion', 110], ['Human', 280], ['Horse', 340], ['Giraffe', 450],
  ['African elephant', 645],
], { unit: ' days', cmp: 'has a longer pregnancy than', note: 'Typical gestation, rounded.' });
add('wingspan', 'Birds: wingspan', ['Smallest', 'Widest'], [
  ['Hummingbird', 0.1, '10 cm'], ['Sparrow', 0.23, '23 cm'], ['Pigeon', 0.65, '65 cm'], ['Crow', 0.95, '95 cm'],
  ['Bald eagle', 2, '2 m'], ['Wandering albatross', 3.1, '3.1 m'],
], { cmp: 'has wider wings than', note: 'Typical adult wingspans.' });
add('bird-weight', 'Birds: adult weight', ['Lightest', 'Heaviest'], [
  ['Hummingbird', 3, '3 g'], ['Sparrow', 30, '30 g'], ['Pigeon', 350, '350 g'], ['Chicken', 2500, '2.5 kg'],
  ['Bald eagle', 4500, '4.5 kg'], ['Emperor penguin', 30000, '30 kg'], ['Ostrich', 120000, '120 kg'],
], { cmp: 'is heavier than', note: 'Typical adults, rounded.' });
add('eggs', 'Eggs: weight', ['Lightest', 'Heaviest'], [
  ['Hummingbird egg', 0.5], ['Quail egg', 10], ['Chicken egg', 58], ['Duck egg', 70], ['Goose egg', 145],
  ['Emu egg', 600], ['Ostrich egg', 1400],
], { unit: ' g', cmp: 'is heavier than', note: 'Typical egg weights, rounded.' });
add('dogs', 'Dog breeds: adult weight', ['Lightest', 'Heaviest'], [
  ['Chihuahua', 2], ['Pug', 7], ['Beagle', 11], ['Border Collie', 18], ['Labrador', 32], ['Great Dane', 65],
], { unit: ' kg', cmp: 'is heavier than', note: 'Typical adult weights, rounded.' });
add('sea', 'Sea creatures: length', ['Shortest', 'Longest'], [
  ['Clownfish', 0.1, '10 cm'], ['Green sea turtle', 1, '1 m'], ['Bottlenose dolphin', 3, '3 m'],
  ['Great white shark', 5, '5 m'], ['Orca', 7, '7 m'], ['Whale shark', 12, '12 m'], ['Blue whale', 25, '25 m'],
], { cmp: 'is longer than', note: 'Typical adult lengths.' });
add('sleep', 'Animals: sleep per day', ['Least', 'Most'], [
  ['Elephant', 2], ['Horse', 3], ['Human', 8], ['Cat', 15], ['Koala', 20],
], { unit: ' hours', cmp: 'sleeps more than', note: 'Typical hours of sleep a day.' });
add('animal-height', 'Animals: standing height', ['Shortest', 'Tallest'], [
  ['House cat', 0.25, '25 cm'], ['Emperor penguin', 1.1, '1.1 m'], ['Ostrich', 2.5, '2.5 m'],
  ['African elephant (shoulder)', 3.3, '3.3 m'], ['Giraffe', 5.5, '5.5 m'],
], { cmp: 'is taller than', note: 'Typical adults.' });

/* ---------------------------------------------------------------- The world */

add('pop-1', 'Countries: population', ['Most people', 'Fewest people'], [
  ['India', 1451], ['United States', 345], ['Pakistan', 251], ['Bangladesh', 174], ['Japan', 124],
  ['United Kingdom', 69], ['Canada', 39], ['Australia', 27], ['New Zealand', 5.2],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('pop-2', 'Countries: population', ['Most people', 'Fewest people'], [
  ['China', 1419], ['Indonesia', 283], ['Brazil', 212], ['Russia', 144], ['Germany', 84], ['France', 66],
  ['Saudi Arabia', 34], ['Switzerland', 8.9], ['Iceland', 0.39],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('pop-europe', 'European countries: population', ['Most people', 'Fewest people'], [
  ['Germany', 84.5], ['United Kingdom', 69.1], ['Italy', 59.3], ['Spain', 47.9], ['Poland', 38.5],
  ['Netherlands', 18.2], ['Portugal', 10.4], ['Ireland', 5.2],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('area-1', 'Countries: area', ['Biggest', 'Smallest'], [
  ['Russia', 17098000], ['Canada', 9985000], ['Brazil', 8516000], ['India', 3287000], ['Saudi Arabia', 2150000],
  ['Egypt', 1002000], ['Japan', 378000], ['United Kingdom', 244000],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('area-2', 'Countries: area', ['Biggest', 'Smallest'], [
  ['Australia', 7692000], ['Argentina', 2780000], ['Iran', 1648000], ['Germany', 357000], ['Bangladesh', 148000],
  ['Singapore', 735], ['Vatican City', 0.49],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('continents-area', 'Continents: area', ['Biggest', 'Smallest'], [
  ['Asia', 44.6], ['Africa', 30.4], ['North America', 24.7], ['South America', 17.8], ['Antarctica', 14.2],
  ['Europe', 10.2], ['Australia and Oceania', 8.6],
], { dir: 'desc', unit: ' million km²', cmp: 'is smaller than' });
add('continents-pop', 'Continents: population', ['Most people', 'Fewest people'], [
  ['Asia', 4800], ['Africa', 1500], ['Europe', 745], ['North America', 610], ['South America', 435],
  ['Australia and Oceania', 46],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN estimates for 2024, rounded.' });
add('cities', 'World cities: population', ['Most people', 'Fewest people'], [
  ['Tokyo', 37], ['New York', 19], ['London', 9.8], ['Toronto', 6.4], ['Dubai', 3.7], ['Auckland', 1.7],
  ['Reykjavík', 0.14],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'Urban area, approximate 2024 figures.' });
add('languages', 'Languages: native speakers', ['Most', 'Fewest'], [
  ['Mandarin Chinese', 940], ['Spanish', 485], ['English', 380], ['Bengali', 237], ['Japanese', 123], ['Urdu', 78],
  ['Dutch', 25],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer native speakers than', note: 'Ethnologue, approximate 2024 figures.' });
add('rivers', 'Rivers: length', ['Shortest', 'Longest'], [
  ['Thames', 346], ['Seine', 777], ['Rhine', 1230], ['Danube', 2850], ['Volga', 3530], ['Nile', 6650],
], { unit: ' km', cmp: 'is longer than' });
add('rivers-asia', 'Asian rivers: length', ['Longest', 'Shortest'], [
  ['Yangtze', 6300], ['Yellow River', 5464], ['Mekong', 4350], ['Indus', 3180], ['Ganges', 2525],
  ['Tigris', 1850],
], { dir: 'desc', unit: ' km', cmp: 'is shorter than' });
add('mountains', 'Famous mountains: height', ['Highest', 'Lowest'], [
  ['Mount Everest', 8849], ['Aconcagua', 6961], ['Kilimanjaro', 5895], ['Mont Blanc', 4806], ['Mount Fuji', 3776],
  ['Mount Olympus', 2917], ['Ben Nevis', 1345],
], { dir: 'desc', unit: ' m', cmp: 'is lower than' });
add('buildings', 'Towers and buildings: height', ['Shortest', 'Tallest'], [
  ['Leaning Tower of Pisa', 56], ['Big Ben (Elizabeth Tower)', 96], ['Eiffel Tower', 330],
  ['Petronas Towers', 452], ['One World Trade Center', 541], ['Shanghai Tower', 632], ['Burj Khalifa', 828],
], { unit: ' m', cmp: 'is taller than' });
add('statues', 'Statues: height of the figure', ['Shortest', 'Tallest'], [
  ['The Little Mermaid (Copenhagen)', 1.25], ["Michelangelo's David", 5.17], ['Christ the Redeemer', 30],
  ['Statue of Liberty', 46], ['The Motherland Calls', 85], ['Statue of Unity', 182],
], { unit: ' m', cmp: 'is taller than', note: 'The figure itself, without its pedestal.' });
add('waterfalls', 'Waterfalls: height', ['Shortest', 'Tallest'], [
  ['Niagara Falls', 51], ['Iguazu Falls', 82], ['Victoria Falls', 108], ['Sutherland Falls', 580],
  ['Yosemite Falls', 739], ['Angel Falls', 979],
], { unit: ' m', cmp: 'is taller than' });
add('lakes', 'Lakes: area', ['Biggest', 'Smallest'], [
  ['Caspian Sea', 371000], ['Lake Superior', 82100], ['Lake Victoria', 68870], ['Lake Michigan', 58000],
  ['Lake Baikal', 31500], ['Lake Titicaca', 8372], ['Lake Geneva', 580],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('islands', 'Islands: area', ['Biggest', 'Smallest'], [
  ['Greenland', 2130000], ['New Guinea', 786000], ['Madagascar', 587000], ['Great Britain', 209000],
  ['Sri Lanka', 65600], ['Cyprus', 9250], ['Malta', 246],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('oceans', 'Oceans and seas: area', ['Biggest', 'Smallest'], [
  ['Pacific Ocean', 165], ['Atlantic Ocean', 106], ['Indian Ocean', 70.6], ['Southern Ocean', 22],
  ['Arctic Ocean', 14.1], ['Mediterranean Sea', 2.5],
], { dir: 'desc', unit: ' million km²', cmp: 'is smaller than' });
add('deserts', 'Deserts: area', ['Biggest', 'Smallest'], [
  ['Antarctica (a cold desert)', 14.2], ['Sahara', 9.2], ['Arabian Desert', 2.3], ['Gobi', 1.3], ['Kalahari', 0.9],
  ['Thar', 0.2],
], { dir: 'desc', unit: ' million km²', cmp: 'is smaller than' });
add('capitals-high', 'Capital cities: height above sea level', ['Lowest', 'Highest'], [
  ['London', 11], ['Madrid', 657], ['Kathmandu', 1400], ['Nairobi', 1795], ['Mexico City', 2240], ['Quito', 2850],
  ['La Paz', 3640],
], { unit: ' m', cmp: 'is higher than', note: 'Approximate city-centre elevations.' });
add('us-states', 'US states: area', ['Biggest', 'Smallest'], [
  ['Alaska', 1723000], ['Texas', 696000], ['California', 424000], ['Florida', 170000], ['New York', 141000],
  ['Hawaii', 28300], ['Rhode Island', 4000],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('places-area', 'Places: area', ['Smallest', 'Biggest'], [
  ['Tennis court', 261, '261 m²'], ['Football pitch', 7140, '7,140 m²'], ['Vatican City', 490000, '0.49 km²'],
  ['Monaco', 2080000, '2.08 km²'], ['Central Park (New York)', 3410000, '3.41 km²'],
  ['Manhattan', 59000000, '59 km²'], ['Singapore', 735000000, '735 km²'],
], { cmp: 'is bigger than' });

/* ---------------------------------------------------------------- Space and science */

add('planets-distance', 'Planets: distance from the Sun', ['Closest', 'Farthest'], [
  ['Mercury', 58], ['Venus', 108], ['Earth', 150], ['Mars', 228], ['Jupiter', 778], ['Saturn', 1430],
  ['Uranus', 2870], ['Neptune', 4500],
], { unit: ' million km', cmp: 'is farther out than', note: 'Average distance from the Sun.' });
add('space-size', 'Space objects: diameter', ['Smallest', 'Biggest'], [
  ['The Moon', 3474], ['Mercury', 4879], ['Mars', 6779], ['Earth', 12742], ['Neptune', 49244], ['Saturn', 116460],
  ['Jupiter', 139820], ['The Sun', 1392700],
], { unit: ' km', cmp: 'is bigger than' });
add('gravity', 'Gravity at the surface', ['Weakest', 'Strongest'], [
  ['Pluto', 0.62], ['The Moon', 1.62], ['Mars', 3.71], ['Earth', 9.81], ['Jupiter', 24.79], ['The Sun', 274],
], { unit: ' m/s²', cmp: 'has stronger gravity than' });
add('above-earth', 'How high above the ground', ['Lowest', 'Highest'], [
  ['Top of Mount Everest', 8.8], ['A cruising airliner', 11], ['Edge of space (Kármán line)', 100],
  ['International Space Station', 400], ['GPS satellites', 20200], ['Geostationary satellites', 35786],
  ['The Moon', 384400], ['The Sun', 150000000],
], { unit: ' km', cmp: 'is higher up than' });
add('depths', 'How deep', ['Shallowest', 'Deepest'], [
  ['Deep end of a diving pool', 5], ['Recreational scuba limit', 40], ['Deepest point of Lake Baikal', 1642],
  ['Wreck of the Titanic', 3800], ['Mariana Trench', 10935],
], { unit: ' m', cmp: 'is deeper than' });
add('elements', 'Elements: atomic number', ['Lowest', 'Highest'], [
  ['Hydrogen', 1], ['Helium', 2], ['Carbon', 6], ['Oxygen', 8], ['Iron', 26], ['Silver', 47], ['Gold', 79],
  ['Uranium', 92],
], { cmp: 'has a higher atomic number than' });
add('melting', 'Metals: melting point', ['Lowest', 'Highest'], [
  ['Mercury', -39], ['Lead', 327], ['Aluminium', 660], ['Silver', 962], ['Gold', 1064], ['Iron', 1538],
  ['Tungsten', 3422],
], { unit: ' °C', cmp: 'melts hotter than', gap: 100 });
add('temperatures', 'Temperatures', ['Coldest', 'Hottest'], [
  ['Home freezer', -18], ['Water freezes', 0], ['Room temperature', 21], ['Human body', 37], ['Water boils', 100],
  ['Wood-fired pizza oven', 450], ['Surface of the Sun', 5500],
], { unit: ' °C', cmp: 'is hotter than', gap: 15 });
add('loudness', 'How loud', ['Quietest', 'Loudest'], [
  ['Whisper', 30], ['Normal conversation', 60], ['Vacuum cleaner', 75], ['Busy city traffic', 85],
  ['Rock concert', 110], ['Jet engine at 30 m', 140],
], { unit: ' dB', cmp: 'is louder than', gap: 10, note: 'Typical sound levels.' });
add('speeds', 'Typical speeds', ['Slowest', 'Fastest'], [
  ['Walking', 5], ['Cycling', 20], ['Car on a motorway', 120], ['High-speed train', 300], ['Airliner cruising', 900],
  ['Speed of sound', 1235], ['International Space Station', 28000],
], { unit: ' km/h', cmp: 'is faster than' });

/* ---------------------------------------------------------------- Everyday things */

add('counts', 'Count them', ['Fewest', 'Most'], [
  ['Players in a cricket team', 11], ['Adult human teeth', 32], ['Cards in a deck', 52],
  ['Squares on a chessboard', 64], ['Keys on a piano', 88], ['Bones in the adult human body', 206],
  ['Days in a year', 365], ['Minutes in a day', 1440],
], { cmp: 'is more than' });
add('counts-2', 'Count them', ['Fewest', 'Most'], [
  ['Hearts in an octopus', 3], ['Strings on a guitar', 6], ['Legs on a spider', 8],
  ['Players in a football team', 11], ['Letters in the English alphabet', 26], ['Weeks in a year', 52],
  ['Elements in the periodic table', 118], ['Hours in a week', 168],
], { cmp: 'is more than' });
add('weights', 'Things: weight', ['Lightest', 'Heaviest'], [
  ['Paper clip', 1, '1 g'], ['AA battery', 23, '23 g'], ['Smartphone', 170, '170 g'], ['Laptop', 1300, '1.3 kg'],
  ['Small family car', 1300000, '1,300 kg'], ['Boeing 747 (full, at take-off)', 397000000, '397 tonnes'],
  ['Eiffel Tower', 10100000000, '10,100 tonnes'],
], { cmp: 'is heavier than', note: 'Typical weights.' });
add('heights', 'Things: height', ['Shortest', 'Tallest'], [
  ['Coffee mug', 0.1, '10 cm'], ['A4 sheet (long side)', 0.297, '29.7 cm'], ['Front door', 2, '2 m'],
  ['Basketball hoop', 3.05, '3.05 m'], ['Double-decker bus', 4.4, '4.4 m'], ['Giraffe', 5.5, '5.5 m'],
  ['Christ the Redeemer', 30, '30 m'],
], { cmp: 'is taller than', note: 'Typical heights.' });
add('lengths', 'Things: length', ['Shortest', 'Longest'], [
  ['Credit card', 0.086, '8.6 cm'], ['A4 sheet', 0.297, '29.7 cm'], ['Cricket bat', 0.965, '96.5 cm'],
  ['Football goal (width)', 7.32, '7.32 m'], ['City bus', 12, '12 m'], ['Blue whale', 25, '25 m'],
  ['Boeing 747', 70.7, '70.7 m'], ['Titanic', 269, '269 m'],
], { cmp: 'is longer than' });
add('volumes', 'How much it holds', ['Least', 'Most'], [
  ['Teaspoon', 5, '5 ml'], ['Tablespoon', 15, '15 ml'], ['Can of soda', 330, '330 ml'],
  ['Wine bottle', 750, '750 ml'], ['Big bottle of cola', 2000, '2 litres'], ['Bathtub', 150000, '150 litres'],
  ['Olympic swimming pool', 2500000000, '2.5 million litres'],
], { cmp: 'holds more than' });
add('instruments', 'Instruments: length', ['Shortest', 'Longest'], [
  ['Harmonica', 10], ['Flute', 67], ['Guitar', 100], ['Cello', 124], ['Double bass', 180],
  ['Concert grand piano', 274],
], { unit: ' cm', cmp: 'is longer than', note: 'Typical full-size instruments.' });
add('prices', 'Things: price', ['Cheapest', 'Priciest'], [
  ['US postage stamp', 0.73], ['Big Mac', 5.69], ['Cinema ticket', 11], ['Netflix for a month', 15.49],
  ['AirPods Pro', 249], ['iPhone 16 Pro', 999], ['Tesla Model 3', 39000], ['Average US home', 420000],
], { unit: '', fmt: 'usd', cmp: 'costs more than', note: 'Typical US prices in 2024.' });
add('metals-price', 'Metals: price per kilogram', ['Cheapest', 'Priciest'], [
  ['Steel', 0.7], ['Aluminium', 2.5], ['Copper', 9.5], ['Silver', 900], ['Gold', 75000],
], { fmt: 'usd', cmp: 'costs more than', note: 'Approximate 2024 market prices.' });
add('box-office', 'Films: worldwide box office', ['Most', 'Least'], [
  ['Avatar', 2923], ['Titanic', 2264], ['The Lion King (2019)', 1657], ['Frozen', 1284], ['The Dark Knight', 1006],
  ['Inception', 839], ['The Matrix', 467],
], { dir: 'desc', fmt: 'usd-m', cmp: 'earned less than', note: 'Lifetime worldwide gross, including re-releases, as of 2025.' });

/* ---------------------------------------------------------------- Sport */

years('cwc', 'Cricket World Cup wins', [
  ["West Indies' first win", 1975], ["India's first win", 1983], ["Australia's first win", 1987],
  ["Pakistan's win", 1992], ["Sri Lanka's win", 1996], ["India's second win", 2011], ["England's first win", 2019],
], pk);
years('fifa-hosts', 'FIFA World Cup hosts', [
  ['Uruguay', 1930], ['Sweden', 1958], ['England', 1966], ['Argentina', 1978], ['Spain', 1982],
  ['South Korea and Japan', 2002], ['South Africa', 2010], ['Qatar', 2022],
], { note: 'Every country here has hosted the men’s World Cup once.' });
years('olympics', 'Summer Olympics hosts', [
  ['Mexico City', 1968], ['Montreal', 1976], ['Moscow', 1980], ['Seoul', 1988], ['Barcelona', 1992], ['Sydney', 2000],
  ['Beijing', 2008], ['Rio de Janeiro', 2016],
]);
years('sport-firsts', 'Sports events: first held', [
  ['FA Cup final', 1872], ['Wimbledon', 1877], ['Modern Olympics', 1896], ['Tour de France', 1903],
  ['FIFA World Cup', 1930], ['Super Bowl', 1967], ['Cricket World Cup', 1975], ['Indian Premier League', 2008],
]);
add('ball-size', 'Balls: diameter', ['Smallest', 'Biggest'], [
  ['Golf ball', 43], ['Snooker ball', 52.5], ['Tennis ball', 67], ['Volleyball', 210], ['Basketball', 240],
], { unit: ' mm', cmp: 'is bigger than' });
add('ball-weight', 'Balls: weight', ['Lightest', 'Heaviest'], [
  ['Table tennis ball', 2.7], ['Golf ball', 46], ['Tennis ball', 58], ['Cricket ball', 160], ['Football', 430],
  ['Basketball', 620], ['Bowling ball', 7000],
], { unit: ' g', cmp: 'is heavier than' });
add('team-size', 'Players per team on the field', ['Fewest', 'Most'], [
  ['Beach volleyball', 2], ['Polo', 4], ['Basketball', 5], ['Volleyball', 6], ['Baseball', 9], ['Football', 11],
  ['Rugby union', 15],
], { cmp: 'has more players than' });
add('sport-lengths', 'Sport distances', ['Shortest', 'Longest'], [
  ['Darts throw line', 2.37], ['Football penalty spot', 11], ['Cricket pitch', 20.12], ['Tennis court', 23.77],
  ['Basketball court', 28], ['Olympic pool', 50], ['Football pitch', 105],
], { unit: ' m', cmp: 'is longer than' });
add('stadiums', 'Stadiums: capacity', ['Biggest', 'Smallest'], [
  ['Narendra Modi Stadium', 132000], ['Melbourne Cricket Ground', 100024], ['Wembley Stadium', 90000],
  ['Old Trafford', 74000], ['Gaddafi Stadium (Lahore)', 34000], ['Sharjah Cricket Stadium', 16000],
], { dir: 'desc', unit: ' seats', cmp: 'holds fewer people than', note: 'Approximate seated capacity.' });
add('test-wickets', 'Most Test wickets (career)', ['Most', 'Fewest'], [
  ['Muttiah Muralitharan', 800], ['Shane Warne', 708], ['Anil Kumble', 619], ['Wasim Akram', 414],
  ['Imran Khan', 362], ['Shoaib Akhtar', 178],
], { dir: 'desc', cmp: 'took fewer wickets than', note: 'Career Test wickets (all retired).', ...pk });
add('test-runs', 'Most Test runs (career)', ['Most', 'Fewest'], [
  ['Sachin Tendulkar', 15921], ['Ricky Ponting', 13378], ['Brian Lara', 11953], ['Younis Khan', 10099],
  ['Javed Miandad', 8832], ['Mohammad Yousuf', 7530], ['Shahid Afridi', 1716],
], { dir: 'desc', cmp: 'scored fewer runs than', note: 'Career Test runs (all retired).', ...pk });
add('slams', 'Grand Slam singles titles', ['Most', 'Fewest'], [
  ['Rafael Nadal', 22], ['Martina Navratilova', 18], ['Pete Sampras', 14], ['Björn Borg', 11], ['Andre Agassi', 8],
  ['Andy Murray', 3],
], { dir: 'desc', cmp: 'won fewer than', note: 'Career singles titles (all retired).' });

/* ---------------------------------------------------------------- Pakistan */

add('pk-cities', 'Pakistani cities: population', ['Most people', 'Fewest people'], [
  ['Karachi', 18.87], ['Lahore', 13.0], ['Faisalabad', 3.69], ['Gujranwala', 2.51], ['Peshawar', 1.91],
  ['Quetta', 1.57], ['Islamabad', 1.11], ['Sukkur', 0.56],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: '2023 census, city population.', ...pk });
add('pk-cities-2', 'Pakistani cities: population', ['Most people', 'Fewest people'], [
  ['Rawalpindi', 3.36], ['Multan', 2.22], ['Hyderabad', 1.92], ['Quetta', 1.57], ['Bahawalpur', 0.90],
  ['Sukkur', 0.56],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: '2023 census, city population.', ...pk });
add('pk-area', 'Provinces and territories: area', ['Biggest', 'Smallest'], [
  ['Balochistan', 347190], ['Punjab', 205344], ['Sindh', 140914], ['Khyber Pakhtunkhwa', 101741],
  ['Gilgit-Baltistan', 72971], ['Azad Kashmir', 13297], ['Islamabad Capital Territory', 906],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than', ...pk });
add('pk-provinces-pop', 'Provinces: population', ['Most people', 'Fewest people'], [
  ['Punjab', 127.7], ['Sindh', 55.7], ['Khyber Pakhtunkhwa', 40.9], ['Balochistan', 14.9],
  ['Islamabad Capital Territory', 2.36],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: '2023 census.', ...pk });
add('pk-seats', 'National Assembly general seats', ['Most', 'Fewest'], [
  ['Punjab', 141], ['Sindh', 61], ['Khyber Pakhtunkhwa', 45], ['Balochistan', 16], ['Islamabad', 3],
], { dir: 'desc', unit: ' seats', cmp: 'has fewer seats than', note: '2023 delimitation, general seats.', ...pk });
add('pk-peaks', 'Pakistani peaks: height', ['Highest', 'Lowest'], [
  ['K2', 8611], ['Nanga Parbat', 8126], ['Broad Peak', 8051], ['Rakaposhi', 7788], ['Tirich Mir', 7708],
  ['Malika Parbat', 5290], ['Takht-e-Sulaiman', 3487],
], { dir: 'desc', unit: ' m', cmp: 'is lower than', gap: 70, ...pk });
add('pk-passes', 'Mountain passes: height', ['Highest', 'Lowest'], [
  ['Khunjerab Pass', 4693], ['Babusar Top', 4173], ['Shandur Pass', 3700], ['Lowari Pass', 3118],
  ['Khyber Pass', 1070],
], { dir: 'desc', unit: ' m', cmp: 'is lower than', ...pk });
add('pk-altitude', 'Pakistani cities: height above sea level', ['Lowest', 'Highest'], [
  ['Karachi', 10], ['Multan', 122], ['Lahore', 217], ['Peshawar', 331], ['Islamabad', 540], ['Quetta', 1680],
  ['Murree', 2291],
], { unit: ' m', cmp: 'is higher than', note: 'Approximate city-centre elevations.', ...pk });
add('pk-rivers', 'Rivers of Pakistan: length', ['Longest', 'Shortest'], [
  ['Indus', 3180], ['Sutlej', 1450], ['Chenab', 960], ['Jhelum', 725], ['Swat', 240],
], { dir: 'desc', unit: ' km', cmp: 'is shorter than', note: 'Total length, approximate.', ...pk });
add('pk-distance', 'Road distance from Lahore', ['Closest', 'Farthest'], [
  ['Gujranwala', 70], ['Faisalabad', 180], ['Islamabad', 375], ['Peshawar', 515], ['Karachi', 1210],
], { unit: ' km', cmp: 'is farther than', note: 'Approximate distance by road.', ...pk });
years('pk-events', 'Pakistan milestones', [
  ['Independence', 1947], ['First constitution', 1956], ['PTV first broadcast', 1964],
  ['Cricket World Cup win', 1992], ['Lahore–Islamabad Motorway opens', 1997], ['T20 World Cup win', 2009],
  ['Champions Trophy win', 2017],
], pk);
years('pk-history', 'Pakistan history', [
  ['Lahore Resolution', 1940], ['Minar-e-Pakistan completed', 1968], ["Abdus Salam's Nobel Prize", 1979],
  ['Faisal Mosque completed', 1986], ['Benazir Bhutto becomes PM', 1988], ['Nuclear tests at Chagai', 1998],
  ["Malala's Nobel Prize", 2014],
], pk);
years('pk-cricket', 'Pakistan cricket moments', [
  ['First Test win in England (The Oval)', 1954], ["Miandad's last-ball six in Sharjah", 1986],
  ['World Cup win', 1992], ['First Asia Cup win', 2000], ['T20 World Cup win', 2009], ['Second Asia Cup win', 2012],
  ['Champions Trophy win', 2017],
], pk);
years('pk-sport', 'Pakistan sporting triumphs', [
  ['Olympic hockey gold in Rome', 1960], ['First Hockey World Cup win', 1971],
  ["Jahangir Khan's first World Open", 1981], ['Olympic hockey gold in Los Angeles', 1984],
  ['Cricket World Cup win', 1992], ['Fourth Hockey World Cup win', 1994], ["Arshad Nadeem's Olympic gold", 2024],
], pk);
years('pk-brands', 'Pakistani brands: founding year', [
  ['Murree Brewery', 1860], ['Habib Bank', 1941], ['Tapal Tea', 1947], ['PIA', 1955], ['Shezan', 1964],
  ['National Foods', 1970], ['Shan Foods', 1981], ['Khaadi', 1998],
], pk);
years('pk-companies', 'Pakistani companies: founding year', [
  ['Gul Ahmed', 1953], ['Pakistan State Oil', 1976], ['Mobilink (now Jazz)', 1994], ['J. (Junaid Jamshed)', 2002],
  ['Easypaisa', 2009], ['Daraz', 2012],
], pk);
years('pk-tv', 'TV and radio in Pakistan: launch year', [
  ['Radio Pakistan', 1947], ['PTV', 1964], ['ARY Digital', 2000], ['Geo TV', 2002], ['Hum TV', 2005],
  ['Express News', 2008],
], pk);
years('pk-dramas', 'Pakistani dramas: first aired', [
  ['Waris', 1979], ['Ankahi', 1982], ['Dhoop Kinare', 1987], ['Alpha Bravo Charlie', 1998], ['Humsafar', 2011],
  ['Mere Paas Tum Ho', 2019], ['Kabhi Main Kabhi Tum', 2024],
], pk);
years('pk-songs', 'Pakistani music moments', [
  ['Ko Ko Korina (Ahmed Rushdi)', 1966], ['Disco Deewane (Nazia Hassan)', 1981],
  ['Dil Dil Pakistan (Vital Signs)', 1987], ['Sayonee (Junoon)', 1997], ['Coke Studio Pakistan begins', 2008],
  ['Pasoori', 2022],
], pk);
years('pk-films', 'Pakistani films: release year', [
  ['Armaan', 1966], ['Maula Jatt', 1979], ['Khuda Kay Liye', 2007], ['Bol', 2011], ['Waar', 2013],
  ['Jawani Phir Nahi Ani', 2015], ['The Legend of Maula Jatt', 2022],
], pk);
years('pk-landmarks', 'Pakistani landmarks: completed', [
  ['Tomb of Jahangir', 1637], ['Badshahi Mosque', 1673], ['Frere Hall', 1865], ['Mohatta Palace', 1927],
  ['Minar-e-Pakistan', 1968], ['Mazar-e-Quaid', 1971], ['Faisal Mosque', 1986], ['Pakistan Monument', 2007],
], pk);
years('pk-dams', 'Dams and barrages: completed', [
  ['Sukkur Barrage', 1932], ['Kotri Barrage', 1955], ['Warsak Dam', 1960], ['Mangla Dam', 1967],
  ['Tarbela Dam', 1976], ['Khanpur Dam', 1983], ['Neelum–Jhelum hydropower plant', 2018],
], pk);
years('pk-transport', 'Getting around Pakistan: opened', [
  ['Lahore–Islamabad Motorway (M-2)', 1997], ['Islamabad–Peshawar Motorway (M-1)', 2007], ['Lahore Metrobus', 2013],
  ['Islamabad Metrobus', 2015], ['Multan–Sukkur Motorway (M-5)', 2019],
], pk);
years('pk-institutions', 'Pakistani institutions: founded', [
  ['University of the Punjab', 1882], ['Aitchison College', 1886], ['State Bank of Pakistan', 1948], ['WAPDA', 1958],
  ['Aga Khan University', 1983], ['NUST', 1991],
], pk);
born('pk-cricketers', 'Pakistani cricketers', [
  ['Hanif Mohammad', 1934], ['Imran Khan', 1952], ['Javed Miandad', 1957], ['Wasim Akram', 1966],
  ['Waqar Younis', 1971], ['Shoaib Akhtar', 1975], ['Babar Azam', 1994], ['Shaheen Shah Afridi', 2000],
], pk);
born('pk-people', 'Famous Pakistanis', [
  ['Quaid-e-Azam Muhammad Ali Jinnah', 1876], ['Faiz Ahmad Faiz', 1911], ['Abdus Salam', 1926],
  ['Abdul Sattar Edhi', 1928], ['Nusrat Fateh Ali Khan', 1948], ['Benazir Bhutto', 1953], ['Atif Aslam', 1983],
  ['Malala Yousafzai', 1997],
], pk);
born('pk-people-2', 'Famous Pakistanis', [
  ['Allama Iqbal', 1877], ['Fatima Jinnah', 1893], ['Noor Jehan', 1926], ['Moin Akhtar', 1950],
  ['Abida Parveen', 1954], ['Jahangir Khan', 1963], ['Ali Zafar', 1980], ['Mahira Khan', 1984],
], pk);
born('pk-poets', 'Urdu poets', [
  ['Mir Taqi Mir', 1723], ['Mirza Ghalib', 1797], ['Allama Iqbal', 1877], ['Faiz Ahmad Faiz', 1911],
  ['Habib Jalib', 1928], ['Ahmad Faraz', 1931], ['Parveen Shakir', 1952],
], pk);
add('pk-odi-wickets', 'Most ODI wickets for Pakistan', ['Most', 'Fewest'], [
  ['Wasim Akram', 502], ['Waqar Younis', 416], ['Saqlain Mushtaq', 288], ['Shoaib Akhtar', 247], ['Umar Gul', 179],
], { dir: 'desc', cmp: 'took fewer wickets than', note: 'Career ODI wickets (all retired).', ...pk });
add('pk-odi-runs', 'Most ODI runs for Pakistan', ['Most', 'Fewest'], [
  ['Inzamam-ul-Haq', 11739], ['Mohammad Yousuf', 9720], ['Shahid Afridi', 8064], ['Younis Khan', 7249],
  ['Misbah-ul-Haq', 5122], ['Wasim Akram', 3717],
], { dir: 'desc', cmp: 'scored fewer runs than', note: 'Career ODI runs (all retired).', ...pk });
add('pk-food', 'Pakistani food: calories', ['Fewest', 'Most'], [
  ['Cup of kehwa (no sugar)', 2], ['One roti', 120], ['One aloo samosa', 260], ['One ghee paratha', 350],
  ['100 g of jalebi', 450], ['Plate of chicken biryani', 700], ['Nihari with two naans', 1100],
], { unit: ' kcal', cmp: 'has more calories than', note: 'Rough averages per serving; home recipes vary.', ...pk });

/* ---------------------------------------------------------------- More tech, products and brands */

years('social', 'Social networks: launch year', [
  ['MySpace', 2003], ['Reddit', 2005], ['Tumblr', 2007], ['Pinterest', 2010], ['Discord', 2015], ['Threads', 2023],
]);
years('gadgets', 'Gadgets: first sold', [
  ['Polaroid instant camera', 1948], ['Sony Walkman', 1979], ['CD player', 1982], ['DVD player', 1996],
  ['USB flash drive', 2000], ['Amazon Kindle', 2007], ['Apple AirPods', 2016],
]);
years('conveniences', 'Modern conveniences: first appeared', [
  ['Credit card (Diners Club)', 1950], ['Three-point seat belt (Volvo)', 1959], ['Cash machine (ATM)', 1967],
  ['Barcode scanned at a till', 1974], ['QR code', 1994], ['Wi-Fi', 1997],
]);
years('machines', 'Machines: invented', [
  ['Telescope', 1608], ['Stethoscope', 1816], ['Morse telegraph (first message)', 1844], ['Typewriter', 1868],
  ["Edison's phonograph", 1877], ["Benz's motor car", 1886], ['Powered vacuum cleaner', 1901],
]);
years('computing', 'Computing milestones', [
  ['ENIAC computer unveiled', 1946], ['Computer mouse first shown', 1968], ['Apple I computer', 1976],
  ['IBM PC', 1981], ['World Wide Web proposed', 1989], ['Deep Blue beats Kasparov at chess', 1997],
  ['Bitcoin', 2009],
]);
years('internet', 'Internet milestones', [
  ['First ARPANET message', 1969], ['First .com address registered', 1985], ['First secure online sale', 1994],
  ['First emoji set (Japan)', 1999], ['First YouTube video', 2005], ['First hashtag on Twitter', 2007],
]);
years('phone-games', 'Phone and casual games: release year', [
  ['Snake (Nokia phones)', 1997], ['Angry Birds', 2009], ['Candy Crush Saga', 2012], ['Pokémon Go', 2016],
  ['Among Us', 2018], ['Wordle', 2021],
]);
years('soft-drinks', 'Soft drinks: first sold', [
  ['Dr Pepper', 1885], ['Pepsi-Cola (named)', 1898], ['7 Up', 1929], ['Fanta', 1940], ['Sprite', 1961],
  ['Gatorade', 1965], ['Monster Energy', 2002],
]);
years('chocolate', 'Chocolate bars and sweets: launched', [
  ['Cadbury Dairy Milk', 1905], ['Toblerone', 1908], ['Snickers', 1930], ['Mars bar', 1932], ['Smarties', 1937],
  ['Bounty', 1951], ['Twix', 1967], ['Kinder Surprise', 1974],
]);
years('menu', 'Fast-food favourites: first sold', [
  ['First KFC franchise', 1952], ['Burger King Whopper', 1957], ['Big Mac', 1967], ['Happy Meal', 1979],
  ['Chicken McNuggets (nationwide)', 1983], ['Pizza Hut stuffed crust', 1995],
]);
years('board-games', 'Board games: first sold', [
  ['Scrabble', 1948], ['Twister', 1966], ['Mastermind', 1970], ['Connect Four', 1974], ['Trivial Pursuit', 1981],
  ['Jenga', 1983], ['Pictionary', 1985], ['Catan', 1995],
]);
years('aircraft', 'Aircraft: first flight', [
  ['Spitfire', 1936], ['Boeing 707', 1957], ['Boeing 737', 1967], ['Boeing 747', 1969], ['Airbus A320', 1987],
  ['Airbus A380', 2005], ['Boeing 787 Dreamliner', 2009],
]);
years('airlines', 'Airlines: founded', [
  ['KLM', 1919], ['Aeroflot', 1923], ['Turkish Airlines', 1933], ['British Airways', 1974], ['Emirates', 1985],
  ['Qatar Airways', 1993], ['Etihad', 2003],
]);
add('storage', 'Storage: how much it holds', ['Least', 'Most'], [
  ['3.5-inch floppy disk', 1.44, '1.44 MB'], ['CD', 700, '700 MB'], ['DVD', 4700, '4.7 GB'],
  ['Blu-ray disc', 25000, '25 GB'], ['Dual-layer Blu-ray disc', 50000, '50 GB'], ['1 TB hard drive', 1e6, '1,000 GB'],
], { cmp: 'holds more than' });
add('power', 'Electricity: typical power use', ['Least', 'Most'], [
  ['Phone charger', 5], ['LED light bulb', 9], ['Ceiling fan', 75], ['Fridge (while running)', 150],
  ['Microwave oven', 1000], ['1.5-ton air conditioner', 1800], ['Home electric-car charger', 7000],
], { unit: ' W', cmp: 'uses more power than', note: 'Typical figures; models vary.' });

/* ---------------------------------------------------------------- More history and culture */

years('history-old', 'History before 1500', [
  ['First ancient Olympic Games', -776], ['Julius Caesar is killed', -44], ['Vesuvius buries Pompeii', 79],
  ['Fall of the Western Roman Empire', 476], ['Battle of Hastings', 1066], ['Magna Carta', 1215],
  ['Fall of Constantinople', 1453], ['Columbus reaches the Americas', 1492],
]);
years('history-1500', 'History, 1500–1900', [
  ["Luther's 95 Theses", 1517], ['Spanish Armada', 1588], ['Mayflower sails to America', 1620],
  ['Great Fire of London', 1666], ["Newton's Principia", 1687], ['French Revolution', 1789],
  ['Battle of Waterloo', 1815], ['American Civil War begins', 1861],
]);
years('history-modern', 'Modern history', [
  ['Russian Revolution', 1917], ['Wall Street Crash', 1929], ['United Nations founded', 1945],
  ['Cuban Missile Crisis', 1962], ['Chernobyl disaster', 1986], ['Soviet Union breaks up', 1991],
  ['9/11 attacks', 2001], ['Brexit referendum', 2016],
]);
years('explorers', 'Explorers and expeditions', [
  ['Marco Polo reaches China', 1275, 'c. 1275'], ['Ibn Battuta sets out from Tangier', 1325],
  ['Vasco da Gama reaches India', 1498], ["Magellan's voyage sets out", 1519], ['Captain Cook reaches Australia', 1770],
  ['Amundsen reaches the South Pole', 1911], ['Hillary and Tenzing climb Everest', 1953],
]);
years('cities-founded', 'Cities: founded', [
  ['Rome (by legend)', -753, 'c. 753 BC'], ['London (as Londinium)', 47, 'c. AD 47'], ['Baghdad', 762],
  ['Cairo', 969], ['Moscow (first recorded)', 1147], ['Sydney', 1788], ['Singapore (modern city)', 1819],
  ['Brasília', 1960],
]);
years('worship', 'Places of worship: completed', [
  ['Hagia Sophia', 537], ['Angkor Wat', 1150, 'c. 1150'], ['Westminster Abbey (consecrated)', 1269],
  ['Golden Temple, Amritsar', 1604], ["St Peter's Basilica", 1626], ["St Paul's Cathedral", 1710],
  ['Sheikh Zayed Grand Mosque', 2007],
]);
years('space-missions', 'Space missions', [
  ['Apollo 13', 1970], ['Voyager 1 launched', 1977], ['Mir space station launched', 1986],
  ['Sojourner rover lands on Mars', 1997], ['Curiosity rover lands on Mars', 2012], ['Philae lands on a comet', 2014],
  ['Perseverance rover lands on Mars', 2021], ['Chandrayaan-3 lands on the Moon', 2023],
]);
years('us-presidents', 'US presidents: took office', [
  ['George Washington', 1789], ['Abraham Lincoln', 1861], ['Franklin D. Roosevelt', 1933], ['John F. Kennedy', 1961],
  ['Ronald Reagan', 1981], ['Bill Clinton', 1993], ['Barack Obama', 2009], ['Joe Biden', 2021],
]);
born('artists', 'Artists', [
  ['Leonardo da Vinci', 1452], ['Michelangelo', 1475], ['Rembrandt', 1606], ['Vincent van Gogh', 1853],
  ['Pablo Picasso', 1881], ['Frida Kahlo', 1907], ['Andy Warhol', 1928],
]);
born('thinkers', 'Thinkers', [
  ['Confucius', -551], ['Socrates', -470, 'c. 470 BC'], ['Aristotle', -384], ['Ibn Sina (Avicenna)', 980, 'c. 980'],
  ['Ibn Khaldun', 1332], ['Karl Marx', 1818], ['Sigmund Freud', 1856],
]);
born('sport-legends', 'Sports legends', [
  ['Muhammad Ali', 1942], ['Michael Jordan', 1963], ['Tiger Woods', 1975], ['Serena Williams', 1981],
  ['LeBron James', 1984], ['Usain Bolt', 1986], ['Simone Biles', 1997],
]);

/* ---------------------------------------------------------------- More films, TV, music and books */

years('classic-films', 'Classic films: release year', [
  ['Casablanca', 1942], ['The Godfather', 1972], ['Jaws', 1975], ['E.T. the Extra-Terrestrial', 1982],
  ['Back to the Future', 1985], ['The Lion King', 1994], ['The Matrix', 1999], ['The Dark Knight', 2008],
]);
years('marvel', 'Marvel films: release year', [
  ['Iron Man', 2008], ['The Avengers', 2012], ['Guardians of the Galaxy', 2014], ['Doctor Strange', 2016],
  ['Black Panther', 2018], ['Spider-Man: No Way Home', 2021], ['Deadpool & Wolverine', 2024],
]);
years('princesses', 'Disney princesses: first film', [
  ['Snow White', 1937], ['Cinderella', 1950], ['Aurora (Sleeping Beauty)', 1959], ['Ariel (The Little Mermaid)', 1989],
  ['Belle (Beauty and the Beast)', 1991], ['Pocahontas', 1995], ['Mulan', 1998],
  ['Tiana (The Princess and the Frog)', 2009], ['Moana', 2016],
]);
add('runtime', 'Films: running time', ['Shortest', 'Longest'], [
  ['Toy Story', 81], ['Frozen', 102], ['Jurassic Park', 127], ['Inception', 148], ['Titanic', 194], ['Lagaan', 224],
], { unit: ' min', cmp: 'is longer than' });
years('kids-tv', "Children's TV: first aired", [
  ['Sesame Street', 1969], ['The Muppet Show', 1976], ['Thomas the Tank Engine & Friends', 1984],
  ['Teletubbies', 1997], ['Dora the Explorer', 2000], ['Avatar: The Last Airbender', 2005], ['PAW Patrol', 2013],
  ['Bluey', 2018],
]);
years('scifi-tv', 'Sci-fi and fantasy TV: first aired', [
  ['Doctor Who', 1963], ['Star Trek', 1966], ['The X-Files', 1993], ['Buffy the Vampire Slayer', 1997], ['Lost', 2004],
  ['Black Mirror', 2011], ['The Mandalorian', 2019], ['Wednesday', 2022],
]);
years('anime', 'Anime series: first aired', [
  ['Astro Boy', 1963], ['Dragon Ball', 1986], ['Sailor Moon', 1992], ['Pokémon', 1997], ['One Piece', 1999],
  ['Naruto', 2002], ['Attack on Titan', 2013], ['Demon Slayer', 2019],
]);
years('bands', 'Bands: formed', [
  ['The Beatles', 1960], ['The Rolling Stones', 1962], ['Queen', 1970], ['ABBA', 1972], ['U2', 1976],
  ['Backstreet Boys', 1993], ['One Direction', 2010], ['BTS (debut)', 2013],
]);
years('albums', 'Famous albums: release year', [
  ['Abbey Road (The Beatles)', 1969], ['The Dark Side of the Moon (Pink Floyd)', 1973],
  ['Rumours (Fleetwood Mac)', 1977], ['Thriller (Michael Jackson)', 1982], ['Nevermind (Nirvana)', 1991],
  ['21 (Adele)', 2011], ['1989 (Taylor Swift)', 2014],
]);
years('kids-books', "Children's books: published", [
  ['The Tale of Peter Rabbit', 1902], ['Winnie-the-Pooh', 1926], ['The Lion, the Witch and the Wardrobe', 1950],
  ["Charlotte's Web", 1952], ['The Cat in the Hat', 1957], ['Charlie and the Chocolate Factory', 1964],
  ['The Very Hungry Caterpillar', 1969], ['Matilda', 1988], ['The Gruffalo', 1999],
]);
years('bestsellers', 'Bestsellers: first published', [
  ['The Great Gatsby', 1925], ['The Fellowship of the Ring', 1954], ['To Kill a Mockingbird', 1960],
  ['The Alchemist', 1988], ['A Game of Thrones', 1996], ['The Da Vinci Code', 2003], ['Twilight', 2005],
  ['The Hunger Games', 2008],
]);

/* ---------------------------------------------------------------- More sport */

years('sport-moments', 'Sporting moments', [
  ["Jesse Owens' four Olympic golds", 1936], ['Bannister runs the first 4-minute mile', 1954],
  ['Muhammad Ali first wins the world title', 1964], ["Comăneci's perfect 10", 1976],
  ['Tiger Woods wins his first Masters', 1997], ["Bolt's 9.58 s 100 m world record", 2009],
  ['Leicester City win the Premier League', 2016], ["Messi's Argentina win the World Cup", 2022],
]);
years('wc-winners', 'FIFA World Cup triumphs', [
  ["Italy's first win", 1934], ["West Germany's first win", 1954], ["Brazil's first win", 1958],
  ["England's win", 1966], ["Argentina's first win", 1978], ["France's first win", 1998], ["Spain's win", 2010],
  ["Argentina's third win", 2022],
]);
years('wimbledon', 'Wimbledon: first singles title', [
  ['Björn Borg', 1976], ['Martina Navratilova', 1978], ['Pete Sampras', 1993], ['Venus Williams', 2000],
  ['Roger Federer', 2003], ['Rafael Nadal', 2008], ['Novak Djokovic', 2011], ['Andy Murray', 2013],
  ['Carlos Alcaraz', 2023],
]);
years('f1', 'Formula 1: first world title', [
  ['Juan Manuel Fangio', 1951], ['Niki Lauda', 1975], ['Ayrton Senna', 1988], ['Michael Schumacher', 1994],
  ['Fernando Alonso', 2005], ['Lewis Hamilton', 2008], ['Sebastian Vettel', 2010], ['Max Verstappen', 2021],
]);
years('cricket-firsts', 'Cricket firsts', [
  ['First Test match', 1877], ["First men's ODI", 1971], ["First women's World Cup", 1973],
  ['World Series Cricket begins', 1977], ["First men's T20 international", 2005], ['First IPL season', 2008],
  ['First day-night Test', 2015], ['First World Test Championship final', 2021],
]);
add('sport-points', 'Sports: points and scores', ['Fewest', 'Most'], [
  ['Basketball three-pointer', 3], ['Rugby union try', 5], ['Par for 18 holes of golf (typical)', 72],
  ['Maximum break in snooker', 147], ['Top score with three darts', 180], ['Perfect game in ten-pin bowling', 300],
], { unit: ' points', cmp: 'is more than' });
add('play-time', 'Sports: playing time', ['Shortest', 'Longest'], [
  ['Boxing round (professional)', 3], ['NBA quarter', 12], ['Ice hockey period', 20], ['Half of a football match', 45],
  ['Rugby union match', 80], ['Football match (full time)', 90], ['A day of Test cricket (scheduled)', 360, '6 hours'],
], { unit: ' min', cmp: 'lasts longer than' });
add('endurance', 'Endurance events: distance', ['Shortest', 'Longest'], [
  ['Half marathon', 21.1], ['Swimming the English Channel', 34, 'about 34 km'], ['Marathon', 42.2],
  ['Olympic triathlon', 51.5], ['Comrades Marathon', 90, 'about 90 km'], ['Ironman triathlon', 226],
  ['Tour de France', 3400, 'about 3,400 km'],
], { unit: ' km', cmp: 'is longer than' });
add('transfers', 'Football transfers: fee', ['Cheapest', 'Priciest'], [
  ['Luís Figo to Real Madrid (2000)', 60, '€60 million'], ['Zidane to Real Madrid (2001)', 75, 'about €75 million'],
  ['Ronaldo to Real Madrid (2009)', 94, '€94 million'], ['Pogba to Manchester United (2016)', 105, '€105 million'],
  ['Mbappé to PSG (2018)', 180, '€180 million'], ['Neymar to PSG (2017)', 222, '€222 million'],
], { cmp: 'cost more than', note: 'Reported fees at the time, in euros.' });
add('pieces', 'Games: how many pieces', ['Fewest', 'Most'], [
  ['Tokens in Ludo', 16], ['Dominoes in a double-six set', 28], ['Pieces in a chess set', 32],
  ['Blocks in a Jenga set', 54], ['Cards in an Uno deck', 108], ['Squares on a Scrabble board', 225],
], { cmp: 'has more than' });

/* ---------------------------------------------------------------- More places, nature and numbers */

add('pop-asia', 'Asian countries: population', ['Most people', 'Fewest people'], [
  ['Philippines', 116], ['Vietnam', 101], ['Thailand', 72], ['South Korea', 52], ['Malaysia', 36],
  ['United Arab Emirates', 11], ['Singapore', 5.9], ['Qatar', 3.1],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('pop-south-asia', 'South Asian countries: population', ['Most people', 'Fewest people'], [
  ['India', 1451], ['Pakistan', 251], ['Bangladesh', 174], ['Afghanistan', 43], ['Nepal', 30], ['Sri Lanka', 23],
  ['Bhutan', 0.79], ['Maldives', 0.53],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('pop-africa', 'African countries: population', ['Most people', 'Fewest people'], [
  ['Nigeria', 233], ['Ethiopia', 132], ['Egypt', 116], ['South Africa', 64], ['Kenya', 56], ['Morocco', 38],
  ['Rwanda', 14], ['Botswana', 2.5],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('pop-americas', 'Countries in the Americas: population', ['Most people', 'Fewest people'], [
  ['Mexico', 131], ['Colombia', 53], ['Argentina', 46], ['Peru', 34], ['Chile', 20], ['Cuba', 11], ['Jamaica', 2.8],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('area-asia', 'Asian countries: area', ['Biggest', 'Smallest'], [
  ['China', 9597000], ['Kazakhstan', 2725000], ['Indonesia', 1905000], ['Afghanistan', 652000], ['Thailand', 513000],
  ['Malaysia', 331000], ['Nepal', 147500], ['Qatar', 11600], ['Bahrain', 780],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('area-europe', 'European countries: area', ['Biggest', 'Smallest'], [
  ['Ukraine', 603500], ['Spain', 506000], ['Sweden', 450300], ['Italy', 301300], ['Greece', 132000],
  ['Netherlands', 41500], ['Belgium', 30700], ['Luxembourg', 2590],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('from-london', 'Distance from London (straight line)', ['Closest', 'Farthest'], [
  ['Paris', 344], ['Berlin', 930], ['Rome', 1434], ['Moscow', 2500], ['Dubai', 5470], ['Karachi', 6330],
  ['Tokyo', 9560], ['Sydney', 16990],
], { unit: ' km', cmp: 'is farther than', note: 'Great-circle distance, approximate.' });
add('towers', 'TV and observation towers: height', ['Shortest', 'Tallest'], [
  ['Blackpool Tower', 158], ['Space Needle (Seattle)', 184], ['Sky Tower (Auckland)', 328],
  ['Berlin TV Tower', 368], ['CN Tower (Toronto)', 553], ['Tokyo Skytree', 634],
], { unit: ' m', cmp: 'is taller than' });
add('volcanoes', 'Volcanoes: height', ['Lowest', 'Highest'], [
  ['Mount Vesuvius', 1281], ['Mount Pinatubo', 1486], ['Mount St. Helens', 2549], ['Mount Etna', 3357, 'about 3,350 m'],
  ['Mauna Loa', 4169], ['Kilimanjaro', 5895],
], { unit: ' m', cmp: 'is higher than', note: "Etna's height changes a little with eruptions." });
add('big-cats', 'Cats big and small: weight', ['Lightest', 'Heaviest'], [
  ['House cat', 4], ['Lynx', 20], ['Cheetah', 50], ['Jaguar', 90], ['Lion', 190], ['Tiger', 220],
], { unit: ' kg', cmp: 'is heavier than', note: 'Typical adult male.' });
add('planet-temps', 'Planets: average temperature', ['Coldest', 'Hottest'], [
  ['Neptune', -200], ['Saturn', -140], ['Jupiter', -110], ['Mars', -65], ['Earth', 15], ['Mercury', 167],
  ['Venus', 464],
], { unit: ' °C', cmp: 'is hotter than', gap: 25, note: 'NASA mean temperatures (gas giants at cloud level).' });
add('light-time', 'How long light takes to reach Earth', ['Quickest', 'Longest'], [
  ['From the Moon', 1.3, '1.3 seconds'], ['From the Sun', 500, '8 min 20 s'], ['From Neptune', 15000, 'about 4 hours'],
  ['From Proxima Centauri (nearest star)', 1.34e8, '4.2 years'],
  ['From the centre of the Milky Way', 8.2e11, 'about 26,000 years'], ['From the Andromeda Galaxy', 7.9e13, '2.5 million years'],
], { cmp: 'takes longer than' });
add('how-long', 'How long it lasts', ['Shortest', 'Longest'], [
  ['A blink', 0.3, 'about 0.3 seconds'], ["Usain Bolt's 100 m record", 9.58, '9.58 seconds'],
  ['A typical pop song', 210, 'about 3½ minutes'], ['A football match', 5400, '90 minutes'],
  ['One spin of the Earth', 86400, '24 hours'], ['A Test match (scheduled)', 432000, '5 days'],
  ['The Moon going round the Earth', 2.36e6, '27.3 days'], ['The Earth going round the Sun', 3.156e7, '365¼ days'],
], { cmp: 'lasts longer than' });
add('speed-records', 'Speed records', ['Slowest', 'Fastest'], [
  ['Usain Bolt at top speed', 44.7], ['Fastest racehorse', 70, 'about 70 km/h'], ['Formula 1 car in a race', 372],
  ['Fastest production car (Bugatti)', 490], ['Maglev train (Japan)', 603], ['Concorde cruising', 2180],
  ['SR-71 Blackbird', 3530],
], { unit: ' km/h', cmp: 'is faster than', note: 'Approximate record speeds.' });
add('caffeine', 'Caffeine per drink', ['Least', 'Most'], [
  ['Cup of decaf coffee', 2], ['Can of cola (330 ml)', 34], ['Cup of black tea', 47], ['Shot of espresso', 63],
  ['Can of Red Bull (250 ml)', 80], ['Mug of filter coffee', 95],
], { unit: ' mg', cmp: 'has more caffeine than', note: 'Typical amounts; brands and brews vary.' });
add('seats', 'Planes: typical seats', ['Fewest', 'Most'], [
  ['Cessna 172', 4], ['ATR 72', 70], ['Concorde', 100], ['Boeing 737-800', 170], ['Boeing 747-400', 416],
  ['Airbus A380', 525],
], { unit: ' seats', cmp: 'seats more than', note: 'Typical layouts; airlines vary.' });
add('dial-codes', 'Country dialling codes', ['Lowest', 'Highest'], [
  ['United States and Canada', 1, '+1'], ['Russia', 7, '+7'], ['Egypt', 20, '+20'], ['France', 33, '+33'],
  ['United Kingdom', 44, '+44'], ['Australia', 61, '+61'], ['Pakistan', 92, '+92'], ['Saudi Arabia', 966, '+966'],
], { cmp: 'has a higher code than' });
add('number-words', 'Number words: how many', ['Fewest', 'Most'], [
  ['A pair', 2], ['Half a dozen', 6], ['A dozen', 12], ['A score', 20], ['A century', 100], ['A gross', 144],
  ['A thousand', 1000], ['A lakh', 1e5, '100,000'], ['A crore', 1e7, '10,000,000'],
], { cmp: 'is more than' });
add('roman', 'Roman numerals: value', ['Smallest', 'Largest'], [
  ['I', 1], ['V', 5], ['X', 10], ['L', 50], ['C', 100], ['D', 500], ['M', 1000],
], { cmp: 'is bigger than' });
add('time-units', 'Units of time', ['Shortest', 'Longest'], [
  ['Millisecond', 0.001, '1/1,000 of a second'], ['Second', 1, '1 second'], ['Minute', 60, '60 seconds'],
  ['Hour', 3600, '60 minutes'], ['Day', 86400, '24 hours'], ['Fortnight', 1209600, '14 days'],
  ['Year', 31536000, '365 days'], ['Decade', 315360000, '10 years'], ['Millennium', 3.1536e10, '1,000 years'],
], { cmp: 'is longer than' });
add('length-units', 'Units of length', ['Shortest', 'Longest'], [
  ['Millimetre', 0.001, '1 mm'], ['Centimetre', 0.01, '10 mm'], ['Inch', 0.0254, '2.54 cm'], ['Foot', 0.3048, '30.48 cm'],
  ['Metre', 1, '100 cm'], ['Kilometre', 1000, '1,000 m'], ['Mile', 1609, '1,609 m'], ['Nautical mile', 1852, '1,852 m'],
], { cmp: 'is longer than' });
add('weight-units', 'Units of weight', ['Lightest', 'Heaviest'], [
  ['Milligram', 0.001, '1/1,000 g'], ['Carat', 0.2, '0.2 g'], ['Gram', 1, '1 g'], ['Ounce', 28.35, '28.35 g'],
  ['Pound', 453.6, '453.6 g'], ['Kilogram', 1000, '1,000 g'], ['Stone', 6350, '6.35 kg'], ['Tonne', 1e6, '1,000 kg'],
], { cmp: 'is heavier than' });

/* ---------------------------------------------------------------- More Pakistan */

add('pk-motorways', 'Motorways: length', ['Shortest', 'Longest'], [
  ['M-11 Lahore–Sialkot', 91], ['M-9 Karachi–Hyderabad', 136], ['M-1 Islamabad–Peshawar', 155],
  ['M-3 Lahore–Abdul Hakeem', 230], ['M-4 Pindi Bhattian–Multan', 309], ['M-2 Lahore–Islamabad', 367],
], { unit: ' km', cmp: 'is longer than', note: 'Approximate lengths (NHA).', ...pk });
add('pk-karachi-distance', 'Road distance from Karachi', ['Closest', 'Farthest'], [
  ['Hyderabad', 165], ['Sukkur', 470], ['Quetta', 690], ['Multan', 900], ['Lahore', 1210], ['Islamabad', 1410],
  ['Gilgit', 2000],
], { unit: ' km', cmp: 'is farther than', note: 'Approximate distance by road.', ...pk });
add('pk-north', 'Northern Pakistan: height above sea level', ['Lowest', 'Highest'], [
  ['Mingora (Swat)', 984], ['Abbottabad', 1256], ['Gilgit', 1500], ['Skardu', 2228], ['Fairy Meadows', 3300],
  ['Deosai Plains', 4114],
], { unit: ' m', cmp: 'is higher than', note: 'Approximate elevations.', ...pk });
add('pk-languages', 'Languages of Pakistan: mother tongue', ['Most', 'Fewest'], [
  ['Punjabi', 37], ['Pashto', 18.2], ['Sindhi', 14.3], ['Saraiki', 12], ['Urdu', 9.3], ['Balochi', 3.4],
], { dir: 'desc', unit: '%', cmp: 'is spoken by fewer than', note: 'Share of people, 2023 census.', ...pk });
add('pk-vs-area', "Pakistan's provinces vs countries: area", ['Biggest', 'Smallest'], [
  ['Balochistan', 347190], ['United Kingdom', 243610], ['Punjab', 205344], ['Sindh', 140914],
  ['Khyber Pakhtunkhwa', 101741], ['Sri Lanka', 65610], ['Belgium', 30689], ['Islamabad Capital Territory', 906],
  ['Singapore', 735],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than', ...pk });
add('pk-vs-pop', "Pakistan's provinces vs countries: population", ['Most people', 'Fewest people'], [
  ['Punjab', 127.7], ['Germany', 84.6], ['United Kingdom', 69.1], ['Sindh', 55.7], ['Khyber Pakhtunkhwa', 40.9],
  ['Australia', 26.7], ['Balochistan', 14.9], ['Qatar', 3.05], ['Islamabad Capital Territory', 2.36],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'Provinces: 2023 census. Countries: UN 2024 estimates.', ...pk });
add('pk-test-wickets', 'Most Test wickets for Pakistan', ['Most', 'Fewest'], [
  ['Wasim Akram', 414], ['Waqar Younis', 373], ['Danish Kaneria', 261], ['Abdul Qadir', 236],
  ['Saqlain Mushtaq', 208], ['Fazal Mahmood', 139], ['Mohammad Asif', 106],
], { dir: 'desc', cmp: 'took fewer wickets than', note: 'Career Test wickets (all retired).', ...pk });
add('pk-test-runs', 'Most Test runs for Pakistan', ['Most', 'Fewest'], [
  ['Younis Khan', 10099], ['Inzamam-ul-Haq', 8829], ['Mohammad Yousuf', 7530], ['Saleem Malik', 5768],
  ['Zaheer Abbas', 5062], ['Hanif Mohammad', 3915],
], { dir: 'desc', cmp: 'scored fewer runs than', note: 'Career Test runs for Pakistan (all retired).', ...pk });
years('pk-cricket-firsts', 'Pakistan cricket firsts', [
  ['First Test match', 1952], ["Hanif Mohammad's 337", 1958], ['First ODI', 1973], ["Afridi's 37-ball hundred", 1996],
  ['First PSL season', 2016], ["Fakhar Zaman's 210*, Pakistan's first ODI double", 2018],
  ['Pakistan hosts the Champions Trophy', 2025],
], pk);
born('pk-captains', 'Pakistan cricket captains', [
  ['Abdul Hafeez Kardar', 1925], ['Zaheer Abbas', 1947], ['Saeed Anwar', 1968], ['Inzamam-ul-Haq', 1970],
  ['Misbah-ul-Haq', 1974], ['Younis Khan', 1977], ['Sarfaraz Ahmed', 1987], ['Shan Masood', 1989],
  ['Mohammad Rizwan', 1992],
], pk);
born('pk-stars', 'Pakistani stars of screen and song', [
  ['Mehdi Hassan', 1927], ['Nazia Hassan', 1965], ['Abrar-ul-Haq', 1968], ['Humayun Saeed', 1971],
  ['Rahat Fateh Ali Khan', 1974], ['Fawad Khan', 1981], ['Ali Sethi', 1984], ['Sajal Aly', 1994], ['Hania Aamir', 1997],
], pk);
years('pk-ptv', 'PTV classics: first aired', [
  ['Khuda Ki Basti', 1969], ['Uncle Urfi', 1972], ['Fifty Fifty', 1978], ['Tanhaiyan', 1985], ['Sunehray Din', 1991],
  ['Dhuwan', 1994],
], pk);
years('pk-drama-hits', 'Pakistani drama hits since 2010: first aired', [
  ['Zindagi Gulzar Hai', 2012], ['Sadqay Tumhare', 2014], ['Udaari', 2016], ['Suno Chanda', 2018], ['Parizaad', 2021],
  ['Ishq Murshid', 2023],
], pk);
years('pk-books', 'Urdu books: published', [
  ['Mirat-ul-Uroos (Nazir Ahmad)', 1869], ['Umrao Jaan Ada (Mirza Ruswa)', 1899], ['Bang-e-Dra (Iqbal)', 1924],
  ['Aag Ka Darya (Qurratulain Hyder)', 1959], ['Udaas Naslain (Abdullah Hussain)', 1963], ['Raja Gidh (Bano Qudsia)', 1981],
  ['Shahab Nama (Qudratullah Shahab)', 1987], ['Peer-e-Kamil (Umera Ahmed)', 2004],
], pk);
years('pk-pms', 'Prime ministers of Pakistan: first took office', [
  ['Liaquat Ali Khan', 1947], ['Zulfikar Ali Bhutto', 1973], ['Muhammad Khan Junejo', 1985], ['Benazir Bhutto', 1988],
  ['Nawaz Sharif', 1990], ['Zafarullah Khan Jamali', 2002], ['Yousaf Raza Gilani', 2008], ['Imran Khan', 2018],
  ['Shehbaz Sharif', 2022],
], pk);
years('pk-quaid', "Quaid-e-Azam's life", [
  ['Born in Karachi', 1876], ['Called to the bar in London', 1896], ['Joins the Indian National Congress', 1906],
  ['Joins the All-India Muslim League', 1913], ['Fourteen Points', 1929], ['Lahore Resolution', 1940],
  ['Becomes Governor-General', 1947],
], pk);
years('pk-mughals', 'Mughal emperors: began their reign', [
  ['Babur', 1526], ['Humayun', 1530], ['Akbar', 1556], ['Jahangir', 1605], ['Shah Jahan', 1628], ['Aurangzeb', 1658],
  ['Bahadur Shah Zafar', 1837],
], pk);
years('pk-sites', 'Historic sites of Pakistan: how old', [
  ['Mehrgarh', -7000, 'c. 7000 BC'], ['Mohenjo-daro', -2500, 'c. 2500 BC'], ['Taxila (Bhir Mound)', -600, 'c. 600 BC'],
  ['Takht-i-Bahi', 50, '1st century AD'], ['Makli Necropolis', 1350, 'from the 14th century'], ['Rohtas Fort', 1541],
], pk);
years('pk-state', 'Pakistan: state milestones', [
  ['National flag adopted', 1947], ['Objectives Resolution', 1949], ['National anthem approved', 1954],
  ['Current constitution', 1973], ['18th Amendment', 2010], ['FATA merges with Khyber Pakhtunkhwa', 2018],
], pk);
years('pk-recent', 'Pakistan this century', [
  ['Gwadar Port inaugurated', 2007], ['Attabad Lake forms', 2010], ['CPEC launched', 2015],
  ['Sixth census (first since 1998)', 2017], ['Kartarpur Corridor opens', 2019], ['Karachi Green Line BRT opens', 2021],
  ['First digital census', 2023],
], pk);
years('pk-mobile', 'Mobile phones in Pakistan', [
  ['Paktel, the first mobile network', 1990], ['Mobilink launches', 1994], ['Ufone launches', 2001],
  ['Telenor launches', 2005], ['Zong launches', 2008], ['3G and 4G arrive', 2014],
], pk);
years('pk-climbs', 'Climbing in Pakistan', [
  ['Tirich Mir first climbed', 1950], ['K2 first climbed', 1954], ['Broad Peak first climbed', 1957],
  ['Nazir Sabir: first Pakistani on Everest', 2000], ['Samina Baig climbs Everest', 2013],
  ['Nanga Parbat climbed in winter', 2016], ['K2 climbed in winter', 2021],
], pk);
add('pk-holidays', 'Pakistani national days: through the year', ['Earliest', 'Latest'], [
  ['Kashmir Solidarity Day', 36, '5 February'], ['Pakistan Day', 82, '23 March'], ['Labour Day', 121, '1 May'],
  ['Independence Day', 226, '14 August'], ['Defence Day', 249, '6 September'], ['Iqbal Day', 313, '9 November'],
  ['Quaid-e-Azam Day', 359, '25 December'],
], { cmp: 'comes later than', gap: 20, ...pk });
add('pk-dial', 'City dialling codes', ['Lowest', 'Highest'], [
  ['Karachi', 21, '021'], ['Lahore', 42, '042'], ['Islamabad and Rawalpindi', 51, '051'], ['Multan', 61, '061'],
  ['Quetta', 81, '081'], ['Peshawar', 91, '091'],
], { cmp: 'has a higher code than', ...pk });
add('pk-land', 'Land measures: area', ['Smallest', 'Largest'], [
  ['Square foot', 0.0929, '0.09 m²'], ['Square yard', 0.836, '9 sq ft'], ['Marla', 25.29, '272 sq ft (225 in places)'],
  ['Kanal', 505.9, '20 marla'], ['Acre', 4047, '8 kanal'], ['Hectare', 10000, '2.47 acres'],
  ['Murabba', 101171, '25 acres'], ['Square kilometre', 1e6, '247 acres'],
], { cmp: 'is bigger than', ...pk });
add('pk-weights', 'Traditional weights', ['Lightest', 'Heaviest'], [
  ['Ratti', 0.1215, 'about 0.12 g'], ['Masha', 0.972, '8 ratti (about 1 g)'], ['Tola', 11.66, '12 masha (11.66 g)'],
  ['Chhatank', 58.3, '5 tola (58 g)'], ['Pao', 233, 'quarter seer (233 g)'], ['Seer', 933, '80 tola (933 g)'],
  ['Maund', 37320, '40 seer (37.3 kg)'],
], { cmp: 'is heavier than', ...pk });

/* ---------------------------------------------------------------- More history, science and discoveries */

years('ships', 'Famous ships: launched', [
  ['Mary Rose', 1511], ['HMS Victory', 1765], ['Cutty Sark', 1869], ['Titanic', 1911], ['Bismarck', 1939],
  ['Queen Elizabeth 2', 1967], ['Queen Mary 2', 2003],
], { note: 'Year each ship was launched.' });
years('bridges-opened', 'Bridges: opened', [
  ['Forth Bridge (Scotland)', 1890], ['Manhattan Bridge', 1909], ['George Washington Bridge', 1931],
  ['Akashi Kaikyo Bridge (Japan)', 1998], ['Øresund Bridge', 2000], ['Millau Viaduct (France)', 2004],
  ['Hong Kong–Zhuhai–Macau Bridge', 2018],
]);
years('metros', 'Metro systems: first line opened', [
  ['Budapest', 1896], ['Paris', 1900], ['New York Subway', 1904], ['Madrid', 1919], ['Moscow', 1935], ['Delhi', 2002],
  ['Dubai', 2009], ['Lahore Orange Line', 2020],
]);
years('skyscrapers-year', 'Skyscrapers: opened', [
  ['Flatiron Building', 1902], ['Chrysler Building', 1930], ['Taipei 101', 2004], ['The Shard (London)', 2013],
  ['Burj Khalifa', 2010], ['Lotte World Tower (Seoul)', 2017],
]);
years('airports-opened', 'Airports: opened', [
  ['London Heathrow', 1946], ['New York JFK', 1948], ['Dubai International', 1960], ['Paris Charles de Gaulle', 1974],
  ['Singapore Changi', 1981], ['Hong Kong International', 1998], ['Hamad International, Doha', 2014],
  ['New Islamabad International', 2018],
]);
years('theme-parks', 'Theme parks: opened', [
  ['Tivoli Gardens (Copenhagen)', 1843], ['Legoland Billund', 1968], ['Alton Towers theme park', 1980],
  ['Tokyo Disneyland', 1983], ['Universal Studios Florida', 1990], ['Ferrari World Abu Dhabi', 2010],
  ['Shanghai Disneyland', 2016],
]);
years('museums', 'Museums: opened to the public', [
  ['British Museum', 1759], ['Prado (Madrid)', 1819], ['Hermitage (St Petersburg)', 1852],
  ['Guggenheim Museum, New York', 1959], ['Guggenheim Museum, Bilbao', 1997], ['Tate Modern', 2000],
  ['Louvre Abu Dhabi', 2017],
]);
years('nobels', 'Nobel Prizes: year won', [
  ['Marie Curie (her first)', 1903], ['Rabindranath Tagore', 1913], ['Albert Einstein', 1921],
  ['Martin Luther King Jr.', 1964], ['Mother Teresa', 1979], ['Nelson Mandela', 1993], ['Barack Obama', 2009],
  ['Bob Dylan', 2016],
]);
years('uk-pms', 'British prime ministers: first took office', [
  ['Winston Churchill', 1940], ['Clement Attlee', 1945], ['Harold Wilson', 1964], ['Margaret Thatcher', 1979],
  ['Tony Blair', 1997], ['David Cameron', 2010], ['Boris Johnson', 2019], ['Keir Starmer', 2024],
]);
years('monarchs', 'English and British monarchs: began their reign', [
  ['William the Conqueror', 1066], ['Henry VIII', 1509], ['Elizabeth I', 1558], ['George III', 1760],
  ['Victoria', 1837], ['George VI', 1936], ['Elizabeth II', 1952], ['Charles III', 2022],
]);
years('india-pms', 'Prime ministers of India: first took office', [
  ['Jawaharlal Nehru', 1947], ['Lal Bahadur Shastri', 1964], ['Indira Gandhi', 1966], ['Rajiv Gandhi', 1984],
  ['Atal Bihari Vajpayee', 1996], ['Manmohan Singh', 2004], ['Narendra Modi', 2014],
]);
years('us-statehood', 'US states: joined the Union', [
  ['Delaware', 1787], ['Louisiana', 1812], ['Texas', 1845], ['California', 1850], ['Utah', 1896], ['Arizona', 1912],
  ['Alaska', 1959],
]);
years('independence-africa', 'African countries: independence year', [
  ['Ghana', 1957], ['Nigeria', 1960], ['Kenya', 1963], ['Mozambique', 1975], ['Zimbabwe', 1980], ['Namibia', 1990],
  ['South Sudan', 2011],
]);
years('independence-asia', 'Asian countries: independence year', [
  ['Sri Lanka', 1948], ['Malaysia (as Malaya)', 1957], ['Kuwait', 1961], ['Singapore', 1965],
  ['United Arab Emirates', 1971], ['Brunei', 1984], ['Kazakhstan', 1991], ['Timor-Leste', 2002],
]);
years('joined-eu', 'Joined the European Union (or its forerunner)', [
  ['Ireland', 1973], ['Greece', 1981], ['Spain', 1986], ['Sweden', 1995], ['Poland', 2004], ['Romania', 2007],
  ['Croatia', 2013],
]);
years('women-vote', 'Women get the vote in national elections', [
  ['New Zealand', 1893], ['Finland', 1906], ['United States', 1920], ['Turkey', 1934], ['France', 1944],
  ['Switzerland', 1971],
]);
years('islamic-history', 'Moments in Islamic history', [
  ['Hijra to Madinah', 622], ['Battle of Karbala', 680], ['Tariq ibn Ziyad lands in Spain', 711],
  ['Salahuddin takes Jerusalem', 1187], ['Mongols sack Baghdad', 1258], ['Ottomans take Constantinople', 1453],
  ['Ottoman caliphate abolished', 1924],
]);
years('battles', 'Battles through history', [
  ['Marathon', -490], ['Cannae', -216], ['Badr', 624], ['Ain Jalut', 1260], ['Agincourt', 1415],
  ['First Battle of Panipat', 1526], ['Plassey', 1757], ['Trafalgar', 1805], ['Stalingrad begins', 1942],
]);
years('disasters', 'Earthquakes, eruptions and tsunamis', [
  ['Lisbon earthquake', 1755], ['Krakatoa erupts', 1883], ['San Francisco earthquake', 1906],
  ['Mount St. Helens erupts', 1980], ['Indian Ocean tsunami', 2004], ['Fukushima tsunami', 2011],
  ['Türkiye–Syria earthquakes', 2023],
]);
years('aviation', 'Flying firsts', [
  ['First manned hot-air balloon flight', 1783], ['Blériot flies across the Channel', 1909],
  ['Lindbergh flies the Atlantic alone', 1927], ['Amelia Earhart flies the Atlantic alone', 1932],
  ['Yeager breaks the sound barrier', 1947], ['First flight of Concorde', 1969], ['Helicopter flies on Mars', 2021],
]);
years('physics', 'Science milestones', [
  ["Galileo sees Jupiter's moons", 1610], ["Mendeleev's periodic table", 1869], ['Radioactivity discovered', 1896],
  ["Einstein's E = mc²", 1905], ["Einstein's general relativity", 1915], ['Neutron discovered', 1932],
  ['Higgs boson found', 2012], ['First image of a black hole', 2019],
]);
years('space-found', 'Space: year of discovery', [
  ["Saturn's moon Titan", 1655], ['Uranus', 1781], ['Neptune', 1846], ['Pluto', 1930],
  ['First planet around a Sun-like star', 1995], ['Dwarf planet Eris', 2005],
]);
years('biology', 'Life science milestones', [
  ['Hooke names the cell', 1665], ["Darwin's On the Origin of Species", 1859],
  ['Mendel publishes his pea experiments', 1866], ['Dolly the sheep is born', 1996],
  ['Human Genome Project completed', 2003], ['CRISPR gene editing shown', 2012],
]);
years('vaccines', 'Vaccines: first available', [
  ['Rabies', 1885], ['Polio (Salk)', 1955], ['Measles', 1963], ['Hepatitis B', 1981], ['HPV', 2006],
  ['COVID-19', 2020],
]);
years('home-inventions', 'Everyday things: when they arrived', [
  ['Safety pin', 1849], ['Modern air conditioning', 1902], ['Crossword puzzle', 1913], ['Band-Aid', 1920],
  ['Frisbee (named)', 1957], ['Sony Walkman', 1979], ['Dyson bagless vacuum (DC01)', 1993],
]);
years('ai', 'AI milestones', [
  ['Term "artificial intelligence" used at Dartmouth', 1956], ['ELIZA chatbot', 1966],
  ['Deep Blue beats Kasparov', 1997], ['Siri on the iPhone', 2011], ['Amazon Alexa', 2014],
  ['AlphaGo beats Lee Sedol', 2016], ['ChatGPT', 2022],
]);
add('prehistory', 'How long ago', ['Longest ago', 'Most recent'], [
  ['Big Bang', 13800000000, '13.8 billion years'], ['Earth forms', 4540000000, '4.54 billion years'],
  ['First dinosaurs', 230000000, 'about 230 million years'], ['Dinosaurs die out', 66000000, '66 million years'],
  ['First Homo sapiens', 300000, 'about 300,000 years'], ['End of the last ice age', 11700, 'about 11,700 years'],
  ['Great Pyramid built', 4600, 'about 4,600 years'],
], { dir: 'desc', cmp: 'was more recent than', note: 'Scientific estimates, rounded.' });

/* ---------------------------------------------------------------- More people */

born('scholars', 'Scholars and poets of the Muslim world', [
  ['Al-Khwarizmi', 780, 'c. 780'], ['Al-Biruni', 973], ['Omar Khayyam', 1048], ['Al-Ghazali', 1058, 'c. 1058'],
  ['Ibn Rushd (Averroes)', 1126], ['Rumi', 1207], ['Ibn Battuta', 1304],
]);
born('inventors', 'Inventors', [
  ['James Watt', 1736], ['Thomas Edison', 1847], ['Henry Ford', 1863], ['Wilbur Wright', 1867],
  ['John Logie Baird', 1888], ['Tim Berners-Lee', 1955], ['James Dyson', 1947],
]);
born('scientists-2', 'Scientists', [
  ['Archimedes', -287, 'c. 287 BC'], ['Nicolaus Copernicus', 1473], ['Johannes Kepler', 1571],
  ['Michael Faraday', 1791], ['Louis Pasteur', 1822], ['Alan Turing', 1912], ['Rosalind Franklin', 1920],
  ['Jane Goodall', 1934],
]);
born('composers', 'Composers', [
  ['Antonio Vivaldi', 1678], ['Johann Sebastian Bach', 1685], ['Frédéric Chopin', 1810],
  ['Pyotr Ilyich Tchaikovsky', 1840], ['Claude Debussy', 1862], ['John Williams', 1932], ['Hans Zimmer', 1957],
  ['A. R. Rahman', 1967],
]);
born('singers', 'Singers', [
  ['Frank Sinatra', 1915], ['Bob Marley', 1945], ['Madonna', 1958], ['Celine Dion', 1968], ['Eminem', 1972],
  ['Shakira', 1977], ['Adele', 1988], ['Justin Bieber', 1994],
]);
born('bollywood-stars', 'Bollywood stars', [
  ['Raj Kapoor', 1924], ['Amitabh Bachchan', 1942], ['Rekha', 1954], ['Madhuri Dixit', 1967], ['Aishwarya Rai', 1973],
  ['Kareena Kapoor', 1980], ['Deepika Padukone', 1986], ['Alia Bhatt', 1993],
]);
born('actors-2', 'Actors', [
  ['Audrey Hepburn', 1929], ['Morgan Freeman', 1937], ['Al Pacino', 1940], ['Denzel Washington', 1954],
  ['Brad Pitt', 1963], ['Angelina Jolie', 1975], ['Scarlett Johansson', 1984], ['Tom Holland', 1996],
]);
born('world-leaders', 'World leaders', [
  ['Joe Biden', 1942], ['Donald Trump', 1946], ['Narendra Modi', 1950], ['Vladimir Putin', 1952],
  ['Recep Tayyip Erdoğan', 1954], ['Justin Trudeau', 1971], ['Emmanuel Macron', 1977], ['Mohammed bin Salman', 1985],
]);
born('tech-founders', 'Tech bosses', [
  ['Larry Ellison', 1944], ['Steve Jobs', 1955], ['Jensen Huang', 1963], ['Satya Nadella', 1967],
  ['Sundar Pichai', 1972], ['Jack Dorsey', 1976], ['Sam Altman', 1985],
]);
born('fast-bowlers', 'Fast bowlers', [
  ['Dennis Lillee', 1949], ['Michael Holding', 1954], ['Malcolm Marshall', 1958], ['Curtly Ambrose', 1963],
  ['Glenn McGrath', 1970], ['Brett Lee', 1976], ['Dale Steyn', 1983], ['Mitchell Starc', 1990],
  ['Jasprit Bumrah', 1993],
]);
born('boxers', 'Boxers', [
  ['Joe Louis', 1914], ['Joe Frazier', 1944], ['George Foreman', 1949], ['Mike Tyson', 1966],
  ['Floyd Mayweather Jr.', 1977], ['Amir Khan', 1986], ['Anthony Joshua', 1989],
]);
born('footballers-2', 'Footballers', [
  ['Franz Beckenbauer', 1945], ['Johan Cruyff', 1947], ['Paolo Maldini', 1968], ['Thierry Henry', 1977],
  ['Kaká', 1982], ['Neymar', 1992], ['Erling Haaland', 2000], ['Lamine Yamal', 2007],
]);
born('wrestlers', 'Wrestling stars', [
  ['Hulk Hogan', 1953], ['The Undertaker', 1965], ['Triple H', 1969], ['The Rock', 1972], ['John Cena', 1977],
  ['Roman Reigns', 1985],
]);

/* ---------------------------------------------------------------- More brands and tech */

years('watches', 'Luxury brands: founding year', [
  ['Patek Philippe', 1839], ['Cartier', 1847], ['Louis Vuitton', 1854], ['Rolex', 1905], ['Prada', 1913],
  ['Dior', 1946], ['Versace', 1978],
]);
years('sportswear', 'Sports and shoe brands: founding year', [
  ['Converse', 1908], ['Puma', 1948], ['Nike', 1964], ['Vans', 1966], ['The North Face', 1968],
  ['Under Armour', 1996],
]);
years('money-cos', 'Banks and payments: founding year', [
  ['Barclays', 1690], ['Lloyds Bank', 1765], ['HSBC', 1865], ['Visa', 1958], ['PayPal', 1998], ['Stripe', 2010],
  ['Revolut', 2015],
]);
years('press', 'Newspapers and magazines: first published', [
  ['The Times (London)', 1785], ['The Economist', 1843], ['The New York Times', 1851], ['National Geographic', 1888],
  ['Time', 1923], ['Dawn', 1941], ['USA Today', 1982],
]);
years('channels', 'TV channels: launch year', [
  ['HBO', 1972], ['ESPN', 1979], ['MTV', 1981], ['Discovery Channel', 1985], ['Sky News', 1989],
  ['Cartoon Network', 1992], ['Al Jazeera', 1996],
]);
years('galaxy', 'Samsung Galaxy phones: release year', [
  ['Galaxy S', 2010], ['Galaxy S III', 2012], ['Galaxy S6', 2015], ['Galaxy S8', 2017], ['Galaxy S20', 2020],
  ['Galaxy S24', 2024],
]);
years('nintendo', 'Nintendo consoles: first release', [
  ['NES (as Famicom)', 1983], ['Game Boy', 1989], ['Nintendo 64', 1996], ['GameCube', 2001], ['Nintendo DS', 2004],
  ['Wii', 2006], ['Nintendo 3DS', 2011], ['Nintendo Switch 2', 2025],
]);
years('game-series', 'Game series: first game', [
  ['Street Fighter', 1987], ['Doom', 1993], ['Tomb Raider', 1996], ['The Sims', 2000], ['Call of Duty', 2003],
  ["Assassin's Creed", 2007], ['Clash of Clans', 2012], ['Elden Ring', 2022],
]);
years('supercars', 'Sports cars: launch year', [
  ['Porsche 911', 1964], ['Lamborghini Miura', 1966], ['Lamborghini Countach', 1974], ['Ferrari F40', 1987],
  ['McLaren F1', 1992], ['Bugatti Veyron', 2005], ['Tesla Roadster', 2008],
]);
years('workhorses', 'Cars and bikes: launch year', [
  ['Citroën 2CV', 1948], ['Honda Super Cub', 1958], ['Range Rover', 1970], ['Volkswagen Golf', 1974],
  ['Mazda MX-5', 1989], ['Honda CR-V', 1995], ['Nissan Leaf', 2010],
]);

/* ---------------------------------------------------------------- More films, TV, music and stories */

years('nolan', 'Christopher Nolan films: release year', [
  ['Memento', 2000], ['Batman Begins', 2005], ['The Dark Knight', 2008], ['Inception', 2010], ['Interstellar', 2014],
  ['Dunkirk', 2017], ['Tenet', 2020],
]);
years('ghibli', 'Studio Ghibli films: release year', [
  ['My Neighbor Totoro', 1988], ['Porco Rosso', 1992], ['Princess Mononoke', 1997], ['Spirited Away', 2001],
  ["Howl's Moving Castle", 2004], ['Ponyo', 2008], ['The Wind Rises', 2013], ['The Boy and the Heron', 2023],
]);
years('cartoon-series', 'Animated film series: first film', [
  ['Shrek', 2001], ['Madagascar', 2005], ['Kung Fu Panda', 2008], ['Despicable Me', 2010],
  ['Hotel Transylvania', 2012], ['Zootopia', 2016],
]);
years('potter-films', 'Wizarding World films: release year', [
  ["The Philosopher's Stone", 2001], ['The Prisoner of Azkaban', 2004], ['The Order of the Phoenix', 2007],
  ['The Half-Blood Prince', 2009], ['The Deathly Hallows, Part 2', 2011],
  ['Fantastic Beasts and Where to Find Them', 2016],
]);
years('best-picture', 'Best Picture Oscar winners: release year', [
  ['Gone with the Wind', 1939], ['Ben-Hur', 1959], ['The Sound of Music', 1965], ['Rocky', 1976], ['Gandhi', 1982],
  ['Forrest Gump', 1994], ['Gladiator', 2000], ['Slumdog Millionaire', 2008], ['Parasite', 2019],
]);
years('action-films', 'Action films: release year', [
  ['Dr. No', 1962], ['Enter the Dragon', 1973], ['The Terminator', 1984], ['Die Hard', 1988],
  ['Mission: Impossible', 1996], ['The Fast and the Furious', 2001], ['Taken', 2008], ['John Wick', 2014],
]);
years('horror', 'Scary films: release year', [
  ['Psycho', 1960], ['The Exorcist', 1973], ['Halloween', 1978], ['The Shining', 1980], ['Scream', 1996],
  ['The Ring', 2002], ['The Conjuring', 2013], ['Get Out', 2017],
]);
years('bollywood-2', 'Bollywood films: release year', [
  ['Mother India', 1957], ['Deewaar', 1975], ['Mr. India', 1987], ['Hum Aapke Hain Koun..!', 1994],
  ['Devdas (Shah Rukh Khan)', 2002], ['Om Shanti Om', 2007], ['Bajrangi Bhaijaan', 2015], ['Jawan', 2023],
]);
years('tv-2', 'TV shows: first aired', [
  ['Mr. Bean', 1990], ['The Sopranos', 1999], ['Prison Break', 2005], ['The Big Bang Theory', 2007],
  ['Sherlock', 2010], ['Narcos', 2015], ['Money Heist', 2017], ['Bridgerton', 2020],
]);
years('songs-2', 'Hit singles: release year', [
  ['Hey Jude (The Beatles)', 1968], ['Dancing Queen (ABBA)', 1976], ['Wonderwall (Oasis)', 1995],
  ['My Heart Will Go On (Celine Dion)', 1997], ['Umbrella (Rihanna)', 2007], ['Rolling in the Deep (Adele)', 2010],
  ['Uptown Funk', 2014], ['Blinding Lights (The Weeknd)', 2019],
]);
years('characters', 'Book characters: first appeared', [
  ['Robinson Crusoe', 1719], ["Frankenstein's monster", 1818], ['Sherlock Holmes', 1887], ['Peter Pan', 1902],
  ['Hercule Poirot', 1920], ['James Bond', 1953], ['Paddington Bear', 1958], ['Harry Potter', 1997],
]);

/* ---------------------------------------------------------------- More sport */

years('ballon', "Ballon d'Or: first win", [
  ['Johan Cruyff', 1971], ['Michel Platini', 1983], ['Ronaldo (Brazil)', 1997], ['Ronaldinho', 2005], ['Kaká', 2007],
  ['Lionel Messi', 2009], ['Luka Modrić', 2018], ['Karim Benzema', 2022],
]);
years('euro-cups', 'European Cup / Champions League: first win', [
  ['Real Madrid', 1956], ['AC Milan', 1963], ['Celtic', 1967], ['Ajax', 1971], ['Bayern Munich', 1974],
  ['Liverpool', 1977], ['Barcelona', 1992], ['Chelsea', 2012], ['Manchester City', 2023],
]);
years('t20-wc', "Men's T20 World Cup wins", [
  ["India's first win", 2007], ["Pakistan's win", 2009], ["West Indies' first win", 2012], ["Sri Lanka's win", 2014],
  ["Australia's win", 2021], ["India's second win", 2024],
]);
years('test-grounds', 'Cricket grounds: first Test match', [
  ['Melbourne Cricket Ground', 1877], ["Lord's", 1884], ['Eden Gardens, Kolkata', 1934],
  ['National Stadium, Karachi', 1955], ['Gaddafi Stadium, Lahore', 1959], ['Sharjah', 2002], ['Dubai', 2010],
]);
years('winter-olympics', 'Winter Olympics hosts', [
  ['Chamonix', 1924], ['Oslo', 1952], ['Sapporo', 1972], ['Calgary', 1988], ['Nagano', 1998],
  ['Salt Lake City', 2002], ['Vancouver', 2010], ['Sochi', 2014], ['Beijing', 2022],
]);
years('ipl', 'IPL: first title', [
  ['Rajasthan Royals', 2008], ['Chennai Super Kings', 2010], ['Mumbai Indians', 2013], ['Sunrisers Hyderabad', 2016],
  ['Gujarat Titans', 2022], ['Royal Challengers Bengaluru', 2025],
]);
add('test-top', 'Highest score in a Test innings', ['Most', 'Fewest'], [
  ['Brian Lara', 400], ['Mahela Jayawardene', 374], ['Hanif Mohammad', 337], ['Virender Sehwag', 319],
  ['Javed Miandad', 280], ['Virat Kohli', 254], ['MS Dhoni', 224],
], { dir: 'desc', unit: ' runs', cmp: 'scored fewer than', gap: 17, note: 'Career best in Tests (all retired from Tests).' });
add('test-hundreds', 'Test hundreds (career)', ['Most', 'Fewest'], [
  ['Sachin Tendulkar', 51], ['Jacques Kallis', 45], ['Kumar Sangakkara', 38], ['Brian Lara', 34], ['Don Bradman', 29],
  ['Inzamam-ul-Haq', 25], ['Saeed Anwar', 11],
], { dir: 'desc', cmp: 'made fewer than', note: 'Career Test hundreds (all retired).' });
add('olympic-golds', 'Olympic gold medals (career)', ['Most', 'Fewest'], [
  ['Michael Phelps', 23], ['Carl Lewis', 9], ['Usain Bolt', 8], ['Nadia Comăneci', 5], ['Jesse Owens', 4],
  ['Kelly Holmes', 2],
], { dir: 'desc', cmp: 'won fewer than', note: 'Career Olympic golds (all retired).' });
add('athletics-distance', "Men's athletics: world record", ['Shortest', 'Longest'], [
  ['High jump', 2.45], ['Pole vault', 6.3, 'about 6.3 m'], ['Long jump', 8.95], ['Triple jump', 18.29],
  ['Shot put', 23.56], ['Hammer throw', 86.74], ['Javelin', 98.48],
], { unit: ' m', cmp: 'goes farther than', note: 'World Athletics records as of 2025.' });
add('athlete-height', 'Sports stars: height', ['Shortest', 'Tallest'], [
  ['Simone Biles', 1.42], ['Lionel Messi', 1.7, '1.70 m'], ['Cristiano Ronaldo', 1.87], ['Usain Bolt', 1.95],
  ['LeBron James', 2.06], ['Mohammad Irfan (cricketer)', 2.16], ['Yao Ming', 2.29],
], { unit: ' m', cmp: 'is taller than', gap: 0.07, note: 'Commonly listed heights.' });
add('boxing-weights', 'Boxing: weight limits', ['Lightest', 'Heaviest'], [
  ['Flyweight', 50.8], ['Featherweight', 57.2], ['Lightweight', 61.2], ['Welterweight', 66.7], ['Middleweight', 72.6],
  ['Light heavyweight', 79.4], ['Cruiserweight', 90.7],
], { unit: ' kg', cmp: 'is heavier than', gap: 3.9, note: 'Professional limits for men, rounded.' });
add('net-heights', 'Sports: how high is it?', ['Lowest', 'Highest'], [
  ['Table tennis net', 15.25, '15.25 cm'], ['Cricket stumps', 71.1, '71.1 cm'], ['Tennis net', 91.4, '91.4 cm'],
  ['Badminton net', 155, '1.55 m'], ['Field hockey crossbar', 214, '2.14 m'], ['Football crossbar', 244, '2.44 m'],
  ['Basketball hoop', 305, '3.05 m'],
], { cmp: 'is higher than', note: 'Standard heights (tennis at the centre, badminton at the posts).' });
add('snooker', 'Snooker balls: points', ['Fewest', 'Most'], [
  ['Red', 1], ['Yellow', 2], ['Green', 3], ['Brown', 4], ['Blue', 5], ['Pink', 6], ['Black', 7],
], { cmp: 'is worth more than' });
add('card-hands', 'Five-card hands: how rare', ['Most common', 'Rarest'], [
  ['One pair', 2.37, '1 in 2.4'], ['Two pair', 21, '1 in 21'], ['Three of a kind', 47, '1 in 47'],
  ['Straight', 255, '1 in 255'], ['Flush', 509, '1 in 509'], ['Full house', 694, '1 in 694'],
  ['Four of a kind', 4165, '1 in 4,165'], ['Straight flush', 72193, '1 in 72,193'],
  ['Royal flush', 649740, '1 in 649,740'],
], { cmp: 'is rarer than', note: 'Chance of being dealt it in five cards.' });
add('scrabble', 'English Scrabble tiles: points', ['Fewest', 'Most'], [
  ['E', 1], ['D', 2], ['B', 3], ['F', 4], ['K', 5], ['J', 8], ['Q', 10],
], { cmp: 'is worth more than' });

/* ---------------------------------------------------------------- More places */

add('seven-summits', 'Highest mountain on each continent', ['Highest', 'Lowest'], [
  ['Everest (Asia)', 8849], ['Aconcagua (South America)', 6961], ['Denali (North America)', 6190],
  ['Kilimanjaro (Africa)', 5895], ['Elbrus (Europe)', 5642], ['Vinson (Antarctica)', 4892],
  ['Kosciuszko (Australia)', 2228],
], { dir: 'desc', unit: ' m', cmp: 'is lower than', gap: 250 });
add('rivers-americas', 'Rivers of the Americas: length', ['Longest', 'Shortest'], [
  ['Amazon', 6400], ['Mississippi', 3770], ['Rio Grande', 3050], ['Colorado', 2330], ['Hudson', 507], ['Niagara', 58],
], { dir: 'desc', unit: ' km', cmp: 'is shorter than', note: 'Approximate lengths.' });
add('lake-depth', 'Lakes: deepest point', ['Deepest', 'Shallowest'], [
  ['Baikal', 1642], ['Tanganyika', 1470], ['Caspian Sea', 1025], ['Crater Lake', 594], ['Superior', 406],
  ['Loch Ness', 230], ['Victoria', 81],
], { dir: 'desc', unit: ' m', cmp: 'is shallower than' });
add('canals', 'Canals: length', ['Shortest', 'Longest'], [
  ['Corinth Canal', 6.4], ['Panama Canal', 82], ['Kiel Canal', 98], ['Suez Canal', 193], ['Erie Canal', 584],
  ['Grand Canal (China)', 1776],
], { unit: ' km', cmp: 'is longer than' });
add('tunnels', 'Tunnels: length', ['Shortest', 'Longest'], [
  ['Khojak Tunnel (Pakistan)', 3.9], ['Mont Blanc Tunnel', 11.6], ['Laerdal Tunnel (Norway)', 24.5],
  ['Channel Tunnel', 50.5], ['Gotthard Base Tunnel', 57.1],
], { unit: ' km', cmp: 'is longer than' });
add('bridge-spans', 'Bridges: longest span', ['Shortest', 'Longest'], [
  ['Tower Bridge', 61], ['Sydney Harbour Bridge', 503], ['Bosphorus Bridge', 1074], ['Golden Gate Bridge', 1280],
  ['Akashi Kaikyo Bridge', 1991],
], { unit: ' m', cmp: 'has a longer span than', note: 'Main span only.' });
add('floors', 'Skyscrapers: floors above ground', ['Fewest', 'Most'], [
  ['Flatiron Building', 22], ['Petronas Towers', 88], ['Empire State Building', 102], ['Shanghai Tower', 128],
  ['Burj Khalifa', 163], ['Chrysler Building', 77],
], { unit: ' floors', cmp: 'has more floors than' });
add('neighbours', 'Countries: how many land neighbours', ['Most', 'Fewest'], [
  ['China', 14], ['Brazil', 10], ['Germany', 9], ['Pakistan', 4], ['United States', 2], ['Portugal', 1],
], { dir: 'desc', cmp: 'has fewer neighbours than', note: 'Land borders; Brazil counts French Guiana.' });
add('latitude', 'Cities: from north to south', ['Northernmost', 'Southernmost'], [
  ['Reykjavík', 64.1, '64° N'], ['London', 51.5, '51.5° N'], ['Istanbul', 41, '41° N'], ['Karachi', 24.9, '25° N'],
  ['Singapore', 1.35, '1° N'], ['Rio de Janeiro', -22.9, '23° S'], ['Sydney', -33.9, '34° S'],
], { dir: 'desc', cmp: 'is south of', gap: 9, note: 'Latitude.' });
add('longitude', 'Cities: from west to east', ['Westernmost', 'Easternmost'], [
  ['Honolulu', -157.9, '158° W'], ['Los Angeles', -118.2, '118° W'], ['New York', -74, '74° W'],
  ['London', -0.1, '0°'], ['Cairo', 31.2, '31° E'], ['Karachi', 67, '67° E'], ['Tokyo', 139.7, '140° E'],
  ['Auckland', 174.8, '175° E'],
], { cmp: 'is east of', gap: 30, note: 'Longitude.' });
add('us-cities', 'US cities: population', ['Most people', 'Fewest people'], [
  ['New York City', 8.8], ['Los Angeles', 3.9], ['Chicago', 2.75], ['Houston', 2.3], ['Phoenix', 1.61],
  ['San Francisco', 0.87, '870,000'], ['Boston', 0.68, '680,000'], ['Miami', 0.44, '440,000'],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: '2020 census, city proper.' });
add('india-states', 'Indian states: area', ['Biggest', 'Smallest'], [
  ['Rajasthan', 342239], ['Uttar Pradesh', 240928], ['Gujarat', 196024], ['Tamil Nadu', 130058],
  ['West Bengal', 88752], ['Punjab (India)', 50362], ['Kerala', 38863], ['Goa', 3702],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('tiny-countries', 'Tiny countries: area', ['Smallest', 'Biggest'], [
  ['Vatican City', 0.49], ['Monaco', 2.08], ['Nauru', 21], ['San Marino', 61], ['Liechtenstein', 160],
  ['Maldives', 298], ['Andorra', 468],
], { fmt: 'area', cmp: 'is bigger than' });
add('area-africa', 'African countries: area', ['Biggest', 'Smallest'], [
  ['Algeria', 2381700], ['Libya', 1759500], ['Nigeria', 923800], ['Kenya', 580400], ['Ghana', 238500],
  ['Rwanda', 26300], ['Mauritius', 2040],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('area-americas', 'Countries in the Americas: area', ['Biggest', 'Smallest'], [
  ['Mexico', 1964400], ['Peru', 1285200], ['Chile', 756100], ['Paraguay', 406800], ['Cuba', 109900],
  ['Jamaica', 10990], ['Barbados', 430],
], { dir: 'desc', fmt: 'area', cmp: 'is smaller than' });
add('pop-middle-east', 'Middle Eastern countries: population', ['Most people', 'Fewest people'], [
  ['Iran', 91.6], ['Iraq', 46], ['Syria', 24.7], ['Jordan', 11.6], ['Oman', 5.3], ['Qatar', 3.05], ['Bahrain', 1.6],
], { dir: 'desc', fmt: 'millions', cmp: 'has fewer people than', note: 'UN World Population Prospects, 2024 estimates.' });
add('gdp', 'Countries: size of the economy', ['Biggest', 'Smallest'], [
  ['United States', 29300000000000, '$29.3 trillion'], ['China', 18700000000000, '$18.7 trillion'],
  ['Germany', 4750000000000, '$4.75 trillion'], ['Brazil', 2190000000000, '$2.19 trillion'],
  ['Saudi Arabia', 1250000000000, '$1.25 trillion'], ['Pakistan', 373000000000, '$373 billion'],
  ['Sri Lanka', 99600000000, '$99.6 billion'], ['Maldives', 7040000000, '$7.04 billion'],
], { dir: 'desc', cmp: 'has a smaller economy than', note: 'GDP in 2024, World Bank.' });
add('gdp-head', 'Countries: income per person', ['Highest', 'Lowest'], [
  ['Switzerland', 108000], ['United States', 86200], ['United Kingdom', 53600], ['Japan', 33800], ['China', 13300],
  ['India', 2590], ['Pakistan', 1480], ['Afghanistan', 417],
], { dir: 'desc', fmt: 'usd', cmp: 'is poorer per person than', note: 'GDP per person in 2024, World Bank.' });
add('density', 'Countries: people per km²', ['Most crowded', 'Emptiest'], [
  ['Singapore', 8329], ['Bangladesh', 1333], ['India', 488], ['Pakistan', 326], ['China', 150], ['United States', 37],
  ['Australia', 3.5], ['Mongolia', 2.3],
], { dir: 'desc', cmp: 'is less crowded than', note: 'World Bank, 2024.' });
add('life-expectancy', 'Countries: life expectancy', ['Longest', 'Shortest'], [
  ['Japan', 84], ['China', 78], ['India', 72.2], ['Pakistan', 67.8], ['Nigeria', 54.6],
], { dir: 'desc', unit: ' years', cmp: 'has a shorter life expectancy than', gap: 4, note: 'At birth, World Bank, 2024.' });
add('urban', 'Countries: share living in cities', ['Highest', 'Lowest'], [
  ['Kuwait', 100], ['United Kingdom', 83], ['China', 66], ['Pakistan', 39], ['Sri Lanka', 20],
], { dir: 'desc', unit: '%', cmp: 'is less urban than', gap: 8, note: 'World Bank, 2024.' });
add('exchange', 'One US dollar buys...', ['Fewest', 'Most'], [
  ['Kuwaiti dinars', 0.31], ['Saudi riyals', 3.75], ['Indian rupees', 84], ['Japanese yen', 151],
  ['Pakistani rupees', 279], ['Indonesian rupiah', 15855],
], { cmp: 'is worth less than', note: 'Average exchange rates for 2024, World Bank.' });

/* ---------------------------------------------------------------- More science and nature */

add('day-length', 'Space: length of one spin', ['Shortest', 'Longest'], [
  ['Jupiter', 9.9, '9.9 hours'], ['Neptune', 16.1, '16 hours'], ['Earth', 23.9, '24 hours'],
  ['Pluto', 153, '6.4 days'], ['The Moon', 656, '27 days'], ['Mercury', 1408, '59 days'], ['Venus', 5833, '243 days'],
], { cmp: 'spins slower than', note: 'Rotation measured against the stars (NASA), rounded.' });
add('star-distance', 'Stars: distance from Earth', ['Nearest', 'Farthest'], [
  ['The Sun', 1.58e-05, '8 light-minutes'], ['Proxima Centauri', 4.24, '4.2 light-years'],
  ['Sirius', 8.6, '8.6 light-years'], ['Vega', 25, '25 light-years'], ['Aldebaran', 65, '65 light-years'],
  ['Polaris (the North Star)', 440, 'about 440 light-years'], ['Rigel', 860, 'about 860 light-years'],
], { cmp: 'is farther than', note: 'Approximate distances.' });
add('density-stuff', 'How dense it is', ['Lightest', 'Densest'], [
  ['Cork', 0.24], ['Water', 1], ['Aluminium', 2.7], ['Iron', 7.87], ['Lead', 11.3], ['Mercury (the metal)', 13.5],
  ['Gold', 19.3],
], { unit: ' g/cm³', cmp: 'is denser than', note: 'At room temperature.' });
add('boiling', 'Boiling points', ['Lowest', 'Highest'], [
  ['Helium', -269], ['Nitrogen', -196], ['Alcohol (ethanol)', 78], ['Water', 100], ['Mercury (the metal)', 357],
  ['Lead', 1749], ['Iron', 2861],
], { unit: ' °C', cmp: 'boils hotter than', gap: 20, note: 'At normal pressure, rounded.' });
add('mohs', 'Hardness (Mohs scale)', ['Softest', 'Hardest'], [
  ['Talc', 1], ['Calcite', 3], ['Window glass', 5.5], ['Quartz', 7], ['Topaz', 8], ['Ruby', 9], ['Diamond', 10],
], { cmp: 'is harder than', note: 'Window glass is approximate.' });
add('ph', 'Acid or alkali (pH)', ['Most acidic', 'Most alkaline'], [
  ['Stomach acid', 1.5, 'about 1.5'], ['Lemon juice', 2.3, 'about 2.3'], ['Black coffee', 5, 'about 5'],
  ['Pure water', 7, '7'], ['Baking soda in water', 8.3, 'about 8.3'], ['Bleach', 12.5, 'about 12.5'],
], { cmp: 'is less acidic than', gap: 0.7, note: 'Typical values; samples vary.' });
add('sound-speed', 'Speed of sound through...', ['Slowest', 'Fastest'], [
  ['Air', 343], ['Helium', 1007], ['Water', 1480], ['Steel', 5960], ['Diamond', 12000],
], { unit: ' m/s', cmp: 'carries sound faster than', note: 'Approximate, at room temperature.' });
add('hearing', 'Highest pitch they can hear', ['Lowest', 'Highest'], [
  ['Elephant', 12], ['Human', 20], ['Dog', 45], ['Cat', 64], ['Bottlenose dolphin', 150],
], { unit: ' kHz', cmp: 'hears higher than', note: 'Approximate upper limits.' });
add('heart-rate', 'Heartbeats a minute', ['Slowest', 'Fastest'], [
  ['Horse', 36], ['Adult human', 70], ['Cat', 130], ['Mouse', 600], ['Hummingbird (flying)', 1200, 'about 1,200'],
], { cmp: 'has a faster heartbeat than', note: 'Typical resting rates; the hummingbird is flying.' });
add('birth-weight', 'Newborn animals: weight', ['Lightest', 'Heaviest'], [
  ['Kangaroo', 1, 'about 1 g'], ['Giant panda', 100, 'about 100 g'], ['Lion', 1400, 'about 1.4 kg'],
  ['Human', 3400, 'about 3.4 kg'], ['African elephant', 100000, 'about 100 kg'],
  ['Blue whale', 2500000, 'about 2.5 tonnes'],
], { cmp: 'is heavier than', note: 'Typical birth weights, rounded.' });
add('hatching', 'Eggs: days until they hatch', ['Quickest', 'Longest'], [
  ['House sparrow', 12], ['Pigeon', 18], ['Chicken', 21], ['Duck', 28], ['Ostrich', 42], ['Emperor penguin', 65],
  ['Wandering albatross', 78],
], { unit: ' days', cmp: 'takes longer than', note: 'Typical incubation.' });
add('dinosaurs', 'Dinosaurs: length', ['Shortest', 'Longest'], [
  ['Compsognathus', 1], ['Velociraptor', 2], ['Stegosaurus', 7], ['Tyrannosaurus rex', 12], ['Diplodocus', 26],
  ['Argentinosaurus', 33],
], { unit: ' m', cmp: 'is longer than', note: 'Approximate adult lengths from fossils.' });
add('tiny-things', 'Very small things', ['Smallest', 'Biggest'], [
  ['Atom', 0.1, 'about 0.1 nanometres'], ['Width of DNA', 2, '2 nanometres'],
  ['Coronavirus', 100, 'about 100 nanometres'], ['E. coli bacterium', 2000, 'about 2 micrometres'],
  ['Red blood cell', 7500, 'about 7.5 micrometres'], ['Thickness of a human hair', 75000, 'about 75 micrometres'],
  ['Grain of sand', 500000, 'about 0.5 mm'], ['Ant', 5000000, 'about 5 mm'],
], { cmp: 'is bigger than', note: 'Typical sizes.' });
add('body-count', 'Count the body', ['Fewest', 'Most'], [
  ['Chambers in the heart', 4], ['Milk teeth', 20], ['Ribs', 24], ['Vertebrae at birth', 33],
  ['Chromosomes in a cell', 46], ['Bones in an adult', 206], ['Muscles', 600, 'over 600'],
], { cmp: 'is more than', note: 'Usual numbers for a person.' });
add('organs', 'Human organs: weight', ['Lightest', 'Heaviest'], [
  ['Eyeball', 7.5, 'about 7.5 g'], ['Kidney', 140, 'about 140 g'], ['Heart', 300, 'about 300 g'],
  ['Brain', 1350, 'about 1.35 kg'], ['Skin', 4000, 'about 4 kg'],
], { cmp: 'is heavier than', note: 'Typical adult weights, rounded.' });

/* ---------------------------------------------------------------- More food and everyday things */

add('sugar', 'Sugar in 100 g', ['Least', 'Most'], [
  ['Broccoli', 1.7], ['Strawberries', 4.9], ['Orange', 9.4], ['Banana', 12.2], ['Ketchup', 22],
  ['Milk chocolate', 52], ['Honey', 82],
], { unit: ' g', cmp: 'has more sugar than', note: 'Per 100 g, USDA values, rounded.' });
add('vitamin-c', 'Vitamin C in 100 g', ['Least', 'Most'], [
  ['Apple', 4.6], ['Banana', 8.7], ['Tomato', 14], ['Orange', 53], ['Kiwi', 93], ['Red bell pepper', 128],
  ['Guava', 228],
], { unit: ' mg', cmp: 'has more vitamin C than', note: 'Raw, per 100 g, USDA values, rounded.' });
add('water-content', 'How much of it is water', ['Least', 'Most'], [
  ['Peanuts', 6], ['Butter', 16], ['Cheddar cheese', 37], ['Cooked chicken breast', 65], ['Banana', 75],
  ['Apple', 86], ['Cucumber', 95],
], { unit: '%', cmp: 'is wetter than', gap: 8, note: 'USDA values, rounded.' });
add('fibre', 'Fibre in 100 g', ['Least', 'Most'], [
  ['Cooked white rice', 0.4], ['Tomato', 1.2], ['Apple', 2.4], ['Avocado', 6.7], ['Cooked lentils', 7.9],
  ['Almonds', 12.5], ['Chia seeds', 34],
], { unit: ' g', cmp: 'has more fibre than', note: 'Per 100 g, USDA values, rounded.' });
add('water-footprint', 'Water needed to produce it', ['Least', 'Most'], [
  ['Cup of tea', 30], ['Cup of coffee', 130], ['1 kg of tomatoes', 214], ['1 kg of rice', 2500],
  ['1 kg of chicken', 4300], ['1 kg of beef', 15400],
], { unit: ' litres', cmp: 'needs more water than', note: 'Rounded world averages (Water Footprint Network); estimates vary.' });
add('burn', 'Calories burned in an hour', ['Fewest', 'Most'], [
  ['Sleeping', 65, 'about 65 kcal'], ['Desk work', 105, 'about 105 kcal'],
  ['Walking (5 km/h)', 245, 'about 245 kcal'], ['Playing cricket', 335, 'about 335 kcal'],
  ['Running (10 km/h)', 690, 'about 690 kcal'],
], { unit: ' kcal', cmp: 'burns more than', note: 'Rough figures for a 70 kg adult.' });
add('strings', 'Instruments: strings', ['Fewest', 'Most'], [
  ['Violin', 4], ['Guitar', 6], ['Twelve-string guitar', 12], ['Concert harp', 47],
  ['Piano', 230, 'about 230 strings'],
], { unit: ' strings', cmp: 'has more strings than', note: 'Standard instruments.' });
add('anniversaries', 'Wedding anniversaries', ['Fewest years', 'Most years'], [
  ['Paper', 1, '1 year'], ['Wood', 5], ['Tin', 10], ['China', 20], ['Silver', 25], ['Ruby', 40], ['Gold', 50],
  ['Diamond', 60],
], { unit: ' years', cmp: 'is longer than', note: 'Traditional names.' });
add('alphabets', 'Alphabets: how many letters', ['Fewest', 'Most'], [
  ['Hawaiian', 13], ['Italian', 21], ['Greek', 24], ['Arabic', 28], ['Russian', 33], ['Urdu', 39, 'about 39 letters'],
], { unit: ' letters', cmp: 'has more letters than', note: 'Urdu is counted as 36 to 40 by different sources.' });
add('members', 'How many member countries', ['Fewest', 'Most'], [
  ['G7', 7], ['SAARC', 8], ['European Union', 27], ['NATO', 32], ['Organisation of Islamic Cooperation', 57],
  ['United Nations', 193],
], { cmp: 'has more members than', note: 'As of 2025.' });

/* ---------------------------------------------------------------- Pakistan, continued */

add('pk-notes', 'Rupee notes: which place is on the back?', ['Smallest note', 'Biggest note'], [
  ['Khyber Pass', 10, 'Rs 10'], ['Mohenjo-daro', 20, 'Rs 20'], ['K2', 50, 'Rs 50'],
  ['Ziarat Residency', 100, 'Rs 100'], ['Badshahi Mosque', 500, 'Rs 500'],
  ['Islamia College, Peshawar', 1000, 'Rs 1,000'], ['Faisal Mosque', 5000, 'Rs 5,000'],
], { cmp: 'is on a bigger note than', note: 'State Bank of Pakistan notes, 2005 series.', ...pk });
add('pk-old-money', 'Old money, before 1961', ['Smallest', 'Largest'], [
  ['Pie', 1, '1/192 of a rupee'], ['Paisa', 3, '1/64 of a rupee'], ['Anna', 12, '1/16 of a rupee'],
  ['Duanni', 24, '2 annas'], ['Chawanni', 48, '4 annas'], ['Athanni', 96, '8 annas'], ['Rupee', 192, '16 annas'],
], { cmp: 'is worth more than', note: 'One rupee was 16 annas, 64 paisa or 192 pies.', ...pk });
add('pk-islamic-months', 'Islamic months: through the year', ['Earliest', 'Latest'], [
  ['Muharram', 1, '1st month'], ['Safar', 2, '2nd month'], ['Rabi-ul-Awwal', 3, '3rd month'],
  ['Rajab', 7, '7th month'], ['Shaban', 8, '8th month'], ['Ramzan', 9, '9th month'], ['Shawwal', 10, '10th month'],
  ['Zilhaj', 12, '12th month'],
], { cmp: 'comes later than', gap: 1, ...pk });
add('pk-desi-months', 'Desi months: starting from Chet', ['Earliest', 'Latest'], [
  ['Chet', 1, 'from mid-March'], ['Vaisakh', 2, 'from mid-April'], ['Jeth', 3, 'from mid-May'],
  ['Harh', 4, 'from mid-June'], ['Sawan', 5, 'from mid-July'], ['Bhadon', 6, 'from mid-August'],
  ['Katak', 8, 'from mid-October'], ['Poh', 10, 'from mid-December'], ['Phagun', 12, 'from mid-February'],
], { cmp: 'comes later than', gap: 1, note: 'The Punjabi calendar; each month starts around the middle of an English one.', ...pk });
add('pk-surahs', 'Surahs: order in the Quran', ['First', 'Last'], [
  ['Al-Fatiha', 1, '1st'], ['Al-Baqarah', 2, '2nd'], ['Yusuf', 12, '12th'], ['Al-Kahf', 18, '18th'],
  ['Ya-Sin', 36, '36th'], ['Ar-Rahman', 55, '55th'], ['Al-Mulk', 67, '67th'], ['An-Nas', 114, '114th'],
], { cmp: 'comes after', ...pk });
add('pk-army', 'Pakistan Army ranks', ['Lowest', 'Highest'], [
  ['Second Lieutenant', 1, '1st officer rank'], ['Captain', 3, '3rd'], ['Major', 4, '4th'], ['Colonel', 6, '6th'],
  ['Brigadier', 7, '7th'], ['Major General', 8, '8th'], ['Lieutenant General', 9, '9th'], ['General', 10, '10th'],
], { cmp: 'outranks', gap: 1, note: 'Officer ranks, counted from Second Lieutenant.', ...pk });
add('pk-police', 'Police ranks', ['Lowest', 'Highest'], [
  ['Constable', 1, '1st rank'], ['Head Constable', 2, '2nd'], ['ASI (Assistant Sub-Inspector)', 3, '3rd'],
  ['SI (Sub-Inspector)', 4, '4th'], ['Inspector', 5, '5th'], ['DSP', 6, '6th'], ['SP', 7, '7th'], ['SSP', 8, '8th'],
  ['DIG', 9, '9th'],
], { cmp: 'outranks', gap: 1, note: 'Provincial police, counted from Constable.', ...pk });
add('pk-assemblies', 'Assemblies: total seats', ['Most', 'Fewest'], [
  ['Punjab Assembly', 371], ['National Assembly', 336], ['Sindh Assembly', 168], ['Khyber Pakhtunkhwa Assembly', 145],
  ['Senate', 96], ['Balochistan Assembly', 65],
], { dir: 'desc', unit: ' seats', cmp: 'has fewer seats than', note: 'Including reserved seats.', ...pk });
add('pk-literacy', 'Provinces: literacy rate', ['Highest', 'Lowest'], [
  ['Islamabad Capital Territory', 84], ['Punjab', 66.3], ['Sindh', 57.5], ['Khyber Pakhtunkhwa', 51.1],
  ['Balochistan', 42],
], { dir: 'desc', unit: '%', cmp: 'has lower literacy than', gap: 6, note: '2023 census, people aged 10 and over.', ...pk });
add('pk-north-south', 'Pakistani cities: from north to south', ['Northernmost', 'Southernmost'], [
  ['Gilgit', 35.9, '35.9° N'], ['Peshawar', 34, '34.0° N'], ['Gujranwala', 32.2, '32.2° N'],
  ['Multan', 30.2, '30.2° N'], ['Rahim Yar Khan', 28.4, '28.4° N'], ['Hyderabad', 25.4, '25.4° N'],
  ['Thatta', 24.7, '24.7° N'],
], { dir: 'desc', cmp: 'is south of', gap: 0.6, note: 'Latitude.', ...pk });
add('pk-west-east', 'Pakistani cities: from west to east', ['Westernmost', 'Easternmost'], [
  ['Gwadar', 62.3, '62.3° E'], ['Turbat', 63.1, '63.1° E'], ['Quetta', 67, '67.0° E'], ['Sukkur', 68.9, '68.9° E'],
  ['Peshawar', 71.5, '71.5° E'], ['Islamabad', 73.1, '73.1° E'], ['Lahore', 74.4, '74.4° E'],
  ['Skardu', 75.6, '75.6° E'],
], { cmp: 'is east of', gap: 0.7, note: 'Longitude.', ...pk });
add('pk-khi-world', 'Distance from Karachi (straight line)', ['Closest', 'Farthest'], [
  ['Muscat', 865], ['Lahore', 1030], ['Dubai', 1180], ['Makkah', 2800], ['Istanbul', 3940], ['London', 6330],
  ['Toronto', 11660],
], { unit: ' km', cmp: 'is farther than', note: 'Great-circle distance, rounded.', ...pk });
add('pk-isb-world', 'Distance from Islamabad (straight line)', ['Closest', 'Farthest'], [
  ['Kabul', 370], ['Karachi', 1140], ['Dubai', 1950], ['Beijing', 3880], ['London', 6030], ['Sydney', 11080],
], { unit: ' km', cmp: 'is farther than', note: 'Great-circle distance, rounded.', ...pk });
add('pk-isb-road', 'Road distance from Islamabad', ['Closest', 'Farthest'], [
  ['Murree', 55], ['Abbottabad', 110], ['Mingora (Swat)', 240], ['Lahore', 375], ['Multan', 540], ['Quetta', 890],
  ['Karachi', 1410], ['Peshawar', 185],
], { unit: ' km', cmp: 'is farther than', note: 'Approximate distance by road.', ...pk });
add('pk-kkh', 'Up the Karakoram Highway from Hasan Abdal', ['First', 'Last'], [
  ['Abbottabad', 70], ['Besham', 205], ['Chilas', 420], ['Gilgit', 540], ['Karimabad (Hunza)', 630],
  ['Khunjerab Pass', 800],
], { unit: ' km', cmp: 'comes after', note: 'Approximate distance by road.', ...pk });
add('pk-m2', 'Lahore to Islamabad on the M-2', ['First', 'Last'], [
  ['Sheikhupura', 40], ['Pindi Bhattian', 120], ['Bhera', 195], ['Kallar Kahar', 250], ['Chakri', 320],
], { unit: ' km', cmp: 'comes after', note: 'Approximate distance from Lahore.', ...pk });
years('pk-presidents', 'Presidents of Pakistan: took office', [
  ['Iskander Mirza', 1956], ['Ayub Khan', 1958], ['Yahya Khan', 1969], ['Zia-ul-Haq', 1978],
  ['Ghulam Ishaq Khan', 1988], ['Farooq Leghari', 1993], ['Pervez Musharraf', 2001],
  ['Asif Ali Zardari (first term)', 2008], ['Arif Alvi', 2018],
], pk);
years('pk-universities', 'Colleges and universities of Pakistan: founded', [
  ['King Edward Medical University', 1860], ['Government College Lahore', 1864], ['Islamia College, Peshawar', 1913],
  ['UET Lahore', 1921], ['University of Karachi', 1951], ['Quaid-i-Azam University', 1967], ['GIK Institute', 1993],
  ['FAST-NUCES', 2000],
], pk);
born('pk-cricketers-2', 'Pakistani cricketers', [
  ['Fazal Mahmood', 1927], ['Zaheer Abbas', 1947], ['Abdul Qadir', 1955], ['Rashid Latif', 1968],
  ['Abdul Razzaq', 1979], ['Kamran Akmal', 1982], ['Fakhar Zaman', 1990], ['Shadab Khan', 1998],
  ['Naseem Shah', 2003],
], pk);
born('pk-writers', 'Pakistani writers', [
  ['Patras Bokhari', 1898], ['Saadat Hasan Manto', 1912], ['Mushtaq Ahmad Yusufi', 1923], ['Ashfaq Ahmed', 1925],
  ['Bano Qudsia', 1928], ['Mustansar Hussain Tarar', 1939], ['Mohsin Hamid', 1971], ['Umera Ahmad', 1976],
], pk);
born('pk-actors', 'Pakistani actors', [
  ['Mohammad Ali', 1931], ['Waheed Murad', 1938], ['Nadeem Baig', 1941], ['Bushra Ansari', 1956],
  ['Shaan Shahid', 1971], ['Saba Qamar', 1984],
], pk);
born('pk-singers', 'Pakistani singers', [
  ['Ahmed Rushdi', 1934], ['Attaullah Khan Esakhelvi', 1951], ['Alamgir', 1955], ['Sajjad Ali', 1966],
  ['Ali Azmat', 1970], ['Hadiqa Kiani', 1974], ['Shehzad Roy', 1977], ['Asim Azhar', 1996],
], pk);
born('pk-saints', 'Sufi saints and poets', [
  ['Data Ganj Bakhsh', 1009, 'c. 1009'], ['Shah Hussain', 1538], ['Sultan Bahu', 1630], ['Bulleh Shah', 1680],
  ['Shah Abdul Latif Bhittai', 1689], ['Waris Shah', 1722], ['Sachal Sarmast', 1739], ['Khwaja Ghulam Farid', 1845],
], pk);
add('pk-test-top', 'Pakistan: highest Test score', ['Most', 'Fewest'], [
  ['Hanif Mohammad', 337], ['Younis Khan', 313], ['Javed Miandad', 280], ['Wasim Akram', 257],
  ['Mohammad Yousuf', 223], ['Saeed Anwar', 188], ['Shahid Afridi', 156],
], { dir: 'desc', unit: ' runs', cmp: 'scored fewer than', gap: 20, note: 'Career best in Tests (all retired).', ...pk });
add('pk-tests-played', 'Test matches for Pakistan', ['Most', 'Fewest'], [
  ['Javed Miandad', 124], ['Wasim Akram', 104], ['Imran Khan', 88], ['Misbah-ul-Haq', 75], ['Saeed Anwar', 55],
  ['Shoaib Akhtar', 46], ['Shahid Afridi', 27],
], { dir: 'desc', cmp: 'played fewer than', note: 'Career Tests (all retired).', ...pk });
add('pk-odis-played', 'One-day internationals played (career)', ['Most', 'Fewest'], [
  ['Shahid Afridi', 398], ['Wasim Akram', 356], ['Younis Khan', 265], ['Javed Miandad', 233], ['Imran Khan', 175],
  ['Umar Gul', 130], ['Zaheer Abbas', 62],
], { dir: 'desc', cmp: 'played fewer than', note: 'Career ODIs (all retired).', ...pk });
add('pk-squash', 'Squash: British Open titles', ['Most', 'Fewest'], [
  ['Jahangir Khan', 10], ['Geoff Hunt', 8], ['Hashim Khan', 7], ['Jansher Khan', 6], ['Azam Khan', 4],
  ['Qamar Zaman', 1],
], { dir: 'desc', cmp: 'won fewer than', note: "Men's singles titles.", ...pk });
add('pk-lakes', 'Lakes and dams: height above sea level', ['Lowest', 'Highest'], [
  ['Keenjhar Lake', 15], ['Kallar Kahar Lake', 457], ['Lake Saiful Muluk', 3224], ['Sheosar Lake', 4142],
  ['Satpara Lake', 2636],
], { unit: ' m', cmp: 'is higher than', note: 'Approximate elevations.', ...pk });
years('pk-before', 'Before Pakistan', [
  ['Muhammad bin Qasim takes Sindh', 712], ['Nadir Shah sacks Delhi', 1739], ['Ranjit Singh takes Lahore', 1799],
  ['British annex Punjab', 1849], ['War of Independence', 1857], ['All-India Muslim League founded', 1906],
  ["Allama Iqbal's Allahabad address", 1930], ['Lahore Resolution', 1940],
], pk);
years('pk-apps', 'Pakistani websites and apps: launched', [
  ['PakWheels', 2003], ['Zameen.com', 2006], ['Easypaisa', 2009], ['Bykea', 2016], ['Raast', 2021], ['Daraz', 2012],
], pk);
years('pk-space', 'Pakistan in space', [
  ['SUPARCO founded', 1961], ['Badr-1, first satellite', 1990], ['Paksat-1R', 2011],
  ['Remote-sensing satellite PRSS-1', 2018], ['iCube-Qamar goes to the Moon', 2024],
], pk);
add('pk-animals', 'Animals of Pakistan: weight', ['Lightest', 'Heaviest'], [
  ['Myna', 110, 'about 110 g'], ['Chakor', 550, 'about 550 g'], ['Peacock', 5000, 'about 5 kg'],
  ['Snow leopard', 40000, 'about 40 kg'], ['Markhor', 90000, 'about 90 kg'], ['Donkey', 180000, 'about 180 kg'],
  ['Nili-Ravi buffalo', 600000, 'about 600 kg'],
], { cmp: 'is heavier than', note: 'Typical adults, rounded.', ...pk });

/* ---------------------------------------------------------------- Helpers */

const NUM = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const trim = (n, digits) => String(Number(n.toFixed(digits)));

/** The value as shown at the reveal ("1,016 kcal", "8,611 m", "c. 2560 BC"). */
export function valueLabel(round, item) {
  const [, v, label] = item;
  if (label) return label;
  switch (round.fmt) {
    case 'year':
      return v < 0 ? `${-v} BC` : v < 1000 ? `AD ${v}` : String(v);
    case 'millions':
      if (v >= 1000) return `${trim(v / 1000, 2)} billion`;
      if (v >= 1) return `${trim(v, v >= 100 ? 0 : 1)} million`;
      return NUM.format(Math.round(v * 1e6));
    case 'area':
      return v >= 1e6 ? `${trim(v / 1e6, 1)} million km²` : `${NUM.format(v)} km²`;
    case 'usd':
      return '$' + NUM.format(v);
    case 'usd-m':
      return v >= 1000 ? `$${trim(v / 1000, 2)} billion` : `$${NUM.format(v)} million`;
    default:
      return NUM.format(v) + round.unit;
  }
}

/** Rounds that belong in a deck: 'mix' (everything), 'pk' (Pakistan) or 'world' (everything else). */
export function inDeck(round, deck) {
  if (deck === 'pk') return round.tags.includes('pk');
  if (deck === 'world') return !round.tags.includes('pk');
  return true;
}
