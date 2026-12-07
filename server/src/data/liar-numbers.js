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
