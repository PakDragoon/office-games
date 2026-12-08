// The Liar's Numbers deck. Server-only.
//
// A pool of questions about you and your opinions, where everyone's answer is different (one person
// says 2, another says 40). Each question has a band (the scale its answers live on) and a topic.
// A game pairs a real question with a liar's question from the SAME band but a DIFFERENT topic
// (`pickNumberPair` in web/the-liar/js/engine.js): the liar's number looks believable on the board,
// but their reasons won't match once the real question is revealed and people start asking why.
//
// Rules for new questions: personal or opinion, never trivia with one right answer; kind and
// work-safe; ends with "?". Put each in the band where most people's answers fall. Order doesn't
// matter: questions are remembered by an id made from their wording (`questionId`).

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
  for (const q of questions) QUESTIONS.push({ band, topic, q, id: questionId(q) });
};

// A question's id comes from its wording (FNV-1a), so rooms and players remember questions, and players
// rate them, by id: reordering the file or deleting a question never mixes them up. Rewording a
// question gives it a new id (it counts as a new question, and loses its ratings).
export function questionId(text) {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0;
  return h.toString(36);
}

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
  'How many rupees is a fair price for a samosa platter for ten people?',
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

/* ---------- Dec 8: towards 1,000 ---------- */
add('scale', 'eid',
  'On a scale of 1 to 10, how excited do you get for Chand Raat?',
  'On a scale of 1 to 10, how good are you at fasting without getting grumpy?',
  'On a scale of 1 to 10, how much do you enjoy Eid visits to relatives?',
  'On a scale of 1 to 10, how good is your mehndi on Chand Raat?',
  'On a scale of 1 to 10, how much do you look forward to sehri?',
  'On a scale of 1 to 10, how much do you love iftar pakoras?');
add('scale', 'wedding',
  'On a scale of 1 to 10, how much do you enjoy shopping for a wedding?',
  'On a scale of 1 to 10, how good is your dancing at a dholki?',
  'On a scale of 1 to 10, how much do wedding speeches make you cry?',
  'On a scale of 1 to 10, how much do you judge the food at a wedding?',
  'On a scale of 1 to 10, how patient are you when a wedding runs late?');
add('scale', 'pakistan',
  'On a scale of 1 to 10, how much do you enjoy the monsoon?',
  'On a scale of 1 to 10, how good are you at crossing a busy road?',
  'On a scale of 1 to 10, how much do you enjoy a trip to the bazaar?',
  'On a scale of 1 to 10, how calm are you during load-shedding?',
  'On a scale of 1 to 10, how much do you love kite flying?',
  'On a scale of 1 to 10, how good is your Punjabi, Sindhi, Pashto or other home language?');
add('scale', 'office',
  'On a scale of 1 to 10, how much do you enjoy team lunches?',
  'On a scale of 1 to 10, how good are you at remembering what was said in a meeting?',
  'On a scale of 1 to 10, how tidy is your inbox?',
  'On a scale of 1 to 10, how much do you like the office air conditioning?',
  'On a scale of 1 to 10, how good are you at switching off after work?',
  'On a scale of 1 to 10, how likely are you to speak first in a meeting?');
add('scale', 'childhood',
  'On a scale of 1 to 10, how naughty were you as a child?',
  'On a scale of 1 to 10, how much did you love school?',
  'On a scale of 1 to 10, how good were you at hide and seek?',
  'On a scale of 1 to 10, how scared were you of your teachers?',
  'On a scale of 1 to 10, how much did you love cartoons as a child?');
add('scale', 'food',
  'On a scale of 1 to 10, how much do you enjoy cooking for others?',
  'On a scale of 1 to 10, how much do you like dal chawal?',
  'On a scale of 1 to 10, how good are you at making an omelette?',
  'On a scale of 1 to 10, how much do you love ice cream in winter?',
  'On a scale of 1 to 10, how good are you at guessing what is in a dish?');
add('scale', 'personality',
  'On a scale of 1 to 10, how good are you at apologising?',
  'On a scale of 1 to 10, how easily do you get bored?',
  'On a scale of 1 to 10, how much do you plan ahead?',
  'On a scale of 1 to 10, how good are you at losing gracefully?',
  'On a scale of 1 to 10, how curious are you?',
  'On a scale of 1 to 10, how good are you at keeping a straight face?',
  'On a scale of 1 to 10, how much do you enjoy being alone?');
