// The Liar's Numbers deck. Server-only.
//
// A pool of questions about you and your opinions, where everyone's answer is different (one person
// says 2, another says 40). Each question has a band (the scale its answers live on) and a topic.
// A game pairs a real question with a liar's question from the SAME band but a DIFFERENT topic
// (`pickNumberPair` in web/the-liar/js/engine.js): the liar's number looks believable on the board,
// but their reasons won't match once the real question is revealed and people start asking why.
//
// Rules for new questions: personal or opinion, never trivia with one right answer; kind and
// work-safe; ends with "?". Put each in the band where most people's answers fall. Add new questions
// at the END of a band's list or at the end of the file: rooms remember recent questions by index.

// Accepted answers per band. Generous on purpose: nobody's honest answer should be refused.
export const BANDS = {
  scale: { min: 1, max: 10 },          // "On a scale of 1 to 10…"
  percent: { min: 0, max: 100 },       // "What percentage of…"
  age: { min: 0, max: 120 },           // "At what age…"
  ones: { min: 0, max: 100 },          // most answers under about 10
  tens: { min: 0, max: 1000 },         // most answers about 10 to 200
  hundreds: { min: 0, max: 100000 },   // most answers about 100 to 2,000
  thousands: { min: 0, max: 10000000 }, // most answers in the thousands or more
};

export const QUESTIONS = [];
const add = (band, topic, ...questions) => {
  for (const q of questions) QUESTIONS.push({ band, topic, q });
};

/* ---------- scale: 1 to 10 ---------- */
add('scale', 'food',
  'On a scale of 1 to 10, how good a cook are you?',
  'On a scale of 1 to 10, how spicy do you like your food?',
  'On a scale of 1 to 10, how much do you love mangoes?',
  'On a scale of 1 to 10, how much do you like karela?',
  'On a scale of 1 to 10, how good is your mother’s biryani compared with any restaurant’s?',
  'On a scale of 1 to 10, how fussy an eater are you?');
add('scale', 'chai',
  'On a scale of 1 to 10, how strong do you like your chai?',
  'On a scale of 1 to 10, how grumpy are you before your first chai or coffee?',
  'On a scale of 1 to 10, how good is the office chai?');
add('scale', 'weather',
  'On a scale of 1 to 10, how much do you like cold weather?',
  'On a scale of 1 to 10, how much do you enjoy the rain?',
  'On a scale of 1 to 10, how well do you handle the summer heat?');
add('scale', 'personality',
  'On a scale of 1 to 10, how good are you at keeping secrets?',
  'On a scale of 1 to 10, how much of a morning person are you?',
  'On a scale of 1 to 10, how much do you like surprises?',
  'On a scale of 1 to 10, how competitive are you in games?',
  'On a scale of 1 to 10, how good are you at saying no?',
  'On a scale of 1 to 10, how easily do you cry at films?',
  'On a scale of 1 to 10, how good a liar are you?',
  'On a scale of 1 to 10, how stubborn are you?',
  'On a scale of 1 to 10, how talkative are you before lunch?');
add('scale', 'home',
  'On a scale of 1 to 10, how messy is your room right now?',
  'On a scale of 1 to 10, how scary are cockroaches?',
  'On a scale of 1 to 10, how good are you at keeping plants alive?',
  'On a scale of 1 to 10, how organised is your wardrobe?');
add('scale', 'work',
  'On a scale of 1 to 10, how organised is your desk?',
  'On a scale of 1 to 10, how much do you enjoy meetings?',
  'On a scale of 1 to 10, how good are you at replying to emails on time?',
  'On a scale of 1 to 10, how much do you like working from home?',
  'On a scale of 1 to 10, how good are you at presentations?');
add('scale', 'skills',
  'On a scale of 1 to 10, how good is your sense of direction?',
  'On a scale of 1 to 10, how good is your handwriting?',
  'On a scale of 1 to 10, how good a singer are you?',
  'On a scale of 1 to 10, how good a driver are you?',
  'On a scale of 1 to 10, how good are you at bargaining?',
  'On a scale of 1 to 10, how good are you at remembering names?');
add('scale', 'sport',
  'On a scale of 1 to 10, how good are you at cricket?',
  'On a scale of 1 to 10, how fit are you right now?',
  'On a scale of 1 to 10, how much do you shout at the TV during a match?');
