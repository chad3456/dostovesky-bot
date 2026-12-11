// Besharam — the decks. Original cards, written for this game.
//
// House rules for the writing: satire of situations, habits and institutions;
// no real people named, and nothing that punches at religion, caste, region,
// skin colour or bodies. Cheeky is fine; cruel is not.
//
// Tags steer the bots: each persona favours a few of them.

export type Tag =
  | "family"
  | "food"
  | "bollywood"
  | "cricket"
  | "politics"
  | "news"
  | "slang"
  | "city"
  | "tech"
  | "wedding"
  | "college"
  | "meme"
  | "cheeky"
  | "absurd";

export interface PromptCard {
  text: string;
  /** How many answer cards complete it. */
  pick: 1 | 2;
  tags: Tag[];
}

export interface AnswerCard {
  text: string;
  tags: Tag[];
}

/** The blank as it appears in prompt text. */
export const BLANK = "_____";

const p = (text: string, ...tags: Tag[]): PromptCard => ({
  text,
  pick: (text.split(BLANK).length - 1 >= 2 ? 2 : 1) as 1 | 2,
  tags,
});

export const PROMPTS: PromptCard[] = [
  p("Beta, log kya kahenge when they find out about _____?", "family"),
  p("Sharma ji ka beta just got into IIT. Meanwhile, I got into _____.", "family", "college"),
  p("The real reason the Mumbai local was late today: _____.", "city"),
  p("9 PM debate: the anchor screams about _____ for 47 minutes straight.", "news", "politics"),
  p("Mummy's cure for everything: haldi doodh and _____.", "family", "food"),
  p("Today's 'Good Morning' forward in the family WhatsApp group: _____.", "family", "meme"),
  p("Shaadi season essentials: a lehenga, four kilos of jewellery and _____.", "wedding"),
  p("Neta ji's election promise: free WiFi, free laptops and free _____.", "politics"),
  p("Bengaluru traffic is so bad, I finished _____ before reaching Silk Board.", "city", "tech"),
  p("Shock at the auction: _____ sold for ₹18 crore.", "cricket"),
  p("This season's reality-show house: 15 contestants, 4 fights a day and _____.", "bollywood"),
  p("The rishta biodata says: 'Tall, convent educated, owns a 2BHK, and _____.'", "wedding", "family"),
  p("Mummy's chappal travels at the speed of _____.", "family"),
  p("Jugaad of the year: fixing _____ with a hair clip and a prayer.", "slang", "absurd"),
  p("Desi parents' three career options: doctor, engineer or _____.", "family", "college"),
  p("The Bollywood sequel nobody asked for: _____ 2: The Return.", "bollywood"),
  p("My dating bio: 'Looking for someone who loves _____ as much as I love chai.'", "cheeky"),
  p("The startup pitch: it's like Uber, but for _____.", "tech"),
  p("What did the dabbawala deliver by mistake today? _____.", "city", "food"),
  p("Train journey survival kit: thepla, Odomos and _____.", "food", "city"),
  p("Papa's answer to every problem: 'Hamare zamaane mein _____ hota tha.'", "family"),
  p("The secret ingredient in 2 AM hostel Maggi: _____.", "college", "food"),
  p("Delhi winter specials: smog, momos and _____.", "city", "food"),
  p("Why did the sangeet get cancelled? _____.", "wedding"),
  p("Rasode mein kaun tha? _____ tha!", "meme"),
  p("The government's new scheme: Har Ghar _____.", "politics"),
  p("What's really in the ₹12 canteen thali? _____.", "politics", "food"),
  p("Exit polls predict a landslide win for _____.", "politics", "news"),
  p("This year's Diwali gift from the office: a dry fruit box and _____.", "tech"),
  p("Holi rule number one: bura na mano, it's just _____.", "slang"),
  p("Your UPI payment failed because of _____.", "tech"),
  p("Biggest twist in the 4-hour saas-bahu episode: _____.", "bollywood", "family"),
  p("Aunties at a wedding buffet will fight to the death for _____.", "wedding", "food"),
  p("What is the Sensex really tracking? _____.", "news", "absurd"),
  p("South blockbuster stunt of the year: _____ in slow motion.", "bollywood"),
  p("Commentary box: 'And that, ladies and gentlemen, is _____!'", "cricket"),
  p("Why did the team lose the final? _____.", "cricket"),
  p("The hostel warden's worst nightmare: _____.", "college"),
  p("Final-year engineering project: _____ using an Arduino.", "college", "tech"),
  p("Mumbai monsoon: potholes, traffic and _____.", "city"),
  p("'Tu jaanta nahi mera baap _____ hai!'", "slang", "city"),
  p("In 2050, Indian parents will still ask: 'Beta, _____ kab karoge?'", "family"),
  p("Aunty's real reason for storming out of the kitty party: _____.", "family"),
  p("The Indian way of saying 'I love you': _____.", "family", "cheeky"),
  p("Two things every Indian dad carries: _____ and _____.", "family"),
  p("Step 1: _____. Step 2: _____. Step 3: become a LinkedIn thought leader.", "tech"),
  p("_____ plus _____ equals the plot of every 90s Bollywood film.", "bollywood"),
  p("Mummy said no to _____ but yes to _____.", "family"),
  p("Breaking news: _____ found inside _____.", "news", "absurd"),
  p("My horoscope said avoid _____, so I chose _____.", "absurd"),
  p("Office WhatsApp group rule: no _____ before 10 AM.", "tech"),
  p("The hidden 'convenience fee' on your food order: _____.", "food", "tech"),
  p("Chai pe charcha, today's topic: _____.", "politics", "food"),
  p("The reel that broke the internet: a cat doing _____.", "meme"),
  p("How did the bride's chacha get thrown out of the wedding? _____.", "wedding", "cheeky"),
  p("The cab driver's playlist: 90s love songs and _____.", "city", "bollywood"),
  p("What every Indian mom hides at the back of the cupboard: _____.", "family"),
  p("Why I'm banned from the society WhatsApp group: _____.", "meme", "cheeky"),
  p("Teacher: 'Why are you late?' Me: '_____.'", "college"),
  p("Desi Netflix and chill: Doordarshan and _____.", "cheeky", "bollywood"),
  p("The Bollywood villain's secret den contains _____.", "bollywood"),
  p("Appraisal letter: 'In recognition of _____, please accept a 2% hike.'", "tech"),
  p("The ultimate Indian flex: _____.", "slang"),
  p("Joint family rule: never, ever touch _____.", "family"),
  p("What keeps the Indian economy running? _____.", "absurd", "politics"),
  p("The jyotishi says this will fix your kundli: _____.", "family", "absurd"),
  p("Gully cricket rule no. 1: if the ball goes into _____, you're out.", "cricket"),
  p("Every Bollywood climax needs a dramatic _____.", "bollywood"),
  p("Neta ji's monthly radio address is all about _____.", "politics"),
  p("The wedding photographer's favourite pose: _____.", "wedding"),
  p("In my next janam I want to come back as _____.", "absurd"),
  p("Bachpan ka pyaar: _____.", "meme"),
  p("_____: made in India, sold in Dubai at four times the price.", "absurd"),
  p("The pani puri bhaiya's secret: _____.", "food"),
  p("Aaj ka mausam: 45 degrees with a chance of _____.", "absurd"),
  p("The cyber cell has filed an FIR against _____.", "news", "tech"),
  p("My boss wants me online on Diwali for _____.", "tech"),
  p("Why is the board-exam topper trending? _____.", "college", "news"),
  p("What the uncle at the paan shop is lecturing everyone about: _____.", "politics", "slang"),
  p("Sasural's first test for the new bahu: _____.", "family", "wedding"),
  p("The one thing that unites all Indians: _____.", "absurd"),
  p("Mere paas gaadi hai, bungla hai, _____ hai. Tumhare paas kya hai?", "bollywood"),
];