add('scale', 'home',
  'On a scale of 1 to 10, how good are you at ironing clothes?',
  'On a scale of 1 to 10, how much do you enjoy rearranging furniture?',
  'On a scale of 1 to 10, how well do you know your neighbours?',
  'On a scale of 1 to 10, how good is your home Wi-Fi?');
add('scale', 'skills',
  'On a scale of 1 to 10, how good are you at spelling?',
  'On a scale of 1 to 10, how good is your memory for faces?',
  'On a scale of 1 to 10, how good are you at sewing a button?',
  'On a scale of 1 to 10, how good are you at telling the time without a clock?',
  'On a scale of 1 to 10, how good are you at whistling?');
add('scale', 'sport',
  'On a scale of 1 to 10, how good are you at catching a ball?',
  'On a scale of 1 to 10, how much do you enjoy a long walk?',
  'On a scale of 1 to 10, how good are you at swimming?',
  'On a scale of 1 to 10, how much do you care about winning at gully cricket?');
add('scale', 'social',
  'On a scale of 1 to 10, how good are you at keeping in touch with old friends?',
  'On a scale of 1 to 10, how comfortable are you talking to strangers?',
  'On a scale of 1 to 10, how good are you at planning a get-together?',
  'On a scale of 1 to 10, how good are you at choosing gifts?');
add('scale', 'tech',
  'On a scale of 1 to 10, how good are you at typing?',
  'On a scale of 1 to 10, how much do you enjoy trying new apps?',
  'On a scale of 1 to 10, how careful are you with passwords?',
  'On a scale of 1 to 10, how much do you trust AI chatbots?');
add('scale', 'travel',
  'On a scale of 1 to 10, how good are you at sleeping on a bus?',
  'On a scale of 1 to 10, how much do you enjoy visiting museums?',
  'On a scale of 1 to 10, how good are you at travelling light?',
  'On a scale of 1 to 10, how much would you enjoy a week in the mountains?');

add('percent', 'eid',
  'What percentage of Ramadan fasts do you think you keep without a slip?',
  'What percentage of your Eidi did you spend as a child?',
  'What percentage of Eid is about the food?',
  'What percentage of relatives do you visit on Eid?');
add('percent', 'wedding',
  'What percentage of a wedding is spent waiting?',
  'What percentage of wedding guests actually know the couple well?',
  'What percentage of wedding food goes to waste?',
  'What percentage of your wedding outfits have you worn more than once?');
add('percent', 'pakistan',
  'What percentage of the day is your area without electricity in summer?',
  'What percentage of traffic signals do people actually obey?',
  'What percentage of a shopkeeper’s first price is fair?',
  'What percentage of cricket matches do you watch to the end?');
add('percent', 'office',
  'What percentage of your workday is spent on chat apps?',
  'What percentage of your colleagues could you call friends?',
  'What percentage of meetings start on time?',
  'What percentage of your emails could be one line?');
add('percent', 'phone',
  'What percentage of your screen time is social media?',
  'What percentage of your WhatsApp messages are voice notes?',
  'What percentage of your phone contacts have a photo?');
add('percent', 'home',
  'What percentage of your home is tidy right now?',
  'What percentage of the shoes you own do you wear?',
  'What percentage of your kitchen cupboards do you open in a week?');
add('percent', 'social',
  'What percentage of invitations do you reply to on time?',
  'What percentage of your friends are from school or university?',
  'What percentage of conversations do you start?');
add('percent', 'money',
  'What percentage of your money goes on food?',
  'What percentage of the gifts you get do you actually use?',
  'What percentage of a lottery win would you give away?',
  'What percentage of your purchases are planned?');
add('percent', 'health',
  'What percentage of the stairs you see do you actually take?',
  'What percentage of mornings do you wake up feeling rested?',
  'What percentage of the water you should drink do you actually drink?');
add('percent', 'food',
  'What percentage of a good biryani is the rice?',
  'What percentage of the food in your fridge is past its best?',
  'What percentage of meals do you eat in front of a screen?',
  'What percentage of a cup of chai should be milk?');
add('percent', 'confidence',
  'How sure are you, in percent, that you could change a flat tyre?',
  'How sure are you, in percent, that you could swim across a pool?',
  'How sure are you, in percent, that you could make a perfectly round roti?',
  'How sure are you, in percent, that you could remember ten phone numbers?',
  'How sure are you, in percent, that you could win a singing competition at a wedding?');