add('scale', 'social',
  'On a scale of 1 to 10, how much do you enjoy weddings?',
  'On a scale of 1 to 10, how patient are you in traffic?',
  'On a scale of 1 to 10, how much do you enjoy dancing at a mehndi?',
  'On a scale of 1 to 10, how good are you at small talk with relatives?');

/* ---------- percent: 0 to 100 ---------- */
add('percent', 'phone',
  'At what percentage of phone battery do you start to panic?',
  'What percentage of your phone storage is photos and videos?',
  'What percentage of calls from unknown numbers do you answer?',
  'What percentage of your notifications do you actually read?');
add('percent', 'work',
  'What percentage of meetings could have been an email?',
  'What percentage of your workday is spent actually working?',
  'What percentage of your emails do you read to the end?',
  'What percentage of the time are you on time for work?');
add('percent', 'home',
  'What percentage of the clothes you own do you actually wear?',
  'What percentage of your fridge is leftovers right now?',
  'What percentage of the books you own have you read?',
  'What percentage of your kitchen gadgets do you use?');
add('percent', 'social',
  'What percentage of your friends would you trust with a secret?',
  'What percentage of wedding invitations do you accept?',
  'What percentage of the people in your phone would you actually call?',
  'What percentage of your WhatsApp groups would you leave if nobody noticed?');
add('percent', 'money',
  'What percentage of your shopping is online?',
  'What percentage of a meal’s price is a fair tip?',
  'What percentage of things you buy on sale do you actually need?');
add('percent', 'health',
  'What percentage of your day do you spend sitting down?',
  'What percentage of your New Year resolutions do you keep?',
  'What percentage of nights do you get enough sleep?');
add('percent', 'food',
  'What percentage of your meals are home-cooked?',
  'What percentage of a pizza should be cheese?',
  'What percentage of a biryani should be the potato?');
add('percent', 'confidence',
  'How sure are you, in percent, that you could win a cooking competition?',
  'How sure are you, in percent, that you could survive a week in the mountains alone?',
  'How sure are you, in percent, that you could land a plane with help from the tower?',
  'How sure are you, in percent, that you could beat a child at a video game?');

/* ---------- age: years ---------- */
add('age', 'life',
  'At what age is someone officially old?',
  'At what age would you like to retire?',
  'At what age should someone get married?',
  'At what age did you feel like an adult?',
  'How old do you feel inside?',
  'At what age did you move out of your parents’ home, or would you?');
add('age', 'childhood',
  'At what age did you learn to ride a bicycle?',
  'At what age did you get your first phone?',
  'At what age did you stop believing everything your elders said?',
  'At what age did you first make chai by yourself?',
  'At what age did you learn to swim, or would you?',
  'At what age should a child get their first phone?');
add('age', 'work',
  'At what age did you earn your first money?',
  'At what age do you think people do their best work?',
  'At what age should someone become a manager?');
add('age', 'fun',
  'At what age is someone too old for a water park?',
  'At what age is someone too old to get Eidi?',
  'At what age is someone too old for cartoons?',
  'At what age is someone too old to dance at a wedding?',
  'At what age should someone stop playing video games?');

/* ---------- ones: most answers under about 10 ---------- */
add('ones', 'food',
  'How many rotis can you eat in one meal?',
  'How many samosas can you eat in one sitting?',
  'How many times a week do you eat biryani?',
  'How many eggs could you eat for breakfast?',
  'How many slices of pizza can you finish by yourself?',
  'How many times a week do you eat out?',
  'How many mangoes can you eat in one go?',
  'How many parathas make a proper breakfast?',
  'How many dishes should a good dinner party have?',
  'How many times a month do you order food online?',
  'How many kinds of fruit are in your kitchen right now?',
  'How many gulab jamuns can you eat before you feel guilty?',
  'How many new recipes have you tried this year?',
  'How many times a week do you skip breakfast?');
add('ones', 'chai',
  'How many cups of chai do you drink a day?',
  'How many spoons of sugar go in your chai?',
  'How many cups of coffee is too many in one day?',
  'How many cold drinks do you have in a week?',
  'How many times did you have chai outside the house this week?');
add('ones', 'sleep',
  'How many hours of sleep do you need to feel fine?',
  'How many alarms do you set in the morning?',
  'How many times do you hit snooze?',
  'How many pillows do you sleep with?',
  'How many naps do you take in a week?',
  'How many nights a week do you stay up past midnight?',
  'How many times do you wake up during the night?');
