-- Leonardo Da Cringey: things to draw, and how much AI judging was used each day.
CREATE TABLE cringey_words (
  word TEXT PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 1
);

-- player_id: the host's account ('u:…', AI games started that day) or 'site' (units used by everyone)
CREATE TABLE judge_usage (
  day TEXT NOT NULL,
  player_id TEXT NOT NULL,
  used INTEGER NOT NULL,
  PRIMARY KEY (day, player_id)
);

INSERT INTO cringey_words (word) VALUES
 ('airplane'), ('alarm clock'), ('alien'), ('ant'), ('apple'), ('astronaut'), ('axe'), ('backpack'),
 ('bagpipes'), ('balloon'), ('banana'), ('barbecue'), ('bat'), ('bathtub'), ('beard'), ('bed'),
 ('bee'), ('bicycle'), ('binoculars'), ('birthday cake'), ('bonfire'), ('bowling ball'), ('bow and arrow'), ('broom'),
 ('bucket'), ('bulldozer'), ('burger'), ('bus'), ('butterfly'), ('cactus'), ('camel'), ('camera'),
 ('campfire'), ('candle'), ('cannon'), ('car wash'), ('carrot'), ('castle'), ('cat'), ('ceiling fan'),
 ('chai cup'), ('chainsaw'), ('chair'), ('charpai'), ('cheese'), ('chef'), ('cherry'), ('chess board'),
 ('chicken'), ('Christmas tree'), ('clown'), ('coffee machine'), ('compass'), ('cow'), ('crab'), ('cricket bat'),
 ('crocodile'), ('crown'), ('cupcake'), ('deer'), ('dentist'), ('dinosaur'), ('diver'), ('dog'),
 ('dolphin'), ('donkey'), ('donut'), ('dragon'), ('drum'), ('duck'), ('eagle'), ('ear'),
 ('egg'), ('elephant'), ('elevator'), ('envelope'), ('escalator'), ('explosion'), ('eyeball'), ('fan'),
 ('feather'), ('fire engine'), ('firework'), ('fish'), ('fishing rod'), ('flamingo'), ('flower pot'), ('flying carpet'),
 ('football'), ('fork'), ('fountain'), ('fox'), ('fridge'), ('fried egg'), ('frog'), ('frying pan'),
 ('ghost'), ('giraffe'), ('glasses'), ('goat'), ('grandfather clock'), ('grapes'), ('guitar'), ('hair dryer'),
 ('hammer'), ('hammock'), ('hand'), ('haunted house'), ('hedgehog'), ('helicopter'), ('helmet'), ('hippo'),
 ('honey jar'), ('horse'), ('hot air balloon'), ('hot dog'), ('hourglass'), ('ice cream'), ('igloo'), ('iron'),
 ('island'), ('jacket'), ('jellyfish'), ('juggler'), ('kangaroo'), ('kettle'), ('key'), ('king'),
 ('kite'), ('knight'), ('koala'), ('ladder'), ('ladybird'), ('lamp'), ('laptop'), ('lawnmower'),
 ('lemon'), ('lighthouse'), ('lightning'), ('lion'), ('lipstick'), ('lobster'), ('lollipop'), ('mango'),
 ('mermaid'), ('microphone'), ('minaret'), ('mirror'), ('money bag'), ('monkey'), ('monster truck'), ('moon'),
 ('mosquito'), ('motorbike'), ('mountain'), ('moustache'), ('mouse trap'), ('mummy'), ('mushroom'), ('necklace'),
 ('ninja'), ('nose'), ('octopus'), ('onion'), ('ostrich'), ('owl'), ('padlock'), ('paintbrush'),
 ('palm tree'), ('panda'), ('paper plane'), ('parachute'), ('parrot'), ('peacock'), ('pencil'), ('penguin'),
 ('piano'), ('pineapple'), ('pirate ship'), ('pizza'), ('plug'), ('polar bear'), ('police car'), ('popcorn'),
 ('pumpkin'), ('pyramid'), ('queen'), ('rabbit'), ('rainbow'), ('rat'), ('rickshaw'), ('robot'),
 ('rocket'), ('roller coaster'), ('roller skates'), ('rooster'), ('rubber duck'), ('sailboat'), ('samosa'), ('sandals'),
 ('sandcastle'), ('sandwich'), ('saxophone'), ('scarecrow'), ('scissors'), ('scorpion'), ('screwdriver'), ('seahorse'),
 ('shark'), ('sheep'), ('shopping trolley'), ('shower'), ('skateboard'), ('skeleton'), ('sloth'), ('snail'),
 ('snake'), ('snowman'), ('socks'), ('sofa'), ('spaceship'), ('spider web'), ('spoon'), ('squirrel'),
 ('stairs'), ('starfish'), ('stethoscope'), ('strawberry'), ('submarine'), ('sumo wrestler'), ('sunflower'), ('sunglasses'),
 ('superhero'), ('surfboard'), ('swan'), ('sword'), ('table tennis'), ('tap'), ('teapot'), ('telescope'),
 ('tent'), ('tiger'), ('toaster'), ('toilet'), ('tooth'), ('toothbrush'), ('tornado'), ('tractor'),
 ('traffic light'), ('train'), ('treasure chest'), ('treasure map'), ('trophy'), ('truck'), ('trumpet'), ('turkey'),
 ('turtle'), ('typewriter'), ('umbrella'), ('unicorn'), ('vacuum cleaner'), ('vampire'), ('violin'), ('volcano'),
 ('vulture'), ('washing machine'), ('watering can'), ('watermelon'), ('wedding'), ('whale'), ('wheelbarrow'), ('windmill'),
 ('wizard'), ('zebra'), ('zombie');