add('percent', 'fun',
  'What percentage of the films you watch do you enjoy?',
  'What percentage of a cricket match do you actually watch the ball?',
  'What percentage of video game levels do you finish on the first try?',
  'What percentage of your photos are selfies?');

add('age', 'life',
  'At what age should someone learn to drive?',
  'At what age do people start acting like their parents?',
  'At what age should someone have their own bank account?',
  'At what age do people become wise?',
  'At what age is the best time to travel the world?',
  'At what age did you start feeling old?');
add('age', 'childhood',
  'At what age did you lose your first tooth?',
  'At what age did you read your first full book?',
  'At what age did you first go to the cinema?',
  'At what age did you get your first watch?',
  'At what age did you first cook a whole meal?',
  'At what age did you stop being scared of the dark?',
  'At what age did you play your first game of cricket?');
add('age', 'work',
  'At what age did you decide what you wanted to do for a living?',
  'At what age should someone get their first job?',
  'At what age is someone too old to change careers?',
  'At what age did you get your first salary?');
add('age', 'fun',
  'At what age is someone too old to play tag?',
  'At what age is someone too old for a bunk bed?',
  'At what age is someone too old to ask for a toy as a present?',
  'At what age is someone too old to fly a kite?',
  'At what age is someone too old to stay up all night playing games?',
  'At what age is someone too old for a theme park ride?');
add('age', 'health',
  'At what age do people start needing an afternoon nap?',
  'At what age should someone stop eating sweets every day?',
  'At what age do people start going to bed early?',
  'At what age do people stop growing taller?');
add('age', 'eid',
  'At what age did you keep your first fast?',
  'At what age did you stop getting Eidi?',
  'At what age should someone start giving Eidi?',
  'At what age did you first put on mehndi for Chand Raat?');
add('age', 'wedding',
  'At what age is someone too young to get married?',
  'At what age should parents start talking about a child’s wedding?',
  'At what age is it too late to have a big wedding?',
  'At what age did you go to your first wedding that you remember?');
add('age', 'tech',
  'At what age did you first use the internet?',
  'At what age did you make your first social media account?',
  'At what age should a child get their own laptop?',
  'At what age did you send your first email?',
  'At what age did you play your first video game?');

add('ones', 'eid',
  'How many dates do you open your fast with?',
  'How many new outfits do you get for Eid?',
  'How many homes do you visit on Eid day?',
  'How many pakoras do you eat at iftar?',
  'How many glasses of Rooh Afza do you drink at iftar?',
  'How many hours do you sleep after sehri?',
  'How many times do you check the moon sighting news on Chand Raat?');
add('ones', 'wedding',
  'How many functions should a wedding have?',
  'How many outfits do you need for one wedding?',
  'How many weddings do you go to in a typical winter?',
  'How many plates of food do you take at a wedding dinner?',
  'How many hours late does a wedding usually start?',
  'How many dances should a mehndi have?');
add('ones', 'pakistan',
  'How many hours of load-shedding can you handle in a day?',
  'How many times a week do you get stuck in a traffic jam?',
  'How many kites have you flown in your life?',
  'How many times a week do you hear a pressure horn?',
  'How many times a month do you buy something from a street cart?',
  'How many power banks do you keep charged?');
add('ones', 'office',
  'How many cups of chai do you drink at the office?',
  'How many times a day do you say "one minute" when you mean ten?',
  'How many notebooks are on your desk?',
  'How many times a day do you refill your water bottle at work?',
  'How many office birthdays do you celebrate in a month?',
  'How many times a week do you leave work on time?',
  'How many screens do you work on?');
add('ones', 'childhood',
  'How many times did you change schools as a child?',
  'How many bicycles did you have as a child?',
  'How many cartoons did you watch every day as a child?',
  'How many times were you caught sneaking sweets as a child?',
  'How many best friends did you have as a child?',
  'How many times did you break something in the house as a child?');
add('ones', 'food',
  'How many spoons of ghee go on a good paratha?',
  'How many kebabs make a proper plate?',
  'How many times a week do you eat chicken?',
  'How many scoops of ice cream do you order?',
  'How many kinds of pickle are in your kitchen?',
  'How many times a month do you cook something sweet?');
add('ones', 'chai',
  'How many biscuits do you dip in one cup of chai?',
  'How many times can you reheat chai before it is ruined?',
  'How many different chai places would you call your favourite?');