add('ones', 'phone',
  'How many phones have you owned in your life?',
  'How many hours a day are you on your phone?',
  'How many chargers are in your home?',
  'How many times have you cracked a phone screen?',
  'How many devices are within reach of you right now?',
  'How many passwords do you actually remember?',
  'How many email accounts do you have?');
add('ones', 'family',
  'How many siblings do you have?',
  'How many cousins do you talk to regularly?',
  'How many times have you moved house?',
  'How many children would make the ideal family?',
  'How many people live in your home?',
  'How many times a week do you call your parents?');
add('ones', 'home',
  'How many rooms would your dream house have?',
  'How many plants are alive in your home right now?',
  'How many keys are on your keyring?',
  'How many umbrellas do you own?',
  'How many pairs of shoes do you wear regularly?',
  'How many blankets do you need in winter?',
  'How many layers do you wear on a cold December day?',
  'How many remote controls are in your living room?');
add('ones', 'work',
  'How many meetings do you have on a normal day?',
  'How many days a week would you like to work from home?',
  'How many jobs have you had?',
  'How many chai or coffee breaks do you take at work?',
  'How many sick days do you take in a year?',
  'How many hours of focused work do you really do in a day?',
  'How many emojis are too many in a work message?',
  'How many colleagues would you invite to your home?');
add('ones', 'travel',
  'How many countries have you visited?',
  'How many bags do you pack for a weekend trip?',
  'How many trips do you take in a year?',
  'How many hours could you sit in a car without complaining?',
  'How many times have you been to the beach this year?',
  'How many times have you been to the northern areas?',
  'How many cities would you visit on a dream holiday?');
add('ones', 'sport',
  'How many times a week do you exercise?',
  'How many kilometres could you run without stopping?',
  'How many sports can you play well enough to join a game?',
  'How many times have you been to a stadium?',
  'How many overs could you bowl before getting tired?',
  'How many cricket bats have you owned?');
add('ones', 'money',
  'How many times a month do you buy something you don’t need?',
  'How many bank cards are in your wallet?',
  'How many shops do you visit before buying clothes?',
  'How many items are in your online shopping cart right now?',
  'How many watches do you own?',
  'How many times do you check the price before buying something big?');
add('ones', 'social',
  'How many close friends do you have?',
  'How many people do you phone in a week?',
  'How many weddings did you go to last year?',
  'How many times a week do you meet your friends?',
  'How many friends from school do you still talk to?',
  'How many people would you trust with your house keys?');
add('ones', 'fun',
  'How many films did you watch last month?',
  'How many books did you read last year?',
  'How many seasons of a show could you watch in one weekend?',
  'How many times in a row can you listen to the same song?',
  'How many times have you watched your favourite film?',
  'How many concerts have you been to?',
  'How many board games do you own?',
  'How many hours of TV do you watch in a day?');
add('ones', 'school',
  'How many schools did you go to?',
  'How many times were you sent out of class?',
  'How many languages can you speak?',
  'How many hours did you study the night before an exam?',
  'How many school friends’ phone numbers do you still have?');
add('ones', 'health',
  'How many times a year do you see a doctor?',
  'How many pieces of fruit do you eat a day?',
  'How many days a week do you go for a walk?',
  'How many glasses of water did you drink yesterday?');

/* ---------- tens: most answers about 10 to 200 ---------- */
add('tens', 'morning',
  'How many minutes does it take you to get ready in the morning?',
  'How many minutes is your commute?',
  'How many minutes do you spend in the shower?',
  'How many minutes do you spend on your phone before getting out of bed?',
  'How many minutes does your breakfast take?');
add('tens', 'waiting',
  'How many minutes would you wait for a friend before leaving?',
  'How many minutes late is fine for a party?',
  'How many minutes would you queue for really good food?',
  'How many minutes would you stay on hold before hanging up?',
  'How many minutes early do you reach the airport?',
  'How many minutes would you wait for a rickshaw before walking?');
add('tens', 'body',
  'How many push-ups can you do?',
  'How many seconds can you hold your breath?',
  'How many sit-ups can you do?',
  'How many stairs can you climb before you’re out of breath?',
  'How many seconds can you stand on one leg?',
  'How many seconds can you hold a plank?');
add('tens', 'phone',
  'How many WhatsApp groups are you in?',
  'How many browser tabs are open on your laptop right now?',
  'How many times a day do you check your phone?',
  'How many apps are on your phone?',
  'How many minutes can you go without checking your phone?',
  'How many minutes does your phone last after it hits 10%?',
  'How many selfies do you take in a month?');