const a = (text: string, ...tags: Tag[]): AnswerCard => ({ text, tags });

export const ANSWERS: AnswerCard[] = [
  // ── Family ──────────────────────────────────────────────────────────
  a("Sharma ji ka beta", "family"),
  a("A rishta from Canada", "family", "wedding"),
  a("Mummy's emotional blackmail", "family"),
  a("Papa's one-word 'hmm'", "family"),
  a("The family WhatsApp group admin", "family", "meme"),
  a("Bua ji's unsolicited advice", "family"),
  a("A taunt disguised as a compliment", "family"),
  a("'Log kya kahenge'", "family"),
  a("Getting asked 'shaadi kab?' at a funeral", "family", "wedding"),
  a("The steel almirah's secret locker", "family"),
  a("The good crockery reserved for guests", "family"),
  a("A 30-year-old's 9 PM curfew", "family"),
  a("Papa turning off the geyser while you're still bathing", "family"),
  a("Mummy's 'theek hai, mat khao'", "family", "food"),
  a("Comparing me with the neighbour's son", "family"),
  a("The relative who only calls when results are out", "family", "college"),
  a("Plastic bags stored inside a plastic bag", "family", "absurd"),
  a("The Bournvita tin full of spices", "family", "food"),
  a("Dadi's home remedy for heartbreak", "family"),
  a("A 'quick' visit to Chacha's that lasts three days", "family"),
  a("The remote control in Papa's custody", "family"),
  a("Getting scolded in front of guests", "family"),
  a("'Beta, Sharma ji ki beti dekho'", "family"),
  a("Mummy's mysterious 'kuch nahi' face", "family"),
  a("The ancestral property dispute", "family", "absurd"),
  a("A cousin's 'temporary' stay that's now in year four", "family"),
  a("The pressure cooker's fifth whistle", "family", "food"),
  a("A thali of guilt", "family", "food"),

  // ── Food ────────────────────────────────────────────────────────────
  a("Maggi at 2 AM", "food", "college"),
  a("Cutting chai", "food", "city"),
  a("A suspicious ₹10 vada pav", "food", "city"),
  a("'Bhaiya, ek extra sukha puri'", "food"),
  a("Mummy's dabba with too much ghee", "food", "family"),
  a("Pani puri water of questionable origin", "food"),
  a("A biryani debate that ended a friendship", "food"),
  a("Kaju katli, the currency of Indian friendship", "food"),
  a("Chole bhature at 8 AM", "food", "city"),
  a("A re-gifted sweet box from last Diwali", "food", "family"),
  a("Elaichi in absolutely everything", "food"),
  a("Momos with chutney that burns for two days", "food", "city"),
  a("Unlimited thali, limited stomach", "food"),
  a("The last piece of paneer nobody dares to take", "food"),
  a("Rajma chawal on a Sunday", "food", "family"),
  a("A tiffin that smells up the whole office", "food", "tech"),
  a("Street-side chowmein made in yesterday's oil", "food"),
  a("Haldi doodh", "food", "family"),
  a("Ghar ka khana guilt", "food", "family"),
  a("Five kinds of pickle and no meal", "food", "absurd"),
  a("A chai-sutta break that lasts an hour", "food", "tech"),
  a("Dosa as big as a cricket bat", "food", "cricket"),
  a("A mango-season family feud", "food", "family"),

  // ── Bollywood & TV ──────────────────────────────────────────────────
  a("A slow-motion hair flip", "bollywood"),
  a("A dramatic 'Nahiiiii!'", "bollywood"),
  a("'Mogambo khush hua'", "bollywood"),
  a("'Kitne aadmi the?'", "bollywood"),
  a("An item number nobody needed", "bollywood", "cheeky"),
  a("Twin brothers separated at a mela", "bollywood"),
  a("'Picture abhi baaki hai, mere dost'", "bollywood"),
  a("A villain with a farmhouse and a fake moustache", "bollywood"),
  a("A remake of a remake of a remake", "bollywood"),
  a("A dance number in the Swiss Alps in a chiffon saree", "bollywood"),
  a("A star kid's launch film", "bollywood"),
  a("The triple zoom on the saas's face", "bollywood", "family"),
  a("Thunder and lightning at every revelation", "bollywood"),
  a("'Rukawat ke liye khed hai'", "bollywood", "meme"),
  a("An antakshari fight at 2 AM", "bollywood", "college"),
  a("A hero who beats 40 goons without messing his hair", "bollywood"),
  a("The heroine's father with a rifle and a hookah", "bollywood"),
  a("A mother with 'kasam' for every occasion", "bollywood", "family"),
  a("A reality-show contestant crying on cue", "bollywood"),
  a("A song that's 8 minutes long for no reason", "bollywood"),
  a("'Main tumhare bachche ki maa banne wali hoon'", "bollywood", "cheeky"),
  a("A movie review written by an uncle on Facebook", "bollywood", "meme"),
  a("A 'based on true events' disclaimer", "bollywood"),
  a("A villain's 'Tumne meri aankhon mein dekha?'", "bollywood"),

  // ── Memes & internet ────────────────────────────────────────────────
  a("Binod", "meme"),
  a("Moye moye", "meme"),
  a("'Pawri ho rahi hai'", "meme"),
  a("'So beautiful, so elegant, just looking like a wow'", "meme"),
  a("A reel with 4 million views and zero meaning", "meme"),
  a("An influencer reviewing tap water", "meme"),
  a("A 'Good Morning' rose GIF with glitter", "meme", "family"),
  a("WhatsApp University's latest research", "meme", "news"),
  a("A forward that says 'NASA confirmed'", "meme", "news"),
  a("Typing in caps lock to sound sanskari", "meme"),
  a("'Seen at 11:42'", "meme", "cheeky"),
  a("A comment section full of uncles", "meme"),
  a("A 30-second reel of someone eating rice", "meme"),
  a("Unboxing a ₹99 phone case", "meme"),
  a("A trending hashtag with 13 spelling mistakes", "meme"),
  a("Someone's pet's Instagram with more followers than me", "meme"),
  a("'Forwarded many times'", "meme", "family"),
  a("A 'shocking' thumbnail with three red arrows", "meme"),

  // ── Cricket ─────────────────────────────────────────────────────────
  a("A last-ball six", "cricket"),
  a("Gully cricket's 'one tip one hand' rule", "cricket"),
  a("The ball lost on the neighbour's terrace forever", "cricket"),
  a("A fantasy team made at 3 AM", "cricket"),
  a("An uncle who 'could have played for India'", "cricket", "family"),
  a("A strategic timeout for an advertisement", "cricket"),
  a("Duckworth–Lewis maths", "cricket", "absurd"),
  a("A pitch report delivered in a three-piece suit", "cricket"),
  a("The bat's owner who's never out", "cricket", "slang"),
  a("Running out your best friend", "cricket"),
  a("A cricket match on a rooftop", "cricket", "city"),
  a("Superstitiously sitting in the same spot for 6 hours", "cricket"),
  a("A wicketkeeper who only appeals", "cricket"),
  a("Celebrating a dot ball like a world cup win", "cricket"),
  a("Bunking office for the final", "cricket", "tech"),
  a("The stump made of three bricks", "cricket"),

  // ── Politics & news (no names, no sides) ────────────────────────────
  a("Free WiFi promises", "politics"),
  a("Potholes repaired the week before polls", "politics"),
  a("A neta's 3-hour speech", "politics"),
  a("Resort politics", "politics"),
  a("An anchor shouting at a wall", "news"),
  a("An inauguration of an inauguration", "politics"),
  a("The neta's 15 bodyguards", "politics"),
  a("A walkout before lunch", "politics"),
  a("A scheme with a 47-letter acronym", "politics"),
  a("The babu who says 'come tomorrow'", "politics", "city"),
  a("A ration card from 1987", "politics", "family"),
  a("Linking Aadhaar to absolutely everything", "politics", "tech"),
  a("A voter ID photo that looks like a mugshot", "politics"),
  a("Exit polls that are always wrong", "politics", "news"),
  a("A sarkari office lunch break from 1 to 4", "politics", "city"),
  a("Freebies announced at 11:59 PM", "politics"),
  a("A neta crying on live TV", "politics", "news"),
  a("A ribbon-cutting at a bridge that already fell", "politics"),
  a("Breaking news that broke three days ago", "news"),
  a("A 'source close to the matter'", "news"),
  a("Eight panelists talking at once", "news"),
  a("A flex banner with 40 faces of one party worker", "politics", "city"),
  a("A neta's birthday celebrated like a festival", "politics"),
  a("A political rally with free biryani", "politics", "food"),
  a("A minister who has never seen a metro", "politics", "city"),
  a("A by-election nobody remembers", "politics"),
  a("Promises written in disappearing ink", "politics"),

  // ── Slang & attitude ────────────────────────────────────────────────
  a("Jugaad", "slang"),
  a("The 'chalta hai' attitude", "slang"),
  a("Full-on bakchodi", "slang", "college"),
  a("Bhai's birthday banner on every pole", "slang", "city"),
  a("'Scene sorted, bro'", "slang"),
  a("Bawaal", "slang"),
  a("Daily kalesh", "slang", "family"),
  a("Pure timepass", "slang"),
  a("Bindaas confidence with zero qualifications", "slang"),
  a("A lafda at the paan shop", "slang", "city"),
  a("'Pakka' that isn't pakka", "slang"),
  a("'Chill maar'", "slang"),
  a("Bhaukaal", "slang"),
  a("Free gyaan from a stranger", "slang"),
  a("Paisa vasool", "slang"),
  a("Settings with the right people", "slang", "politics"),
  a("'Apna time aayega'", "slang", "bollywood"),
  a("'Kya scene hai?'", "slang"),
  a("A 'quick five minutes' that takes an hour", "slang"),
  a("'Main 10 minute mein aa raha hoon'", "slang"),
  a("A friend who's always 'just leaving'", "slang"),
  a("'Bhai, trust me'", "slang"),
  a("'Dekh lenge'", "slang"),
  a("Talking in English to win a fight", "slang"),
  a("An 'adjust kar lo' attitude", "slang"),

  // ── City & travel ───────────────────────────────────────────────────
  a("The Mumbai local at 9:07 AM", "city"),
  a("Silk Board junction", "city", "tech"),
  a("Kolkata adda over cha", "city", "food"),
  a("Filter coffee superiority", "city", "food"),
  a("A Goa plan that never happened", "city", "college"),
  a("Pune's 1-to-4 afternoon nap", "city"),
  a("A Gurgaon bro who's 'VP of growth'", "city", "tech"),
  a("A trip of 14 friends that becomes 3", "city", "college"),
  a("A train 'running late by 7 hours'", "city"),
  a("The upper berth on a sleeper coach", "city"),
  a("'Meter kharab hai, madam'", "city"),
  a("A flight delay announced after boarding", "city"),
  a("A cow with right of way on the highway", "city", "absurd"),
  a("A monkey stealing your sunglasses", "city", "absurd"),
  a("'Horn OK Please'", "city"),
  a("A Manali trip in a hired Innova", "city", "college"),
  a("A hill-station Maggi point charging ₹200", "city", "food"),
  a("A 2BHK with rent of a 4BHK", "city"),
  a("A landlord who 'doesn't allow non-veg, pets or girlfriends'", "city", "cheeky"),
  a("A road dug up for the fourth time this year", "city", "politics"),
  a("Honking at a red light", "city"),
  a("A parking spot fought over like Kurukshetra", "city"),

  // ── Tech & offices ──────────────────────────────────────────────────
  a("A 22-year-old 'Founder & CEO'", "tech"),
  a("10-minute delivery of literally anything", "tech"),
  a("Paying the chai wala by UPI", "tech", "food"),
  a("Sharing your OTP with a stranger", "tech"),
  a("Forgetting the UPI PIN with 20 people watching", "tech"),
  a("A LinkedIn post about crying in office", "tech", "meme"),
  a("A unicorn with zero revenue", "tech"),
  a("Hustle culture at 2 AM", "tech"),
  a("A 'quick call' that lasts three hours", "tech"),
  a("Work from home in a lungi", "tech", "cheeky"),
  a("A 90-day notice period", "tech"),
  a("Free coffee, no hike", "tech"),
  a("Grinding coding problems on a Sunday", "tech", "college"),
  a("'Any updates?' at 9:01 AM", "tech"),
  a("An ice-cream order at 3 AM", "tech", "food"),
  a("A standup meeting that sits for an hour", "tech"),
  a("Reply-all to the whole company", "tech"),
  a("A pitch deck with the word 'synergy' 40 times", "tech"),
  a("A smart TV used only for the news", "tech", "family"),
  a("The neighbour's WiFi password", "tech", "absurd"),
  a("A spam call about a loan you never asked for", "tech"),
  a("An app that needs permission to access your soul", "tech", "absurd"),

  // ── Weddings ────────────────────────────────────────────────────────
  a("The baraat dancing to the naagin tune", "wedding"),
  a("An uncle's legendary naagin dance", "wedding"),
  a("The DJ playing the same song six times", "wedding"),
  a("Phoofa ji's legendary anger", "wedding", "family"),
  a("A 1,500-guest 'small wedding'", "wedding"),
  a("A pre-wedding shoot on a tractor", "wedding"),
  a("The joota-chupai heist", "wedding"),
  a("An envelope with ₹101", "wedding", "family"),
  a("Sangeet choreography learnt from YouTube", "wedding"),
  a("A wedding that costs more than the house", "wedding", "family"),
  a("A ghodi that refuses to move", "wedding", "absurd"),
  a("The bride's friends' 'entry fee' at the door", "wedding"),
  a("A destination wedding in Udaipur on EMI", "wedding"),
  a("The relatives who only come for the food", "wedding", "food"),
  a("The groom's friend who's 'not drunk at all'", "wedding", "cheeky"),

  // ── College ─────────────────────────────────────────────────────────
  a("Proxy attendance", "college"),
  a("A backlog in Engineering Mathematics III", "college"),
  a("Hostel night canteen", "college", "food"),
  a("The topper who 'didn't study at all'", "college"),
  a("A fest sponsored by a coaching centre", "college"),
  a("Photocopied notes of a photocopy", "college"),
  a("A viva where the examiner was asleep", "college"),
  a("A ragging ban that's 'strictly enforced'", "college"),
  a("A seniors' 'intro session'", "college", "slang"),
  a("The coaching factory in Kota", "college", "city"),
  a("The one friend with a scooter", "college", "city"),
  a("Bunking class to watch a first-day-first-show", "college", "bollywood"),

  // ── Cheeky (keep it cheeky, not crude) ──────────────────────────────
  a("A tharki uncle's 'beta, add me on Facebook'", "cheeky"),
  a("A strategically placed dupatta", "cheeky"),
  a("Bathroom singing at full volume", "cheeky"),
  a("Rajma chawal's after-effects", "cheeky", "food"),
  a("Snoring like a pressure cooker", "cheeky", "family"),
  a("Underwear drying on the window grill", "cheeky", "family"),
  a("The bucket and mug", "cheeky"),
  a("A bachelor flat's four-week-old dishes", "cheeky", "college"),
  a("Accidentally liking an ex's 2016 photo", "cheeky", "meme"),
  a("A suspicious 'cousin' on Instagram", "cheeky", "meme"),
  a("A honeymoon suite in Shimla", "cheeky", "wedding"),
  a("Chaddi buddies", "cheeky", "slang"),
  a("Hiding a love bite with Mummy's foundation", "cheeky", "family"),
  a("Changing the channel when the kissing scene starts", "cheeky", "family"),
  a("A dating app match who's your cousin's ex", "cheeky"),
  a("Getting caught in the park by an uncle on a morning walk", "cheeky", "city"),
  a("The 'I'm at Rahul's house for group study' lie", "cheeky", "college"),
  a("Love letters written on the back of a ration card", "cheeky", "absurd"),

  // ── Absurd ──────────────────────────────────────────────────────────
  a("A pigeon with diabetes from being overfed", "absurd"),
  a("A generator built from scooter parts", "absurd", "slang"),
  a("Steel tumblers that will outlive us all", "absurd", "family"),
  a("Dettol, the cure for everything", "absurd", "family"),
  a("Vicks rubbed on a broken heart", "absurd", "family"),
  a("An antiseptic cream used as moisturiser", "absurd", "family"),
  a("An astrology app that knows too much", "absurd"),
  a("A lucky gemstone ring on every finger", "absurd"),
  a("A mosquito that survived every repellent", "absurd"),
  a("A washing powder jingle stuck in your head since 1995", "absurd"),
  a("A dog sleeping in the middle of the road", "absurd", "city"),
  a("The national pastime of giving directions you don't know", "absurd", "city"),
  a("A 'do not disturb' registry that never works", "absurd", "tech"),
  a("A single sock that has seen things", "absurd"),
  a("A ceiling fan at speed five", "absurd", "family"),
  a("Lemon and chillies hanging on a brand-new car", "absurd"),
  a("A queue that forms for no reason", "absurd", "city"),
  a("A traffic cop who just waves", "absurd", "city"),
  a("An eternal 'work in progress' sign", "absurd", "politics"),
  a("The Wi-Fi password 'password123'", "absurd", "tech"),
];