add('ones', 'sleep',
  'How many hours of sleep is the least you can work on?',
  'How many dreams do you remember in a week?',
  'How many times a week do you sleep in?');
add('ones', 'phone',
  'How many group chats are you the admin of?',
  'How many times a day do you take a screenshot?',
  'How many SIM cards do you have?');
add('ones', 'family',
  'How many aunts and uncles do you have?',
  'How many generations have you seen in one family photo?',
  'How many family recipes can you cook?',
  'How many times a year does your whole family get together?');
add('ones', 'home',
  'How many cushions are on your sofa?',
  'How many fans are in your home?',
  'How many clocks are in your home?',
  'How many water bottles do you own?',
  'How many pairs of slippers are by your door?');
add('ones', 'work',
  'How many hours of overtime did you do last week?',
  'How many times have you asked for a raise?',
  'How many work friends have you kept from old jobs?',
  'How many to-do lists do you keep?');
add('ones', 'travel',
  'How many provinces of Pakistan have you visited?',
  'How many times have you been on a train?',
  'How many hours is too long for a car journey?',
  'How many times have you been to the mountains?',
  'How many suitcases do you own?');
add('ones', 'sport',
  'How many matches does your favourite team need to lose before you stop watching?',
  'How many times a year do you play cricket?',
  'How many kilometres do you walk in a day?',
  'How many times have you been to a gym this month?');
add('ones', 'money',
  'How many times a month do you eat at a restaurant?',
  'How many gifts do you buy in a year?',
  'How many times have you lost your wallet?',
  'How many shopping apps are on your phone?');
add('ones', 'social',
  'How many people did you talk to before lunch today?',
  'How many friends would you invite to a small dinner?',
  'How many people know your phone password?',
  'How many times a month do you host guests at home?');
add('ones', 'fun',
  'How many books are you reading right now?',
  'How many times have you been to a zoo?',
  'How many puzzles have you finished this year?',
  'How many podcasts do you listen to regularly?',
  'How many card games do you know how to play?');
add('ones', 'school',
  'How many times did you top your class?',
  'How many school trips did you go on?',
  'How many teachers did you really like?',
  'How many times were you late to school in a month?');
add('ones', 'health',
  'How many times a day do you stretch?',
  'How many cups of green tea do you drink a week?',
  'How many hours a week do you exercise?',
  'How many headaches do you get in a month?');
add('ones', 'pets',
  'How many fish could you look after?',
  'How many times have you been chased by a dog?',
  'How many stray cats do you feed?',
  'How many animals would you keep on a farm of your own?');
add('ones', 'tech',
  'How many laptops have you owned?',
  'How many smart devices are in your home?',
  'How many times a day do you restart your computer?',
  'How many browsers do you use?');

add('tens', 'eid',
  'How many minutes before iftar do you start setting the table?',
  'How many people do you send Eid messages to?',
  'How many relatives do you meet over the three days of Eid?');
add('tens', 'wedding',
  'How many minutes do you spend getting ready for a wedding?',
  'How many photos do you take with the couple?',
  'How many dishes should a wedding buffet have?',
  'How many people should be on the bride’s side at the nikah?');
add('tens', 'pakistan',
  'How many minutes is a normal traffic jam in your city?',
  'How many degrees Celsius is a normal summer day where you live?',
  'How many minutes does it take to get a rickshaw driver to agree on a price?',
  'How many street vendors do you pass on your way to work?');
add('tens', 'office',
  'How many emails do you delete without reading in a week?',
  'How many minutes is a good tea break?',
  'How many people sit on your floor at work?',
  'How many meetings did you have last month?',
  'How many minutes early do you get to the office?');
add('tens', 'childhood',
  'How many toys did you have as a child?',
  'How many minutes did you get to watch TV each day as a child?',
  'How many classmates were in your class at school?',
  'How many rupees of pocket money did you get a week, at its most?');
add('tens', 'morning',
  'How many minutes do you spend choosing what to wear?',
  'How many minutes do you spend reading the news in the morning?',
  'How many minutes does it take you to really wake up?');
add('tens', 'waiting',
  'How many minutes would you wait for a table at a restaurant?',
  'How many minutes would you stay at a party you are not enjoying?',
  'How many minutes would you wait for a delayed flight before getting angry?');