add('tens', 'work',
  'How many emails do you get on a normal workday?',
  'How many minutes is the perfect lunch break?',
  'How many minutes can you sit in a meeting before your mind wanders?',
  'How many hours a week do you spend in meetings?',
  'How many colleagues do you know by name?',
  'How many hours a week would you happily work?');
add('tens', 'home',
  'How many books do you own?',
  'How many shirts are in your wardrobe?',
  'How many mugs are in your kitchen?',
  'How many pens are in your home right now?',
  'How many hours a week do you spend cooking?',
  'How many towels does your home have?');
add('tens', 'family',
  'How many cousins do you have?',
  'How many people are in your family WhatsApp group?',
  'How many rotis does your household eat in a day?',
  'How many relatives visit your home during Eid?',
  'How many birthdays do you remember without a reminder?');
add('tens', 'travel',
  'How many times have you been on a plane?',
  'How many days is the perfect holiday?',
  'How many kilometres from work do you live?',
  'How many kilometres is too far to drive for dinner?',
  'How many hours a week do you spend in traffic?',
  'How many cities in Pakistan have you been to?');
add('tens', 'life',
  'At what temperature, in degrees Celsius, does it become too hot for you?',
  'How many years have you lived in your current city?',
  'How many times do you say sorry in a day?',
  'How many hours could you go without electricity before complaining?',
  'How many teachers from school can you name?',
  'How many times have you laughed out loud today?');
add('tens', 'money',
  'How many rupees is a fair price for one samosa?',
  'How many rupees is a fair price for a cup of chai at a dhaba?',
  'How many minutes would you bargain with a shopkeeper?',
  'How many rupees is a fair price for a plate of chana chaat?',
  'How many rupees would you pay for a bottle of water at a cricket match?');
add('tens', 'fun',
  'How many songs are in your favourite playlist?',
  'How many minutes do you spend deciding what to watch?',
  'How many hours a week do you spend on WhatsApp?',
  'How many video games have you finished?',
  'How many hours would it take you to finish a 1,000-piece jigsaw?',
  'How many episodes of a show is too many for one night?');

/* ---------- hundreds: most answers about 100 to 2,000 ---------- */
add('hundreds', 'phone',
  'How many contacts are saved in your phone?',
  'How many unread messages do you have right now?',
  'How many people are in your biggest WhatsApp group?',
  'How many messages do you send in a day?',
  'How many minutes of screen time did you have yesterday?',
  'How many songs are in your music library?');
add('hundreds', 'social',
  'How many people follow you on social media?',
  'How many people do you follow on Instagram?',
  'How many people were at the biggest wedding you have been to?',
  'How many guests make the perfect wedding?',
  'How many likes does a good post need?',
  'How many people would you invite to your own wedding?');
add('hundreds', 'travel',
  'How many photos do you take on a holiday?',
  'How many kilometres is the longest road trip you have taken?',
  'How many kilometres have you travelled this month?',
  'How many stairs would you climb to see a great view?',
  'How many hours have you spent in traffic this year?');
add('hundreds', 'money',
  'How many rupees is a fair price for a plate of biryani?',
  'How many rupees would you spend on lunch at work?',
  'How many rupees is too much for a cup of coffee?',
  'How many rupees should a cinema ticket cost?',
  'How many rupees is a fair price for a dozen bananas?',
  'How many rupees would you tip a waiter after a good dinner?');
add('hundreds', 'fun',
  'How many films have you watched in a cinema in your life?',
  'How many cricket matches have you watched in your life?',
  'How many books would your dream library hold?',
  'How many pieces is the hardest jigsaw you would try?',
  'How many hours have you spent playing your favourite game?',
  'How many times have you listened to your favourite song?');
add('hundreds', 'work',
  'How many emails are in your inbox right now?',
  'How many emails do you send in a month?',
  'How many hours of overtime is too much in a year?',
  'How many people work in your building?',
  'How many words make an email too long?');
add('hundreds', 'food',
  'How many rotis do you think you eat in a year?',
  'How many plates of biryani have you eaten this year?',
  'How many guests should a proper mehndi feed?',
  'How many grams of chocolate could you eat in one go?');

/* ---------- thousands: most answers in the thousands or more ---------- */
add('thousands', 'phone',
  'How many photos are on your phone?',
  'How many WhatsApp messages do you think you sent this year?',
  'How many minutes of video do you watch in a month?',
  'How many songs have you listened to this year?');
