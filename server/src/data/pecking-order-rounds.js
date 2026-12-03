// Pecking Order's rounds. Server-only: the browser gets item names in a shuffled order and sees the values
// only at the reveal. Each category has 5 or more items; a round uses 5 of them, so rounds vary.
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