add('tens', 'body',
  'How many squats can you do?',
  'How many seconds can you balance a book on your head?',
  'How many minutes can you skip with a rope?');
add('tens', 'phone',
  'How many photos did you take last month?',
  'How many apps sent you a notification today?',
  'How many contacts are in your favourites?');
add('tens', 'work',
  'How many people have you interviewed or been interviewed by?',
  'How many minutes would you travel for a dream job?',
  'How many browser bookmarks do you have?');
add('tens', 'home',
  'How many plates are in your kitchen?',
  'How many pairs of socks do you own?',
  'How many minutes does it take you to make dinner?',
  'How many glasses and cups are in your kitchen?');
add('tens', 'family',
  'How many people are in your family tree that you know by name?',
  'How many family weddings have you been to?',
  'How many minutes do you talk to your parents on a call?');
add('tens', 'travel',
  'How many kilometres would you drive for a beach day?',
  'How many minutes is a fair airport security queue?',
  'How many countries would you like to visit in your life?');
add('tens', 'life',
  'How many times do you smile in a day?',
  'How many steps from your bed to your kitchen?',
  'How many minutes a day do you spend looking for things?');
add('tens', 'money',
  'How many rupees is a fair price for a cup of chai at the office?',
  'How many rupees is a fair price for a roti at a tandoor?',
  'How many rupees is a fair price for a pack of biscuits?',
  'How many rupees is a fair price for a glass of sugarcane juice?',
  'How many rupees is a fair price for a corn on the cob from a cart?',
  'How many rupees is a fair price for a plain paratha?',
  'How many rupees is a fair price for a bunch of coriander?');
add('tens', 'fun',
  'How many board games have you played in your life?',
  'How many minutes is the perfect length for a game night round?',
  'How many times have you watched a cricket final?',
  'How many hours of a TV series would you watch in a week?');
add('tens', 'sport',
  'How many minutes could you play football without stopping?',
  'How many overs should a gully cricket match have?',
  'How many times did you play sport last month?');
add('tens', 'tech',
  'How many passwords have you saved in your browser?',
  'How many apps have you deleted this year?',
  'How many minutes a day do you spend on video calls?');

add('hundreds', 'eid',
  'How many rupees do you put in an Eidi envelope for a niece or nephew?',
  'How many people do you think you greet over Eid?',
  'How many dates does your family eat in Ramadan?',
  'How many rupees would you spend on Eid sweets for the family?',
  'How many minutes do you spend in Eid traffic?');
add('hundreds', 'wedding',
  'How many people were at your family’s last wedding?',
  'How many photos does a wedding photographer take in one evening?',
  'How many minutes does a baraat take to arrive?',
  'How many rupees should a wedding guest spend on a gift for a colleague?',
  'How many guests should a mehndi have?');
add('hundreds', 'pakistan',
  'How many hours of load-shedding did your area have last summer?',
  'How many kilometres is it from your home to the nearest beach or river?',
  'How many rupees is a fair rickshaw fare across your city?',
  'How many motorbikes pass your home in an hour?',
  'How many rupees is a fair price for a kilo of tomatoes?');
add('hundreds', 'office',
  'How many emails did you get last week?',
  'How many minutes of meetings did you have last week?',
  'How many cups of chai does your office drink in a day?',
  'How many messages are in your work chat each day?',
  'How many people work for your company?');
add('hundreds', 'childhood',
  'How many marbles did you have as a child?',
  'How many cartoon episodes did you watch as a child?',
  'How many stickers did you collect as a child?',
  'How many cricket matches did you play in the street as a child?');
add('hundreds', 'phone',
  'How many voice notes have you sent this month?',
  'How many apps have you used this year?');
add('hundreds', 'social',
  'How many people would come to your birthday if you invited everyone you know?',
  'How many people have you lost touch with?',
  'How many people have you met through work?');
add('hundreds', 'travel',
  'How many kilometres away is the furthest city you have visited in Pakistan?',
  'How many hours have you spent on planes in your life?',
  'How many kilometres do you travel in a month?');
add('hundreds', 'money',
  'How many rupees is a fair price for a plate of nihari?',
  'How many rupees is a fair price for a pizza slice?',
  'How many rupees is a fair price for a cinema snack?',
  'How many rupees is a fair price for a dozen eggs?',
  'How many rupees is a fair price for a kilo of apples?',
  'How many rupees is a fair price for a car wash?',
  'How many rupees would you spend on a gift for a close friend’s birthday?',
  'How many rupees is a fair price for a haircut at a local barber?',
  'How many rupees is a fair price for a paperback book?',
  'How many rupees is a fair delivery charge for food?');