add('thousands', 'health',
  'How many steps do you walk on a normal day?',
  'How many steps is a good day of walking?',
  'How many cups of chai have you had in your life?',
  'How many calories is a proper Eid lunch?');
add('thousands', 'money',
  'How many rupees would you spend on a friend’s wedding gift?',
  'How many rupees is a fair monthly phone bill?',
  'How many rupees would you spend on a pair of shoes?',
  'How many rupees should a good haircut cost?',
  'How many rupees would you spend on your own birthday dinner?',
  'How many rupees is too much for a pair of jeans?',
  'How many rupees is a fair Eidi for a ten-year-old?',
  'How many rupees would you pay for a front-row concert ticket?',
  'How many rupees is a fair price for a new school bag?',
  'How many rupees would you spend on a weekend trip?');
add('thousands', 'social',
  'How many followers make someone famous?',
  'How many people should a cricket stadium hold?',
  'How many people have you met in your whole life, roughly?',
  'How many guests is too many for a wedding?');
add('thousands', 'travel',
  'How many kilometres would you travel for the perfect holiday?',
  'How many kilometres have you flown in your life?',
  'How many metres high is the highest place you have stood?');

/* ---------- Dec 7, second batch (after the first ~30 real games) ---------- */
add('scale', 'food',
  'On a scale of 1 to 10, how much do you enjoy street food?',
  'On a scale of 1 to 10, how round are the rotis you make?',
  'On a scale of 1 to 10, how much do you like pineapple on pizza?',
  'On a scale of 1 to 10, how sweet is your tooth?',
  'On a scale of 1 to 10, how adventurous are you with new food?');
add('scale', 'chai',
  'On a scale of 1 to 10, how good is the chai you make?',
  'On a scale of 1 to 10, how much do you need chai after lunch?');
add('scale', 'weather',
  'On a scale of 1 to 10, how much do you love foggy winter mornings?',
  'On a scale of 1 to 10, how much do you enjoy a windy day?');
add('scale', 'personality',
  'On a scale of 1 to 10, how good are you at waiting?',
  'On a scale of 1 to 10, how loud is your laugh?',
  'On a scale of 1 to 10, how much do you enjoy being the centre of attention?',
  'On a scale of 1 to 10, how calm are you in an emergency?',
  'On a scale of 1 to 10, how forgetful are you?',
  'On a scale of 1 to 10, how good are you at giving advice?');
add('scale', 'home',
  'On a scale of 1 to 10, how good are you at fixing things at home?',
  'On a scale of 1 to 10, how much do you enjoy cleaning?',
  'On a scale of 1 to 10, how comfortable is your bed?');
add('scale', 'work',
  'On a scale of 1 to 10, how much do you like Mondays?',
  'On a scale of 1 to 10, how good are you at looking busy?',
  'On a scale of 1 to 10, how messy is your laptop’s desktop?',
  'On a scale of 1 to 10, how much do you enjoy office parties?');
add('scale', 'skills',
  'On a scale of 1 to 10, how good are you at maths in your head?',
  'On a scale of 1 to 10, how good are you at drawing?',
  'On a scale of 1 to 10, how good are you at parking?',
  'On a scale of 1 to 10, how good are you at packing a suitcase?');
add('scale', 'sport',
  'On a scale of 1 to 10, how much do you enjoy watching football?',
  'On a scale of 1 to 10, how good are you at badminton?',
  'On a scale of 1 to 10, how nervous do you get watching a close match?');
add('scale', 'social',
  'On a scale of 1 to 10, how good are you at remembering birthdays?',
  'On a scale of 1 to 10, how much do you enjoy big family gatherings?',
  'On a scale of 1 to 10, how good are you at telling jokes?',
  'On a scale of 1 to 10, how fast do you reply to messages?');
add('scale', 'tech',
  'On a scale of 1 to 10, how good are you with technology?',
  'On a scale of 1 to 10, how much do you trust online reviews?',
  'On a scale of 1 to 10, how addicted to your phone are you?',
  'On a scale of 1 to 10, how good are you at fixing slow Wi-Fi?');
add('scale', 'travel',
  'On a scale of 1 to 10, how much do you enjoy long road trips?',
  'On a scale of 1 to 10, how nervous are you about flying?',
  'On a scale of 1 to 10, how much would you enjoy a night of camping?');