/** Fill a prompt's blanks with answers, for showing a finished joke. */
/** An answer as it reads inside a sentence: no wrapping quotes or end stop. */
export const cleanAnswer = (s: string) => s.replace(/^'+|'+$/g, "").replace(/[.!?]+$/, "");

export function fillPrompt(prompt: string, answers: string[]): string {
  return promptParts(prompt, answers).map((p) => p.text).join("");
}

/**
 * The prompt split into plain text and filled-in answers, so a UI can
 * highlight what each player added. Unfilled blanks come back as BLANK.
 */
export function promptParts(prompt: string, answers: string[]): { text: string; answer: boolean }[] {
  // A prompt with no blank (rare) reads the answer afterwards.
  if (!prompt.includes(BLANK)) {
    return [{ text: `${prompt} `, answer: false }, ...answers.map((a) => ({ text: a, answer: true }))];
  }
  const out: { text: string; answer: boolean }[] = [];
  const chunks = prompt.split(BLANK);
  chunks.forEach((chunk, i) => {
    if (chunk) out.push({ text: chunk, answer: false });
    if (i < chunks.length - 1) {
      const a = answers[i];
      out.push(a !== undefined ? { text: midSentence(chunk) ? lowerArticle(cleanAnswer(a)) : cleanAnswer(a), answer: true } : { text: BLANK, answer: false });
    }
  });
  return out;
}

/** Does a blank that follows this text sit in the middle of a sentence? */
function midSentence(before: string): boolean {
  const t = before.trimEnd();
  return t.length > 0 && !/[.!?:'"‘“(]$/.test(t);
}

const ARTICLES = new Set(["A", "An", "The", "Your", "My", "Some", "Every", "One", "Two", "Three", "Getting", "Being", "Comparing", "Snoring", "Linking", "Asking"]);

/** "for A cricket match" reads as "for a cricket match"; names keep their capitals. */
function lowerArticle(answer: string): string {
  const first = answer.split(" ")[0];
  return ARTICLES.has(first) ? first.toLowerCase() + answer.slice(first.length) : answer;
}