add('hundreds', 'fun',
  'How many films have you watched more than once?',
  'How many songs could you sing along to?',
  'How many hours have you spent watching cricket this year?',
  'How many comics or storybooks have you read?');
add('hundreds', 'work',
  'How many hours of training have you had at work?',
  'How many files are in your downloads folder?',
  'How many unread work messages do you have?');
add('hundreds', 'food',
  'How many kilos of rice does your household eat in a year?',
  'How many cups of coffee have you had this year?',
  'How many times have you eaten biryani in your life?',
  'How many litres of milk does your home use in a year?');
add('hundreds', 'home',
  'How many items of clothing do you own?',
  'How many things are in your kitchen cupboards?',
  'How many plants could fit in your dream garden?');
add('hundreds', 'health',
  'How many minutes of exercise do you do in a week?',
  'How many hours of exercise have you done this year?',
  'How many hours of sleep do you get in a month?');
add('hundreds', 'tech',
  'How many hours have you spent on your laptop this month?',
  'How many emails have you sent this year?',
  'How many websites do you have an account on?');

add('thousands', 'eid',
  'How many rupees of Eidi did you get last year?',
  'How many rupees would you spend on Eid clothes for yourself?',
  'How many rupees is a fair price for a sacrificial goat?',
  'How many rupees should Eidi for a teenager be?',
  'How many rupees would you spend on Chand Raat shopping?');
add('thousands', 'wedding',
  'How many rupees should a wedding guest give as salami?',
  'How many rupees would you spend on a wedding outfit for a friend’s wedding?',
  'How many rupees should a mehndi function cost?',
  'How many guests could the biggest wedding hall you have seen hold?',
  'How many rupees would you spend on wedding photos?');
add('thousands', 'pakistan',
  'How many rupees is a fair monthly electricity bill in summer?',
  'How many rupees is a fair price for a ticket from Karachi to Lahore by train?',
  'How many rupees is a fair monthly rent for a small flat?',
  'How many people live on your street, do you think?',
  'How many rupees would you pay for a day at a water park?');
add('thousands', 'office',
  'How many emails are in your work inbox altogether?',
  'How many hours do you think you have worked in your whole life?',
  'How many rupees should a team dinner cost per person?',
  'How many messages have you sent on work chat this year?');
add('thousands', 'childhood',
  'How many rupees did you save in your piggy bank at its fullest?',
  'How many hours of cartoons did you watch as a child?',
  'How many rupees would you pay for your favourite childhood toy today?');
add('thousands', 'phone',
  'How many rupees should a good phone cost?',
  'How many notifications did you get this month?',
  'How many minutes did you spend on calls this year?');
add('thousands', 'health',
  'How many steps did you walk yesterday?',
  'How many rupees is a fair monthly gym fee?',
  'How many calories do you eat in a day?');
add('thousands', 'money',
  'How many rupees is a fair price for a good watch?',
  'How many rupees should a weekend away for two cost?',
  'How many rupees is a fair price for a winter jacket?',
  'How many rupees would you spend on a new sofa?',
  'How many rupees is a fair price for a bicycle?',
  'How many rupees is a fair price for a laptop bag?',
  'How many rupees is a fair price for a pair of sunglasses?',
  'How many rupees should a nice dinner out for four cost?');
add('thousands', 'social',
  'How many people have you shaken hands with this year?',
  'How many birthday messages have you sent in your life?',
  'How many people are in all your WhatsApp groups together?');
add('thousands', 'travel',
  'How many rupees should a flight from Karachi to Islamabad cost?',
  'How many rupees should a night in a good hotel in the northern areas cost?',
  'How many rupees would you spend on a week’s holiday?',
  'How many kilometres away is the furthest country you want to visit?');
add('thousands', 'fun',
  'How many rupees would you pay for a ticket to a cricket final?',
  'How many rupees should a new video game cost?',
  'How many photos are in your family’s old albums?',
  'How many rupees would you spend on a hobby in a year?');
add('thousands', 'tech',
  'How many rupees should a good pair of headphones cost?',
  'How many files are on your laptop?',
  'How many rupees is a fair monthly internet bill?');