add('percent', 'phone',
  'What percentage of the photos you take do you ever look at again?',
  'What percentage of the apps on your phone could you delete without missing them?');
add('percent', 'work',
  'What percentage of your work could you do from a beach?',
  'What percentage of your to-do list do you finish in a week?');
add('percent', 'home',
  'What percentage of your fridge would you call healthy?',
  'What percentage of your wardrobe is black, white or grey?');
add('percent', 'social',
  'What percentage of your friends have you seen in the last month?',
  'What percentage of jokes in the group chat do you actually laugh at?');
add('percent', 'money',
  'What percentage of your shopping is a spur-of-the-moment buy?',
  'What percentage of a surprise bonus would you spend straight away?');
add('percent', 'health',
  'What percentage of your meals include vegetables?',
  'What percentage of gym memberships do you think actually get used?');
add('percent', 'food',
  'What percentage of a good paratha is butter?',
  'What percentage of the time do you finish everything on your plate?');
add('percent', 'confidence',
  'How sure are you, in percent, that you could cook biryani for twenty people?',
  'How sure are you, in percent, that you could find your way home without your phone?',
  'How sure are you, in percent, that you could beat a stranger at chess?',
  'How sure are you, in percent, that you could name the whole national cricket team?');
add('percent', 'fun',
  'What percentage of films do you guess the ending of?',
  'What percentage of the songs on the radio do you know the words to?',
  'What percentage of the shows you start do you finish?');

add('age', 'life',
  'At what age should someone buy their first car?',
  'At what age do people stop making new friends?',
  'At what age did you start paying your own bills, or will you?');
add('age', 'childhood',
  'At what age did you get your first bicycle?',
  'At what age did you first stay up all night?',
  'At what age did you first travel without your family?');
add('age', 'work',
  'At what age should someone start their own business?',
  'At what age is someone too young to be a boss?');
add('age', 'fun',
  'At what age is someone too old for balloons at their birthday?',
  'At what age is someone too old for the swings?',
  'At what age should someone stop asking for pocket money?');
add('age', 'health',
  'At what age should people start worrying about their health?',
  'At what age do people start complaining about back pain?',
  'At what age do most people start needing glasses?');

add('ones', 'food',
  'How many times a week do you eat rice?',
  'How many dishes can you cook without a recipe?',
  'How many times a week do you have dessert?',
  'How many kinds of chutney should be on the table?');
add('ones', 'chai',
  'How many cups of chai would you have at a wedding?',
  'How many times a day do you make chai for someone else?');
add('ones', 'sleep',
  'How many hours did you sleep on your worst night this month?',
  'How many times a week do you sleep through your alarm?');
add('ones', 'phone',
  'How many times a day do you charge your phone?',
  'How many apps do you check before getting out of bed?',
  'How many video calls do you make in a week?');
add('ones', 'family',
  'How many nieces and nephews do you have?',
  'How many times a month do you visit relatives?',
  'How many family members could you call at 3 a.m.?');
add('ones', 'home',
  'How many bedsheets do you own?',
  'How many bottles of shampoo are in your bathroom?',
  'How many lights are on in your home right now?',
  'How many mirrors are in your home?');
add('ones', 'work',
  'How many times a day do you get up from your desk?',
  'How many days of leave would you take in a row if you could?',
  'How many managers have you had?',
  'How many times a week do you eat lunch at your desk?');
add('ones', 'travel',
  'How many airports have you been to?',
  'How many times have you missed a bus, train or flight?',
  'How many days before a trip do you start packing?');
add('ones', 'sport',
  'How many cricket matches do you watch in a week?',
  'How many times have you been hit by a cricket ball?',
  'How many sports did you play at school?');
add('ones', 'money',
  'How many piggy banks did you have as a child?',
  'How many times a week do you pay in cash?',
  'How many subscriptions are you paying for right now?');
add('ones', 'social',
  'How many people do you message first in a week?',
  'How many invitations do you turn down in a month?',
  'How many people have you lent money to this year?');
add('ones', 'fun',
  'How many hobbies have you started and given up?',
  'How many times have you been to the cinema this year?',
  'How many musical instruments can you play?',
  'How many times a week do you sing in the shower?');
add('ones', 'school',
  'How many prizes did you win at school?',
  'How many school subjects did you actually enjoy?',
  'How many best friends did you have at school?');
add('ones', 'health',
  'How many times a week do you take the stairs instead of the lift?',
  'How many hours a day do you spend outside?',
  'How many times were you ill last year?');
