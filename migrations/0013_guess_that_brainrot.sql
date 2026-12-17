-- Content hashes address the static media. Only D1 maps a sound to its picture.
CREATE TABLE brainrot_clips (
  region TEXT NOT NULL CHECK (region IN ('PK','IN','WW')),
  label TEXT NOT NULL,
  alt TEXT NOT NULL,
  clip TEXT PRIMARY KEY,
  photo TEXT NOT NULL UNIQUE,
  audio_source TEXT NOT NULL,
  photo_source TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

INSERT INTO brainrot_clips (region, label, alt, clip, photo, audio_source, photo_source) VALUES
  ('PK', 'Maro Mujhe Maro', 'Cricket fan in a green jersey being interviewed', '0906ee5a9eb3add5', '31139ac840c9c0cf', 'https://myinstants.net/videopage/indian_o-bhai-maro-mujhe-maro-meme-video-download_405/', 'https://myinstants.net/videopage/indian_o-bhai-maro-mujhe-maro-meme-video-download_405/'),
  ('PK', 'Pawri Ho Rahi Hai', 'Woman outdoors filming a selfie with friends', 'c78a40ffa12f08ad', 'f34d622229e5e0b6', 'https://myinstants.net/videopage/indian_ye-hamari-car-hai-viral-meme-video-download-ye-hamari-car-hai-memes_435/', 'https://myinstants.net/videopage/indian_ye-hamari-car-hai-viral-meme-video-download-ye-hamari-car-hai-memes_435/'),
  ('PK', 'Pakistan school pledge', 'School assembly with a microphone and green caps', '7f3b30a6ed60e219', 'fb449a58718d1ab8', 'https://myinstants.net/memesounds/44f2a97e-9530-495b-8cd3-f979a871e33d/to-sacrifice-my-life-for-pakistan/', 'https://tenor.com/view/pakistan-grape-meme-hes-a-pilot-grape-pilot-gif-18429907'),
  ('PK', 'Tauba Tauba', 'Man in a black cap at a desk', '1016fc8903f7ea73', '38112cdea7167733', 'https://myinstants.net/videopage/indian_tauba-tauba-sara-mood-kharab-kar-diya-meme-download_190/', 'https://myinstants.net/videopage/indian_tauba-tauba-sara-mood-kharab-kar-diya-meme-download_190/'),
  ('PK', 'Abey Saale', 'Man pointing across a studio audience', '68dd125b5e821905', '6a54da75e9b2ef58', 'https://myinstants.net/videopage/indian_abe-saale-meme-download_349/', 'https://myinstants.net/videopage/indian_abe-saale-meme-download_349/'),
  ('IN', 'Bhupendra Jogi', 'Bearded man with glasses at a street interview', '618f7c542af0d64a', '4daf6322a0fe4538', 'https://myinstants.net/videopage/indian_bhupendra-jogi-meme-download_41/', 'https://myinstants.net/videopage/indian_bhupendra-jogi-meme-download_41/'),
  ('IN', 'Aayein?', 'Schoolboy facing a microphone', '3d4300d621b9cf74', 'a2f94c1df567b567', 'https://myinstants.net/videopage/indian_aayein-meme-download_46/', 'https://myinstants.net/videopage/indian_aayein-meme-download_46/'),
  ('IN', 'Elvish Bhai Ke Aage', 'Excited fan in a crowd at night', 'ddb6e171cdab640d', 'ff6b37b8ac336352', 'https://myinstants.net/videopage/indian_elvish-bhai-ke-aage-meme-download_45/', 'https://myinstants.net/videopage/indian_elvish-bhai-ke-aage-meme-download_45/'),
  ('IN', 'Uncle Ji Paani Pila Dijiye', 'Boy in a pink shirt on a rural road', '6f26fb2b4286eab8', '3ce6b4bdb64f2779', 'https://myinstants.net/videopage/indian_uncle-ji-mujhe-pani-pila-dijiye-meme-download_76/', 'https://myinstants.net/videopage/indian_uncle-ji-mujhe-pani-pila-dijiye-meme-download_76/'),
  ('IN', 'Jaldi Wahan Se Hato', 'Man holding a megaphone outdoors', '5fd7284dba0bb2c4', 'ff0026f679d5b099', 'https://myinstants.net/videopage/indian_jaldi-waha-se-hato-meme-download_89/', 'https://myinstants.net/videopage/indian_jaldi-waha-se-hato-meme-download_89/'),
  ('IN', '80 Hazaar Ke Shoes', 'Low angle view of sneakers', 'd3c1dd8849a7f0f6', 'f3bc7ec2abed401d', 'https://myinstants.net/videopage/indian_80-hazar-ke-shoes-meme-video-download_356/', 'https://myinstants.net/videopage/indian_80-hazar-ke-shoes-meme-video-download_356/'),
  ('IN', 'Ruko Zara, Sabar Karo', 'Man holding up his palm in a car', '9a1859f304c18da3', 'cac4e315f96832df', 'https://myinstants.net/videopage/indian_ruko-jara-sabar-karo-meme-video-download_329/', 'https://myinstants.net/videopage/indian_ruko-jara-sabar-karo-meme-video-download_329/'),
  ('WW', 'Emotional Damage', 'Man in a blazer sitting on a couch', '2cfe0916a1a6c578', '735ecc9c7da9bb1d', 'https://myinstants.net/videopage/indian_emotional-damage-meme-download_347/', 'https://myinstants.net/videopage/indian_emotional-damage-meme-download_347/'),
  ('WW', 'El Risitas', 'Man with a moustache laughing in a pink studio', '2c2411bd8fc373d2', 'a7baace53e26d22e', 'https://myinstants.net/videopage/indian_viral-spanish-laughing-guy-meme-video-download-in-high-quality_413/', 'https://myinstants.net/videopage/indian_viral-spanish-laughing-guy-meme-video-download-in-high-quality_413/'),
  ('WW', 'Screaming goat', 'White goat behind a fence', '6670ffc530ae75d2', 'fd2f5ac8830d8428', 'https://myinstants.net/videopage/trending_screaming-goat_329/', 'https://myinstants.net/videopage/trending_screaming-goat_329/'),
  ('WW', 'Look at All Those Chickens', 'Girl looking at a flock of birds', '7a6a72401e7bd57e', '6d1c88bcf69332eb', 'https://myinstants.net/videopage/vine_look-at-all-those-chickens_27/', 'https://myinstants.net/videopage/vine_look-at-all-those-chickens_27/'),
  ('WW', 'In My Mum’s Car', 'Girl in a red shirt in the driver’s seat', '0a79a5bec88736d7', 'c0ac1c5299615c1b', 'https://myinstants.net/videopage/vine_i-m-in-my-mum-s-car_88/', 'https://myinstants.net/videopage/vine_i-m-in-my-mum-s-car_88/'),
  ('WW', 'And They Were Roommates', 'Woman walking next to a parked car', 'b5743765c9098231', '1c55991dcba4e955', 'https://myinstants.net/videopage/vine_and-they-were-roommates_47/', 'https://myinstants.net/videopage/vine_and-they-were-roommates_47/'),
  ('WW', 'An Avocado, Thanks', 'Child unwrapping a present', '436d5c49feeada8a', '8efe4fe1508aa353', 'https://myinstants.net/videopage/vine_avocado_40/', 'https://myinstants.net/videopage/vine_avocado_40/'),
  ('WW', 'What Are Those?', 'Uniformed officer next to a car', 'd6f297aa8eeafb0b', '1a9873a5aa0dd12b', 'https://myinstants.net/videopage/vine_what-are-those_65/', 'https://myinstants.net/videopage/vine_what-are-those_65/');

-- Import media separately. Each key is a short SHA-256 prefix, independent of the pairing.
CREATE TABLE brainrot_media (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('sounds','photos')),
  data TEXT NOT NULL
);
