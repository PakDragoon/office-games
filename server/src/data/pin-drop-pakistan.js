// Pin Drop: Pakistan places. Same row shape and rules as pin-drop-world.js (source of D1’s pin_places, never bundled or served):
// [name, lat, lng, difficulty (e / m / h), kind, province, fun fact?]
// Province: PB Punjab, SD Sindh, KP Khyber Pakhtunkhwa, BL Balochistan, IS Islamabad, GB Gilgit-Baltistan, AJK Azad Kashmir.
// Coordinates are WGS84, checked to fall inside Pakistan (web/pin-drop/tools/check-places.py).
// Rows marked "approx" are a well-known point inside a large area (a valley, a desert, a national park) or a site
// whose exact spot is less certain; the scoring curve makes a few kilometres either way not matter.

/** @type {Array<[string, number, number, 'e' | 'm' | 'h', string, string, string?]>} */
export const PAKISTAN = [
  // ---- Cities ----
  ['Karachi', 24.8607, 67.0011, 'e', 'city', 'SD', 'Pakistan’s biggest city was also its first capital.'],
  ['Lahore', 31.5204, 74.3587, 'e', 'city', 'PB'],
  ['Islamabad', 33.6844, 73.0479, 'e', 'city', 'IS', 'Islamabad was built as a planned capital in the 1960s.'],
  ['Rawalpindi', 33.5651, 73.0169, 'e', 'city', 'PB'],
  ['Peshawar', 34.0151, 71.5249, 'e', 'city', 'KP', 'One of the oldest cities in South Asia.'],
  ['Quetta', 30.1798, 66.9750, 'e', 'city', 'BL'],
  ['Multan', 30.1575, 71.5249, 'e', 'city', 'PB', 'Known as the City of Saints.'],
  ['Faisalabad', 31.4504, 73.1350, 'e', 'city', 'PB'],
  ['Hyderabad', 25.3960, 68.3578, 'e', 'city', 'SD'],
  ['Sialkot', 32.4945, 74.5229, 'e', 'city', 'PB', 'Famous for making footballs used around the world.'],
  ['Gwadar', 25.1264, 62.3225, 'e', 'city', 'BL', 'A deep-sea port on the Arabian Sea.'],
  ['Murree', 33.9070, 73.3943, 'e', 'city', 'PB', 'A hill station founded by the British in 1851.'],
  ['Gujranwala', 32.1877, 74.1945, 'e', 'city', 'PB'],
  ['Bahawalpur', 29.3956, 71.6836, 'm', 'city', 'PB'],
  ['Sukkur', 27.7052, 68.8574, 'm', 'city', 'SD'],
  ['Abbottabad', 34.1688, 73.2215, 'e', 'city', 'KP'],
  ['Mardan', 34.1986, 72.0404, 'm', 'city', 'KP'],
  ['Sargodha', 32.0740, 72.6861, 'm', 'city', 'PB'],
  ['Larkana', 27.5570, 68.2264, 'm', 'city', 'SD'],
  ['Gilgit', 35.9208, 74.3089, 'e', 'city', 'GB'],
  ['Skardu', 35.2971, 75.6333, 'e', 'city', 'GB'],
  ['Muzaffarabad', 34.3700, 73.4711, 'e', 'city', 'AJK'],
  ['Mirpur', 33.1484, 73.7518, 'm', 'city', 'AJK'],
  ['Dera Ghazi Khan', 30.0459, 70.6403, 'm', 'city', 'PB'],
  ['Dera Ismail Khan', 31.8314, 70.9019, 'm', 'city', 'KP'],
  ['Chitral', 35.8518, 71.7864, 'm', 'city', 'KP'],
  ['Mingora, Swat', 34.7717, 72.3600, 'e', 'city', 'KP'],
  ['Gujrat', 32.5731, 74.0789, 'm', 'city', 'PB'],
  ['Jhelum', 32.9425, 73.7257, 'm', 'city', 'PB'],
  ['Sahiwal', 30.6682, 73.1114, 'm', 'city', 'PB'],
  ['Rahim Yar Khan', 28.4202, 70.2952, 'm', 'city', 'PB'],
  ['Kohat', 33.5869, 71.4429, 'm', 'city', 'KP'],
  ['Bannu', 32.9889, 70.6056, 'm', 'city', 'KP'],
  ['Nawabshah', 26.2442, 68.4100, 'm', 'city', 'SD'],
  ['Mirpur Khas', 25.5276, 69.0111, 'm', 'city', 'SD'],
  ['Thatta', 24.7461, 67.9235, 'm', 'city', 'SD'],
  ['Turbat', 26.0023, 63.0440, 'm', 'city', 'BL'],
  ['Zhob', 31.3410, 69.4493, 'h', 'city', 'BL'],
  ['Sibi', 29.5430, 67.8773, 'h', 'city', 'BL', 'One of the hottest places in Pakistan.'],
  ['Okara', 30.8138, 73.4534, 'm', 'city', 'PB'],
  ['Kasur', 31.1187, 74.4507, 'm', 'city', 'PB', 'Home of the shrine of the Sufi poet Bulleh Shah.'],
  ['Sheikhupura', 31.7131, 73.9783, 'm', 'city', 'PB'],
  ['Chiniot', 31.7200, 72.9789, 'm', 'city', 'PB', 'Famous for its carved wooden furniture.'],
  ['Jhang', 31.2681, 72.3181, 'm', 'city', 'PB', 'Heer, of the love story Heer Ranjha, came from Jhang.'],
  ['Mianwali', 32.5839, 71.5370, 'm', 'city', 'PB'],
  ['Attock', 33.7660, 72.3609, 'm', 'city', 'PB', 'The Indus and Kabul rivers meet near here.'],
  ['Chakwal', 32.9328, 72.8630, 'h', 'city', 'PB'],
  ['Khanewal', 30.3017, 71.9321, 'h', 'city', 'PB'],
  ['Vehari', 30.0445, 72.3556, 'h', 'city', 'PB'],
  ['Swabi', 34.1201, 72.4697, 'h', 'city', 'KP'],
  ['Nowshera', 34.0105, 71.9748, 'm', 'city', 'KP'],
  ['Charsadda', 34.1453, 71.7308, 'h', 'city', 'KP'],
  ['Mansehra', 34.3302, 73.1968, 'm', 'city', 'KP'],
  ['Haripur', 33.9946, 72.9106, 'h', 'city', 'KP'],
  ['Hub', 25.0500, 66.8833, 'h', 'city', 'BL'],
  ['Khuzdar', 27.8000, 66.6167, 'h', 'city', 'BL'],
  ['Panjgur', 26.9644, 64.0903, 'h', 'city', 'BL'],
  ['Chaman', 30.9210, 66.4597, 'h', 'city', 'BL'],
  ['Ormara', 25.2088, 64.6357, 'h', 'city', 'BL'],
  ['Pasni', 25.2631, 63.4710, 'h', 'city', 'BL'],
  ['Jacobabad', 28.2769, 68.4514, 'h', 'city', 'SD', 'One of the hottest cities on Earth.'],
  ['Shikarpur', 27.9556, 68.6382, 'h', 'city', 'SD'],
  ['Khairpur', 27.5295, 68.7592, 'h', 'city', 'SD'],
  ['Badin', 24.6560, 68.8370, 'h', 'city', 'SD'],
  ['Umerkot', 25.3616, 69.7362, 'h', 'city', 'SD', 'The Mughal emperor Akbar was born here.'],
  ['Dadu', 26.7319, 67.7750, 'h', 'city', 'SD'],
  ['Muzaffargarh', 30.0736, 71.1805, 'h', 'city', 'PB'],
  ['Kotli', 33.5180, 73.9022, 'h', 'city', 'AJK'],
  ['Rawalakot', 33.8578, 73.7604, 'h', 'city', 'AJK'],
  ['Parachinar', 33.8992, 70.1008, 'h', 'city', 'KP'],
  ['Kalat', 29.0270, 66.5900, 'h', 'city', 'BL'],
  ['Gujar Khan', 33.2533, 73.3043, 'h', 'city', 'PB'],
  ['Toba Tek Singh', 30.9709, 72.4826, 'h', 'city', 'PB', 'Also the title of Saadat Hasan Manto’s famous short story.'],
  ['Narowal', 32.1020, 74.8730, 'h', 'city', 'PB'],
  ['Mandi Bahauddin', 32.5861, 73.4917, 'h', 'city', 'PB'],
  ['Khushab', 32.2968, 72.3525, 'h', 'city', 'PB'],
  ['Bhakkar', 31.6253, 71.0657, 'h', 'city', 'PB'],
  ['Layyah', 30.9693, 70.9428, 'h', 'city', 'PB'],
  ['Bahawalnagar', 29.9987, 73.2536, 'h', 'city', 'PB'],
  ['Chilas', 35.4206, 74.0964, 'h', 'city', 'GB'],
  ['Dir', 35.2050, 71.8760, 'h', 'city', 'KP'],
  ['Miranshah', 33.0000, 70.0667, 'h', 'city', 'KP'],
  ['Wazirabad', 32.4436, 74.1200, 'm', 'city', 'PB', 'Famous for its cutlery.'],
  ['Kharian', 32.8110, 73.8650, 'm', 'city', 'PB'],
  ['Hafizabad', 32.0712, 73.6880, 'm', 'city', 'PB'],
  ['Kamoke', 31.9750, 74.2230, 'm', 'city', 'PB'],
  ['Daska', 32.3240, 74.3500, 'm', 'city', 'PB'],
  ['Lalamusa', 32.7010, 73.9580, 'h', 'city', 'PB'],
  ['Talagang', 32.9283, 72.4158, 'h', 'city', 'PB'],
  ['Bhera', 32.4826, 72.9078, 'm', 'city', 'PB'],
  ['Kalabagh', 32.9614, 71.5464, 'm', 'city', 'PB', 'The proposed Kalabagh Dam, named after it, has been debated for decades.'],
  ['Jaranwala', 31.3330, 73.4190, 'h', 'city', 'PB'],
  ['Gojra', 31.1490, 72.6860, 'h', 'city', 'PB'],
  ['Kamalia', 30.7270, 72.6450, 'h', 'city', 'PB'],
  ['Burewala', 30.1667, 72.6500, 'h', 'city', 'PB'],
  ['Mian Channu', 30.4400, 72.3550, 'h', 'city', 'PB'],
  ['Shujabad', 29.8800, 71.2950, 'h', 'city', 'PB', 'Famous for its mangoes.'],
  ['Kot Addu', 30.4700, 70.9660, 'h', 'city', 'PB'],
  ['Lodhran', 29.5339, 71.6324, 'h', 'city', 'PB'],
  ['Ahmedpur East', 29.1430, 71.2580, 'h', 'city', 'PB'],
  ['Sadiqabad', 28.3091, 70.1307, 'm', 'city', 'PB'],
  ['Rajanpur', 29.1044, 70.3301, 'm', 'city', 'PB'],
  ['Tank', 32.2167, 70.3833, 'h', 'city', 'KP'],
  ['Lakki Marwat', 32.6077, 70.9113, 'h', 'city', 'KP'],
  ['Karak', 33.1167, 71.0950, 'm', 'city', 'KP'],
  ['Hangu', 33.5281, 71.0571, 'm', 'city', 'KP'],
  ['Batkhela', 34.6175, 71.9706, 'm', 'city', 'KP'],
  ['Timergara', 34.8286, 71.8417, 'm', 'city', 'KP'],
  ['Besham', 34.9260, 72.8830, 'm', 'city', 'KP'],
  ['Battagram', 34.6779, 73.0233, 'h', 'city', 'KP'],
  ['Wana', 32.2983, 69.5792, 'm', 'city', 'KP'],
  ['Bagh', 33.9806, 73.7762, 'm', 'city', 'AJK'],
  ['Pallandari', 33.7140, 73.6860, 'h', 'city', 'AJK'],
  ['Bhimber', 32.9750, 74.0790, 'h', 'city', 'AJK'],
  ['Hattian Bala', 34.1690, 73.7430, 'h', 'city', 'AJK'],
  ['Sost', 36.6950, 74.8250, 'h', 'city', 'GB'], // approx
  ['Gupis', 36.2310, 73.4460, 'h', 'city', 'GB'], // approx
  ['Loralai', 30.3705, 68.5980, 'm', 'city', 'BL'],
  ['Pishin', 30.5800, 66.9960, 'm', 'city', 'BL'],
  ['Mastung', 29.7997, 66.8455, 'm', 'city', 'BL'],
  ['Nushki', 29.5522, 66.0225, 'h', 'city', 'BL'],
  ['Kharan', 28.5833, 65.4167, 'h', 'city', 'BL'],
  ['Dalbandin', 28.8880, 64.4060, 'h', 'city', 'BL'],
  ['Taftan', 28.9650, 61.5950, 'm', 'city', 'BL', 'The main road crossing into Iran.'], // approx
  ['Dera Murad Jamali', 28.5466, 68.2231, 'h', 'city', 'BL'],
  ['Dera Bugti', 29.0361, 69.1585, 'h', 'city', 'BL'],
  ['Uthal', 25.8075, 66.6218, 'h', 'city', 'BL'],
  ['Jiwani', 25.0480, 61.7420, 'h', 'city', 'BL'],
  ['Jamshoro', 25.4300, 68.2800, 'm', 'city', 'SD', 'Home of the University of Sindh.'],
  ['Mithi', 24.7400, 69.8000, 'm', 'city', 'SD'],
  ['Sanghar', 26.0465, 68.9481, 'm', 'city', 'SD'],
  ['Ghotki', 28.0060, 69.3150, 'm', 'city', 'SD'],
  ['Kashmore', 28.4330, 69.5830, 'h', 'city', 'SD'],
  ['Kambar', 27.5870, 68.0010, 'h', 'city', 'SD'],
  ['Naushahro Feroze', 26.8400, 68.1220, 'h', 'city', 'SD'],
  ['Tando Adam', 25.7680, 68.6620, 'h', 'city', 'SD'],
  ['Tando Allahyar', 25.4600, 68.7190, 'h', 'city', 'SD'],
  ['Tando Muhammad Khan', 25.1230, 68.5350, 'h', 'city', 'SD'],
  ['Matiari', 25.5970, 68.4460, 'h', 'city', 'SD'],
  ['Sujawal', 24.6060, 68.0710, 'h', 'city', 'SD'],
  ['Keti Bandar', 24.1440, 67.4500, 'h', 'city', 'SD'],
  ['Pattoki', 31.0210, 73.8500, 'h', 'city', 'PB', 'Famous for its plant nurseries.'],
  ['Arifwala', 30.2906, 73.0656, 'h', 'city', 'PB'],
  ['Chishtian', 29.7960, 72.8580, 'h', 'city', 'PB'],
  ['Shakargarh', 32.2630, 75.1600, 'h', 'city', 'PB'],
  ['Kandhkot', 28.2440, 69.1820, 'h', 'city', 'SD'],
  ['Shahdadkot', 27.8470, 67.9050, 'h', 'city', 'SD'],
  ['Hala', 25.8150, 68.4250, 'h', 'city', 'SD'],

  // ---- Lahore ----
  ['Badshahi Mosque', 31.5882, 74.3098, 'e', 'holy', 'PB', 'Built by the Mughal emperor Aurangzeb in 1673.'],
  ['Lahore Fort', 31.5895, 74.3153, 'e', 'history', 'PB', 'A UNESCO World Heritage Site, together with the Shalimar Gardens.'],
  ['Minar-e-Pakistan', 31.5925, 74.3095, 'e', 'landmark', 'PB', 'It marks where the Lahore Resolution was passed on 23 March 1940.'],
  ['Wagah Border', 31.6045, 74.5690, 'e', 'landmark', 'PB', 'The flag-lowering ceremony here happens every evening.'],
  ['Gaddafi Stadium', 31.5134, 74.3333, 'e', 'sport', 'PB', 'It hosted the 1996 Cricket World Cup final.'],
  ['Shalimar Gardens, Lahore', 31.5858, 74.3819, 'm', 'history', 'PB', 'Laid out for Shah Jahan in 1641.'],
  ['Wazir Khan Mosque', 31.5830, 74.3233, 'm', 'holy', 'PB', 'Famous for its tile work, built in the 1630s.'],
  ['Data Darbar', 31.5790, 74.3040, 'm', 'holy', 'PB', 'The shrine of Ali Hujwiri, known as Data Ganj Bakhsh.'],
  ['Jahangir’s Tomb', 31.6222, 74.3030, 'h', 'history', 'PB', 'The tomb of the Mughal emperor Jahangir.'],
  ['Anarkali Bazaar', 31.5680, 74.3090, 'e', 'landmark', 'PB'],
  ['Allama Iqbal International Airport', 31.5216, 74.4036, 'e', 'landmark', 'PB'],
  ['Punjab University', 31.4985, 74.3016, 'e', 'landmark', 'PB', 'Founded in 1882, the oldest university in Pakistan.'],
  ['Chauburji', 31.5512, 74.3051, 'm', 'history', 'PB', 'A Mughal gateway whose name means “four towers”.'],
  ['Bagh-e-Jinnah', 31.5540, 74.3290, 'm', 'nature', 'PB'],
  ['LUMS', 31.4707, 74.4111, 'm', 'landmark', 'PB'],
  ['Raiwind', 31.2482, 74.2160, 'e', 'city', 'PB', 'It hosts the yearly Tablighi Jamaat gathering.'],
  ['Liberty Market', 31.5106, 74.3437, 'e', 'landmark', 'PB'], // approx

  // ---- Islamabad and Rawalpindi ----
  ['Faisal Mosque', 33.7295, 73.0372, 'e', 'holy', 'IS', 'Named after King Faisal of Saudi Arabia, who helped pay for it.'],
  ['Pakistan Monument', 33.6932, 73.0689, 'e', 'landmark', 'IS', 'Its four large petals stand for the four provinces.'],
  ['Daman-e-Koh', 33.7393, 73.0566, 'm', 'nature', 'IS'],
  ['Centaurus Mall', 33.7077, 73.0503, 'm', 'landmark', 'IS'],
  ['Rawal Lake', 33.7025, 73.1239, 'm', 'nature', 'IS'],
  ['Parliament House, Islamabad', 33.7300, 73.0980, 'm', 'landmark', 'IS'],
  ['Rawalpindi Cricket Stadium', 33.6505, 73.0766, 'm', 'sport', 'PB'],
  ['Blue Area', 33.7110, 73.0600, 'e', 'landmark', 'IS'], // approx
  ['F-9 Park', 33.7000, 73.0250, 'e', 'nature', 'IS'],
  ['Liaquat Bagh', 33.6045, 73.0640, 'e', 'history', 'PB', 'Liaquat Ali Khan (1951) and Benazir Bhutto (2007) were both assassinated here.'], // approx
  ['Islamabad International Airport', 33.5500, 72.8400, 'e', 'landmark', 'PB', 'Opened in 2018, it is in fact some 25 km from the city.'], // approx
  ['Quaid-i-Azam University', 33.7470, 73.1380, 'm', 'landmark', 'IS'],
  ['NUST', 33.6425, 72.9905, 'm', 'landmark', 'IS'],
  ['Golra Sharif', 33.6930, 72.9770, 'm', 'holy', 'IS'], // approx
  ['Simly Dam', 33.7190, 73.3400, 'm', 'nature', 'IS'],
  ['Rawat Fort', 33.4950, 73.1980, 'h', 'history', 'PB'],
  ['Kahuta', 33.5917, 73.3875, 'm', 'city', 'PB', 'Home of the Khan Research Laboratories.'],

  // ---- Karachi ----
  ['Mazar-e-Quaid', 24.8756, 67.0408, 'e', 'landmark', 'SD', 'The resting place of Quaid-e-Azam Muhammad Ali Jinnah.'],
  ['Clifton Beach', 24.7940, 67.0390, 'e', 'nature', 'SD'],
  ['National Stadium, Karachi', 24.8963, 67.0817, 'm', 'sport', 'SD'],
  ['Frere Hall', 24.8473, 67.0329, 'm', 'landmark', 'SD', 'Built in the 1860s and named after Sir Bartle Frere.'],
  ['Port Grand', 24.8453, 66.9955, 'm', 'landmark', 'SD'],
  ['Empress Market', 24.8606, 67.0295, 'm', 'landmark', 'SD', 'Named after Queen Victoria, Empress of India.'],
  ['Jinnah International Airport', 24.9065, 67.1608, 'm', 'landmark', 'SD'],
  ['Hawke’s Bay', 24.8600, 66.8600, 'h', 'nature', 'SD', 'Green turtles come ashore here to lay their eggs.'], // approx
  ['Manora Island', 24.8000, 66.9800, 'h', 'nature', 'SD'], // approx
  ['Teen Talwar', 24.8337, 67.0330, 'e', 'landmark', 'SD', 'Its three swords stand for Unity, Faith and Discipline.'],
  ['Abdullah Shah Ghazi shrine', 24.8115, 67.0300, 'e', 'holy', 'SD'],
  ['Burns Road', 24.8560, 67.0150, 'e', 'landmark', 'SD'],
  ['University of Karachi', 24.9420, 67.1150, 'e', 'landmark', 'SD'],
  ['Aga Khan University Hospital', 24.8920, 67.0740, 'e', 'landmark', 'SD'],
  ['Chaukhandi Tombs', 24.8600, 67.2900, 'm', 'history', 'SD'], // approx

  // ---- Sindh ----
  ['Mohenjo-daro', 27.3294, 68.1389, 'e', 'history', 'SD', 'Built around 2500 BCE, one of the world’s earliest cities.'],
  ['Makli Necropolis', 24.7534, 67.9075, 'm', 'history', 'SD', 'One of the largest graveyards in the world.'],
  ['Keenjhar Lake', 24.9333, 68.0500, 'm', 'nature', 'SD', 'One of Pakistan’s largest freshwater lakes; it supplies water to Karachi.'],
  ['Ranikot Fort', 25.8986, 67.9019, 'm', 'history', 'SD', 'Often called the Great Wall of Sindh.'],
  ['Lal Shahbaz Qalandar shrine, Sehwan', 26.4243, 67.8616, 'm', 'holy', 'SD', 'Famous for its dhamaal.'],
  ['Thar Desert', 24.7400, 70.1500, 'm', 'nature', 'SD'], // approx: Tharparkar
  ['Kot Diji Fort', 27.3446, 68.7060, 'h', 'history', 'SD'],
  ['Bhit Shah', 25.8030, 68.4920, 'h', 'holy', 'SD', 'Resting place of the Sufi poet Shah Abdul Latif Bhittai.'], // approx
  ['Manchar Lake', 26.4167, 67.6667, 'h', 'nature', 'SD', 'Pakistan’s largest freshwater lake.'],
  ['Nagarparkar', 24.3556, 70.7550, 'h', 'nature', 'SD'],
  ['Haleji Lake', 24.8000, 67.7700, 'm', 'nature', 'SD'], // approx
  ['Gorakh Hill', 26.8650, 67.1400, 'm', 'nature', 'SD'], // approx
  ['Banbhore', 24.7507, 67.5226, 'h', 'history', 'SD', 'Many historians think it was Debal, where Muhammad bin Qasim landed in 712.'], // approx

  // ---- Punjab ----
  ['Harappa', 30.6314, 72.8639, 'm', 'history', 'PB', 'The Indus Valley Civilisation is also called the Harappan Civilisation after it.'],
  ['Taxila', 33.7450, 72.8300, 'm', 'history', 'PB', 'A UNESCO World Heritage Site.'],
  ['Rohtas Fort', 32.9622, 73.5886, 'm', 'history', 'PB', 'Built by Sher Shah Suri in the 16th century.'],
  ['Katas Raj Temples', 32.7239, 72.9517, 'm', 'holy', 'PB'],
  ['Khewra Salt Mine', 32.6478, 73.0083, 'm', 'nature', 'PB', 'The world’s second-largest salt mine.'],
  ['Noor Mahal', 29.3880, 71.6810, 'm', 'history', 'PB', 'Built in 1872 by the Nawab of Bahawalpur.'],
  ['Derawar Fort', 28.7678, 71.3342, 'm', 'history', 'PB', 'Its 40 bastions can be seen from far across the Cholistan Desert.'],
  ['Cholistan Desert', 28.5000, 71.5000, 'm', 'nature', 'PB'], // approx
  ['Kartarpur Gurdwara', 32.0872, 75.0161, 'm', 'holy', 'PB', 'Guru Nanak spent his last years here; the corridor opened in 2019.'],
  ['Nankana Sahib', 31.4500, 73.7060, 'm', 'holy', 'PB', 'Birthplace of Guru Nanak, founder of Sikhism.'],
  ['Gurdwara Panja Sahib, Hasan Abdal', 33.8195, 72.6890, 'm', 'holy', 'PB', 'One of the holiest Sikh sites.'],
  ['Shah Rukn-e-Alam, Multan', 30.1990, 71.4719, 'm', 'holy', 'PB', 'Multan’s famous 14th-century tomb.'],
  ['Faisalabad Clock Tower', 31.4189, 73.0790, 'm', 'landmark', 'PB', 'Eight bazaars spread out from it like the Union Jack.'],
  ['Mangla Dam', 33.1422, 73.6453, 'm', 'landmark', 'AJK'],
  ['Uch Sharif', 29.2333, 71.0667, 'h', 'holy', 'PB'], // approx
  ['Hiran Minar', 31.7614, 73.9523, 'h', 'history', 'PB', 'Built by Emperor Jahangir in memory of his pet antelope.'], // approx
  ['Fort Munro', 29.9000, 69.9700, 'h', 'nature', 'PB'], // approx
  ['Pakpattan', 30.3436, 73.3866, 'h', 'holy', 'PB', 'Home of the shrine of Baba Farid.'],
  ['Kallar Kahar', 32.7760, 72.6990, 'e', 'nature', 'PB'],
  ['Attock Fort', 33.8930, 72.2420, 'm', 'history', 'PB', 'Built by Emperor Akbar in the 1580s, beside the Indus.'],
  ['Changa Manga', 31.0830, 73.9670, 'm', 'nature', 'PB', 'A huge man-made forest, first planted in the 1860s.'], // approx
  ['Sakhi Sarwar', 29.9910, 70.3000, 'm', 'holy', 'PB'],
  ['Chashma Barrage', 32.4330, 71.3830, 'm', 'landmark', 'PB'], // approx
  ['Taunsa Sharif', 30.7040, 70.6500, 'h', 'holy', 'PB'],
  ['Namal Lake', 32.6680, 71.8030, 'h', 'nature', 'PB'], // approx

  // ---- Khyber Pakhtunkhwa ----
  ['Tarbela Dam', 34.0897, 72.6983, 'm', 'landmark', 'KP', 'One of the largest earth-filled dams in the world.'],
  ['Khyber Pass', 34.0758, 71.2039, 'm', 'history', 'KP', 'A historic route between Pakistan and Afghanistan.'],
  ['Torkham Border', 34.1100, 71.0870, 'm', 'landmark', 'KP'],
  ['Takht-i-Bahi', 34.2867, 71.9464, 'm', 'history', 'KP', 'The ruins of a Buddhist monastery, a UNESCO World Heritage Site.'],
  ['Naran', 34.9090, 73.6507, 'e', 'nature', 'KP'],
  ['Kaghan Valley', 34.7939, 73.5278, 'm', 'nature', 'KP'],
  ['Lake Saiful Muluk', 34.8770, 73.6930, 'e', 'nature', 'KP', 'At about 3,200 m, one of the highest lakes in Pakistan.'],
  ['Babusar Top', 35.1500, 74.0500, 'm', 'nature', 'KP', 'The pass is about 4,170 m high.'],
  ['Kalam', 35.4888, 72.5795, 'm', 'nature', 'KP'],
  ['Malam Jabba', 34.7996, 72.5720, 'm', 'nature', 'KP', 'Home to one of Pakistan’s few ski resorts.'],
  ['Nathia Gali', 34.0729, 73.3814, 'm', 'nature', 'KP'],
  ['Kalash Valleys', 35.7400, 71.7400, 'm', 'nature', 'KP', 'Home of the Kalash people, known for their colourful festivals.'], // approx: Bumburet
  ['Kumrat Valley', 35.5333, 72.2167, 'm', 'nature', 'KP'], // approx
  ['Tirich Mir', 36.2550, 71.8417, 'h', 'nature', 'KP', 'The highest mountain of the Hindu Kush, at 7,708 m.'],
  ['Shogran', 34.6390, 73.4610, 'h', 'nature', 'KP'], // approx
  ['Lulusar Lake', 35.0790, 73.9420, 'h', 'nature', 'KP'], // approx
  ['Balakot', 34.5486, 73.3505, 'h', 'city', 'KP'],
  ['Qissa Khwani Bazaar', 34.0080, 71.5730, 'e', 'history', 'KP', 'Its name means “Storytellers’ Market”.'], // approx
  ['Islamia College, Peshawar', 34.0010, 71.4870, 'e', 'landmark', 'KP'],
  ['Bab-e-Khyber', 33.9990, 71.3730, 'e', 'landmark', 'KP'],
  ['Warsak Dam', 34.1630, 71.3580, 'm', 'landmark', 'KP'],
  ['Khanpur Dam', 33.8030, 72.9350, 'm', 'nature', 'KP'],
  ['Ghulam Ishaq Khan Institute', 34.0690, 72.6440, 'm', 'landmark', 'KP'],
  ['Bahrain, Swat', 35.2060, 72.5450, 'm', 'nature', 'KP'],
  ['Lowari Tunnel', 35.3500, 71.8000, 'm', 'landmark', 'KP', 'Opened in 2017, it keeps Chitral connected through the winter.'], // approx
  ['Thandiani', 34.2330, 73.3500, 'h', 'nature', 'KP'], // approx

  // ---- Gilgit-Baltistan ----
  ['K2', 35.8825, 76.5133, 'e', 'nature', 'GB', 'The world’s second-highest mountain, at 8,611 m.'],
  ['Nanga Parbat', 35.2375, 74.5892, 'e', 'nature', 'GB', 'At 8,126 m, the ninth-highest mountain in the world.'],
  ['Hunza Valley', 36.3167, 74.6500, 'e', 'nature', 'GB'], // Karimabad
  ['Attabad Lake', 36.3380, 74.8550, 'e', 'nature', 'GB', 'It formed after a landslide blocked the Hunza River in January 2010.'], // approx
  ['Khunjerab Pass', 36.8500, 75.4280, 'm', 'landmark', 'GB', 'At about 4,700 m, one of the highest paved border crossings in the world.'],
  ['Fairy Meadows', 35.3850, 74.5780, 'm', 'nature', 'GB', 'It looks straight at Nanga Parbat.'],
  ['Deosai Plains', 34.9800, 75.4000, 'm', 'nature', 'GB', 'One of the highest plateaus in the world, at about 4,100 m.'], // approx
  ['Passu Cones', 36.4700, 74.8950, 'm', 'nature', 'GB'], // approx
  ['Baltit Fort', 36.3262, 74.6693, 'm', 'history', 'GB'],
  ['Rakaposhi', 36.1425, 74.4890, 'm', 'nature', 'GB', 'It rises to 7,788 m.'],
  ['Shangrila Resort, Skardu', 35.4240, 75.4450, 'm', 'nature', 'GB'], // approx: Lower Kachura Lake
  ['Shandur Pass', 36.0750, 72.5300, 'm', 'sport', 'KP', 'Its polo ground, at about 3,700 m, is often called the highest in the world.'], // approx
  ['Naltar Valley', 36.1600, 74.1800, 'h', 'nature', 'GB'], // approx
  ['Satpara Lake', 35.2290, 75.6250, 'h', 'nature', 'GB'],
  ['Shigar Fort', 35.4239, 75.7408, 'h', 'history', 'GB'],
  ['Khaplu', 35.1592, 76.3331, 'h', 'history', 'GB'],
  ['Astore', 35.3667, 74.8500, 'h', 'nature', 'GB'], // approx
  ['Junction of three mountain ranges', 35.7700, 74.6100, 'm', 'nature', 'GB', 'The Himalaya, Karakoram and Hindu Kush meet near here.'], // approx
  ['Concordia', 35.7440, 76.5130, 'h', 'nature', 'GB', 'Where the Baltoro and Godwin-Austen glaciers meet, below K2.'],
  ['Masherbrum', 35.6417, 76.3047, 'h', 'nature', 'GB', 'Also called K1, the first peak surveyed in the Karakoram.'],

  // ---- Azad Kashmir ----
  ['Neelum Valley', 34.7917, 74.1878, 'e', 'nature', 'AJK'], // approx: Sharda
  ['Arang Kel', 34.8100, 74.3500, 'm', 'nature', 'AJK'], // approx
  ['Keran', 34.6460, 73.9560, 'm', 'nature', 'AJK'],
  ['Pir Chinasi', 34.3890, 73.5520, 'm', 'nature', 'AJK'], // approx
  ['Banjosa Lake', 33.8000, 73.8100, 'm', 'nature', 'AJK'], // approx
  ['Leepa Valley', 34.3000, 73.8900, 'h', 'nature', 'AJK'], // approx

  // ---- Balochistan ----
  ['Hingol National Park', 25.5000, 65.5000, 'm', 'nature', 'BL', 'Pakistan’s largest national park.'], // approx
  ['Kund Malir', 25.3900, 65.4800, 'm', 'nature', 'BL'], // approx
  ['Ziarat Residency', 30.3814, 67.7258, 'm', 'history', 'BL', 'Quaid-e-Azam stayed here in his last months, in 1948.'],
  ['Chagai Hills', 28.7833, 64.9333, 'm', 'event', 'BL', 'Pakistan’s nuclear tests took place here on 28 May 1998.'],
  ['Astola Island', 25.1220, 63.8470, 'h', 'nature', 'BL', 'Pakistan’s largest offshore island.'],
  ['Hanna Lake', 30.2470, 67.1180, 'h', 'nature', 'BL'], // approx
  ['Hinglaj Mata', 25.5150, 65.5150, 'h', 'holy', 'BL'], // approx
  ['Mehrgarh', 29.3833, 67.6167, 'h', 'history', 'BL', 'One of the earliest farming villages in South Asia, about 9,000 years old.'],
  ['Sui', 28.6450, 69.1780, 'h', 'landmark', 'BL', 'The gas field found here in 1952 gave “Sui gas” its name.'], // approx
  ['Bolan Pass', 29.8667, 67.3333, 'm', 'history', 'BL'], // approx: Mach
  ['Gadani', 25.1200, 66.7300, 'm', 'landmark', 'BL', 'One of the largest ship-breaking yards in the world.'],
  ['Khojak Tunnel', 30.8500, 66.5700, 'h', 'landmark', 'BL', 'A railway tunnel through the Khojak Pass, opened in 1891.'], // approx
  ['Sonmiani', 25.4200, 66.5900, 'h', 'event', 'BL', 'Pakistan’s first rocket, Rehbar-I, was launched from here in 1962.'], // approx
];