add('ones', 'pets',
  'How many pets have you had in your life?',
  'How many cats live on your street?',
  'How many birds can you see from your window right now?',
  'How many pets would you keep if there were no limits?');

add('tens', 'morning',
  'How many minutes before you leave home do you wake up?',
  'How many minutes does your morning chai take to make?');
add('tens', 'waiting',
  'How many minutes would you wait at a restaurant before complaining?',
  'How many minutes is a normal wait at the doctor?',
  'How many seconds would you wait for a lift before taking the stairs?');
add('tens', 'body',
  'How many jumping jacks can you do without stopping?',
  'How many minutes can you walk before needing a rest?',
  'How many minutes does it take you to fall asleep?');
add('tens', 'phone',
  'How many notifications do you get in an hour?',
  'How many photos do you take in a week?',
  'How many unread WhatsApp chats do you have?');
add('tens', 'work',
  'How many minutes do you actually take for lunch at work?',
  'How many messages do you send at work in a day?',
  'How many hours a week do you spend on email?');
add('tens', 'home',
  'How many spices are in your kitchen?',
  'How many minutes does it take to tidy your room?',
  'How many things are stuck on your fridge door?');
add('tens', 'family',
  'How many people came to your last family dinner?',
  'How many relatives live in your city?');
add('tens', 'travel',
  'How many minutes is too long in a rickshaw?',
  'How many places are on your travel wish list?',
  'How many kilometres do you travel on a normal day?');
add('tens', 'life',
  'How many times do you check the time in a day?',
  'How many times do you open the fridge in a day?',
  'How many decisions do you make before lunch?');
add('tens', 'money',
  'How many rupees is a fair price for a gola ganda?',
  'How many rupees is a fair price for one jalebi?',
  'How many rupees is a fair rickshaw fare for one kilometre?');
add('tens', 'fun',
  'How many films are on your watch list?',
  'How many songs can you sing all the way through?',
  'How many minutes do you give a film before deciding it’s bad?');
add('tens', 'sport',
  'How many runs would you score against a professional bowler?',
  'How many minutes of exercise do you do a day?',
  'How many lengths of a pool could you swim?',
  'How many balls would you last against a professional fast bowler?');

add('hundreds', 'phone',
  'How many apps have you ever downloaded?',
  'How many screenshots are on your phone?',
  'How many voice notes do you get in a month?');
add('hundreds', 'social',
  'How many people would you invite to your walima?',
  'How many people in your contacts have you never met?',
  'How many birthday wishes do you get?');
add('hundreds', 'travel',
  'How many kilometres is the longest train journey you have taken?',
  'How many photos do you take at a wedding?');
add('hundreds', 'money',
  'How many rupees is a fair price for a burger?',
  'How many rupees would you pay for popcorn and a drink at the cinema?',
  'How many rupees is a fair price for a kilo of mangoes?');
add('hundreds', 'fun',
  'How many hours of music do you listen to in a month?',
  'How many video games have you played in your life?',
  'How many pages make a book too long?');
add('hundreds', 'work',
  'How many hours did you work last month?',
  'How many files are on your laptop’s desktop?',
  'How many people have you worked with in your career?');
add('hundreds', 'food',
  'How many cups of chai do you drink in a month?',
  'How many samosas do you eat in a year?',
  'How many eggs do you eat in a year?');
add('hundreds', 'home',
  'How many clothes hangers are in your home?',
  'How many books have you read in your life?');

add('thousands', 'phone',
  'How many emails have you received in your life?',
  'How many hours have you spent on your phone this year?');
add('thousands', 'health',
  'How many glasses of water do you drink in a year?',
  'How many hours have you slept this year?');
add('thousands', 'money',
  'How many rupees is a fair monthly budget for eating out?',
  'How many rupees would you spend on the perfect wedding outfit?',
  'How many rupees would you pay for a really good mattress?',
  'How many rupees is a fair price for a cricket bat?');
add('thousands', 'social',
  'How many people would you invite if the wedding hall were free?',
  'How many messages did your family WhatsApp group get this year?');
add('thousands', 'travel',
  'How many kilometres do you drive or ride in a year?',
  'How many kilometres away is the furthest place you have been?');
add('thousands', 'fun',
  'How many songs do you know the tune of?',
  'How many films have you watched in your life?',
  'How many episodes of TV have you watched in your life?');