// "How much would someone have to pay you…": answers swing from a few hundred to millions, so only a few
add('thousands', 'dare',
  'How many rupees would someone have to pay you to eat a raw onion like an apple?',
  'How many rupees would someone have to pay you to go a week without your phone?',
  'How many rupees would someone have to pay you to sing a song at the next office party?',
  'How many rupees would someone have to pay you to shave your head?',
  'How many rupees would someone have to pay you to give up chai for a month?',
  'How many rupees would someone have to pay you to wear your clothes inside out for a day?',
  'How many rupees would someone have to pay you to eat ten green chillies?',
  'How many rupees would someone have to pay you to sleep in the office for a night?');

add('ones', 'eid',
  'How many kinds of sweet dish should an Eid table have?',
  'How many times do you go back for seconds at an iftar party?');
add('ones', 'office',
  'How many times a day do you check the office fridge?',
  'How many pens have you borrowed and never returned?',
  'How many hours a week do you work after office hours?');
add('ones', 'home',
  'How many keys do you have that you don’t know what they open?',
  'How many chargers have you lost this year?',
  'How many takeaway menus are in your kitchen drawer?');
add('ones', 'wedding',
  'How many wedding invitations are on your fridge or shelf right now?',
  'How many times have you danced on stage at a wedding?');
add('ones', 'childhood',
  'How many times did you run away from a haircut as a child?',
  'How many pets did you beg your parents for as a child?');
add('ones', 'fun',
  'How many jokes do you know by heart?',
  'How many times have you laughed so hard you cried this year?',
  'How many magic tricks can you do?');

add('tens', 'office',
  'How many minutes does it take you to reply to your manager?',
  'How many people did you talk to at work yesterday?',
  'How many minutes do you spend on your lunch order?');
add('tens', 'pakistan',
  'How many minutes would you wait for the electricity to come back before going out?',
  'How many rupees is a fair price for a cup of chai at a roadside stall in winter?',
  'How many minutes is your longest trip across your city?');
add('tens', 'eid',
  'How many minutes does it take you to get dressed on Eid morning?',
  'How many Eid greetings do you get on WhatsApp?');
add('tens', 'wedding',
  'How many minutes does a nikah ceremony take?',
  'How many selfies do you take at a wedding?',
  'How many minutes would you stand in the food queue at a wedding?');
add('tens', 'childhood',
  'How many minutes did you walk to school?',
  'How many friends did you play with on your street?');
add('tens', 'food',
  'How many rotis could your whole family finish at one dinner?',
  'How many minutes would you wait for fresh jalebis?',
  'How many minutes does your favourite dish take to cook?');

add('hundreds', 'wedding',
  'How many dishes have you eaten at weddings this year?',
  'How many rupees would you spend on mehndi for a wedding?');
add('hundreds', 'eid',
  'How many rupees should a box of Eid sweets cost?',
  'How many photos do you take over Eid?');
add('hundreds', 'office',
  'How many sticky notes have you used this year?',
  'How many files have you made at work this year?');
add('hundreds', 'childhood',
  'How many rupees was the most you ever had as a child?',
  'How many books did you read as a child?');
add('hundreds', 'pakistan',
  'How many rupees is a fair price for a plate of gol gappay?',
  'How many rupees is a fair rickshaw fare to the airport?');

add('thousands', 'wedding',
  'How many rupees should a wedding cake cost?',
  'How many rupees would you spend on decorations for a mehndi at home?');
add('thousands', 'office',
  'How many rupees should a good office chair cost?',
  'How many hours have you spent at your current desk?');
add('thousands', 'childhood',
  'How many rupees would you pay for your favourite childhood sweet today, if it were the last box ever?',
  'How many rupees did your first bicycle cost?');
add('thousands', 'home',
  'How many rupees should a good ceiling fan cost?',
  'How many rupees would you spend on a new bed?',
  'How many rupees is a fair price for a good pressure cooker?');

add('scale', 'eid',
  'On a scale of 1 to 10, how much do you enjoy Eid prayers in the morning?',
  'On a scale of 1 to 10, how good are your Eid clothes this year?');
add('scale', 'wedding',
  'On a scale of 1 to 10, how much do you enjoy the baraat?',
  'On a scale of 1 to 10, how good are you at finding your table at a wedding?');
add('scale', 'childhood',
  'On a scale of 1 to 10, how good were you at climbing trees?',
  'On a scale of 1 to 10, how good were you at sport at school?');
