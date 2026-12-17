// Curated Rarity Trivia Categories for 25-second Rare-Answer Practice
// Tiers: common (+20), uncommon (+50), rare (+80), krillion (+100)
window.TRIVIA_CATEGORIES = [
  {
    id: "us-states",
    prompt: "Name a U.S. State",
    tip: "Skip California, Texas, New York, and Florida. Aim for smaller Mountain West or New England states.",
    common: ["california","texas","florida","new york","illinois","ohio","georgia","michigan","pennsylvania","washington","virginia","colorado","arizona","north carolina","massachusetts","new jersey","hawaii","alaska"],
    uncommon: ["oregon","nevada","utah","minnesota","wisconsin","indiana","tennessee","missouri","maryland","louisiana","alabama","kentucky","oklahoma","connecticut","iowa","kansas","arkansas","mississippi"],
    rare: ["montana","idaho","maine","new mexico","nebraska","west virginia","new hampshire","rhode island","delaware","south dakota","north dakota","vermont","wyoming","south carolina"]
  },
  {
    id: "dog-breeds",
    prompt: "Name a Dog Breed",
    tip: "Avoid Golden Retriever, Poodle, and Bulldog. Rare herding and sighthound breeds score +100.",
    common: ["golden retriever","labrador","labrador retriever","german shepherd","poodle","bulldog","french bulldog","beagle","husky","siberian husky","chihuahua","pug","corgi","dachshund","rottweiler","boxer","shih tzu","pomeranian","pitbull","pit bull","dalmatian"],
    uncommon: ["border collie","australian shepherd","doberman","great dane","shiba inu","yorkshire terrier","yorkie","maltese","cocker spaniel","boston terrier","bernese mountain dog","samoyed","akita","basset hound","chow chow","greyhound","mastiff","collie"],
    rare: ["basenji","borzoi","saluki","xoloitzcuintli","komondor","puli","azawakh","schipperke","keeshond","papillon","whippet","vizsla","weimaraner","rhodesian ridgeback","lhasa apso","afghan hound","irish wolfhound","tibetan mastiff","kuvasz","pharaoh hound","otterhound","chinook","lagotto romagnolo"]
  },
  {
    id: "elements",
    prompt: "Name a Chemical Element on the Periodic Table",
    tip: "Everyone types Gold, Oxygen, Carbon, and Iron. Lanthanides and transition metals are goldmines.",
    common: ["hydrogen","helium","oxygen","carbon","nitrogen","gold","silver","iron","copper","sodium","chlorine","calcium","potassium","mercury","uranium","neon","aluminum","aluminium","zinc","lead","platinum","titanium","silicon","magnesium"],
    uncommon: ["lithium","boron","fluorine","phosphorus","sulfur","sulphur","argon","nickel","cobalt","tin","iodine","barium","radon","radium","plutonium","arsenic","bromine","krypton","xenon","tungsten","chromium","manganese","beryllium"],
    rare: ["ytterbium","praseodymium","gadolinium","molybdenum","technetium","rhenium","osmium","iridium","hafnium","tantalum","niobium","yttrium","scandium","vanadium","gallium","germanium","selenium","rubidium","strontium","zirconium","indium","antimony","tellurium","cesium","lanthanum","cerium","neodymium","europium","terbium","holmium","erbium","thulium","lutetium","bismuth","astatine","francium","actinium","thorium","curium","californium","oganesson"]
  },
  {
    id: "world-capitals",
    prompt: "Name a National Capital City",
    tip: "Skip Paris, Tokyo, London, and Rome. Central Asian, Pacific, and small European capitals score huge.",
    common: ["paris","london","tokyo","washington","washington dc","rome","berlin","madrid","beijing","moscow","ottawa","canberra","seoul","bangkok","cairo","athens","dublin","amsterdam","brussels","lisbon","mexico city","new delhi","brasilia","buenos aires"],
    uncommon: ["vienna","prague","warsaw","stockholm","oslo","helsinki","copenhagen","budapest","bucharest","sofia","zagreb","lima","bogota","santiago","nairobi","pretoria","rabat","manila","jakarta","hanoi","kuala lumpur","singapore","wellington","reykjavik","bern","ankara","riyadh"],
    rare: ["ouagadougou","thimphu","vaduz","bandar seri begawan","astana","ashgabat","bishkek","dushanbe","tashkent","yerevan","tbilisi","baku","chisinau","tallinn","riga","vilnius","ljubljana","podgorica","skopje","tirana","valletta","nicosia","andorra la vella","san marino","suva","apia","nuku'alofa","funafuti","palikir","majuro","gaborone","windhoek","lusaka","harare","lilongwe","maputo","antananarivo","kigali","bujumbura","asmara","djibouti","paramaribo","georgetown","belmopan","tegucigalpa","managua"]
  },
  {
    id: "musical-instruments",
    prompt: "Name a Musical Instrument",
    tip: "Bypass Piano, Guitar, Drums, and Violin. Folk, baroque, and orchestral woodwinds earn top rarity.",
    common: ["piano","guitar","drums","violin","flute","trumpet","saxophone","cello","clarinet","harp","bass","bass guitar","ukulele","banjo","harmonica","accordion","trombone","tuba","organ","keyboard","xylophone","tambourine"],
    uncommon: ["oboe","bassoon","viola","french horn","mandolin","bagpipes","sitar","marimba","bongos","congas","triangle","cymbals","timpani","piccolo","recorder","kazoo","glockenspiel","didgeridoo","kalimba","synthesizer","melodica","lute"],
    rare: ["theremin","hurdy-gurdy","hurdy gurdy","harpsichord","balalaika","erhu","koto","shamisen","oud","bouzouki","zither","dulcimer","celesta","contrabassoon","cornet","euphonium","flugelhorn","ocarina","panpipes","mbira","djembe","tabla","sarod","guzheng","pipa","bandoneon","concertina","clavichord","vuvuzela","glass harmonica","hang drum"]
  },
  {
    id: "fruits",
    prompt: "Name a Fruit",
    tip: "Forget Apple, Banana, Orange, and Mango. Tropical and Southeast Asian fruits almost always hit +100.",
    common: ["apple","banana","orange","grape","strawberry","blueberry","watermelon","pineapple","mango","peach","pear","cherry","lemon","lime","kiwi","plum","raspberry","blackberry","avocado","tomato","coconut","papaya","pomegranate","grapefruit","apricot"],
    uncommon: ["cantaloupe","honeydew","fig","date","guava","lychee","dragon fruit","dragonfruit","passion fruit","passionfruit","persimmon","cranberry","nectarine","tangerine","clementine","mandarin","starfruit","carambola","jackfruit","durian","kumquat","mulberry","gooseberry","rhubarb"],
    rare: ["rambutan","mangosteen","soursop","cherimoya","salak","longan","jabuticaba","cupuacu","feijoa","loquat","quince","medlar","yuzu","finger lime","ackee","breadfruit","tamarillo","horned melon","kiwano","pawpaw","sapodilla","mamey","santol","langsat","cempedak","cloudberry","lingonberry","elderberry","boysenberry","jujube","miracle fruit"]
  },
  {
    id: "olympic-sports",
    prompt: "Name an Olympic Sport",
    tip: "Skip Swimming, Running, Basketball, and Gymnastics. Think winter sliding sports or niche summer events.",
    common: ["swimming","basketball","soccer","football","tennis","gymnastics","track","athletics","boxing","wrestling","volleyball","diving","cycling","golf","archery","fencing","rowing","weightlifting","skiing","figure skating","ice hockey","snowboarding","skateboarding","surfing"],
    uncommon: ["badminton","table tennis","ping pong","handball","water polo","judo","taekwondo","karate","shooting","equestrian","sailing","canoeing","kayaking","triathlon","rugby","field hockey","curling","bobsled","bobsleigh","speed skating","biathlon","ski jumping","sport climbing","breaking"],
    rare: ["luge","skeleton","modern pentathlon","nordic combined","trampoline","rhythmic gymnastics","artistic swimming","synchronized swimming","dressage","eventing","race walking","steeplechase","hammer throw","discus","javelin","shot put","decathlon","heptathlon","bmxfreestyle","bmx","keirin","omnium","slalom","moguls","aerials","short track","lacrosse","squash"]
  },
  {
    id: "ocean-animals",
    prompt: "Name a Marine / Ocean Animal",
    tip: "Everyone names Shark, Whale, Dolphin, and Octopus. Deep-sea creatures and invertebrates score highest.",
    common: ["shark","whale","dolphin","octopus","jellyfish","crab","lobster","shrimp","starfish","sea turtle","turtle","seal","walrus","penguin","orca","killer whale","squid","clownfish","salmon","tuna","stingray","seahorse","eel","clam","oyster","mussel"],
    uncommon: ["narwhal","beluga","manatee","dugong","manta ray","hammerhead","barracuda","swordfish","marlin","pufferfish","anglerfish","moray eel","sea urchin","sea cucumber","sea otter","sea lion","krill","plankton","coral","barnacle","scallop","cuttlefish","nautilus","porpoise","flounder","halibut","cod","anchovy","sardine"],
    rare: ["coelacanth","blobfish","vampire squid","goblin shark","frilled shark","basking shark","whale shark","mantis shrimp","pistol shrimp","nudibranch","sea slug","isopod","giant isopod","horseshoe crab","leafy seadragon","vaquita","sunfish","mola mola","oarfish","hagfish","lamprey","chiton","abalone","geoduck","portuguese man o war","comb jelly","siphonophore","barreleye","dumbo octopus","yeti crab","axolotl"]
  },
  {
    id: "board-games",
    prompt: "Name a Tabletop / Board Game",
    tip: "Avoid Monopoly, Chess, Uno, and Scrabble. Modern Eurogames and classic abstract strategy games win big.",
    common: ["monopoly","chess","checkers","scrabble","clue","cluedo","risk","battleship","connect four","connect 4","candyland","candy land","sorry","life","game of life","twister","yahtzee","jenga","uno","catan","settlers of catan","trivial pursuit","pictionary","chutes and ladders","snakes and ladders","operation"],
    uncommon: ["ticket to ride","carcassonne","pandemic","codenames","azul","wingspan","splendor","dominion","backgammon","go","mahjong","othello","reversi","mancala","boggle","scattergories","taboo","apples to apples","cards against humanity","stratego","mouse trap","trouble","parcheesi","ludo","rummikub","sequence","dixit"],
    rare: ["gloomhaven","terraforming mars","brass birmingham","scythe","root","spirit island","twilight imperium","agricola","puerto rico","power grid","7 wonders","seven wonders","everdell","cascadia","patchwork","hive","tak","shogi","xiangqi","hnefatafl","senet","ur","royal game of ur","ark nova","dune imperium","viticulture","concordia","el grande","tigris and euphrates","hanabi","the crew","betrayal at house on the hill"]
  },
  {
    id: "programming-languages",
    prompt: "Name a Programming Language",
    tip: "Skip Python, JavaScript, Java, and C++. Functional, legacy, and esoteric languages hit +100.",
    common: ["python","javascript","java","c","c++","c#","csharp","html","css","sql","php","ruby","swift","kotlin","go","golang","rust","typescript","r","matlab"],
    uncommon: ["perl","scala","dart","lua","bash","shell","powershell","objective-c","assembly","vb","visual basic","groovy","elixir","haskell","clojure","julia","fortran","cobol","pascal","delphi","solidity","zig","nim"],
    rare: ["erlang","ocaml","f#","fsharp","lisp","scheme","racket","prolog","smalltalk","ada","vhdl","verilog","awk","tcl","forth","apl","j","k","crystal","elm","purescript","idris","agda","coq","lean","brainfuck","malbolge","whitespace","scratch","logo","abap","apex","hack","haxe","d","v","mojo","gleam","pony","rebol","red"]
  },
  {
    id: "pizza-toppings",
    prompt: "Name a Pizza Topping",
    tip: "Skip Pepperoni, Cheese, Mushroom, and Sausage. Gourmet cheeses, herbs, and international toppings shine.",
    common: ["pepperoni","cheese","mozzarella","mushroom","mushrooms","sausage","onion","onions","peppers","green peppers","olives","black olives","bacon","ham","pineapple","chicken","spinach","tomato","tomatoes","basil","garlic","jalapeno","jalapenos","anchovies","beef"],
    uncommon: ["salami","prosciutto","chorizo","meatballs","corn","broccoli","artichoke","artichokes","arugula","rocket","feta","parmesan","ricotta","gorgonzola","goat cheese","pesto","red onion","sun-dried tomatoes","roasted garlic","banana peppers","green olives","bbq chicken","shrimp","tuna","egg"],
    rare: ["nduja","burrata","fontina","asiago","taleggio","pecorino","capers","fig","figs","truffle","truffle oil","hot honey","soppressata","mortadella","pancetta","guanciale","caramelized onions","butternut squash","zucchini","eggplant","aubergine","kimchi","potato","pistachio","pistachios","clams","calamari","fennel","radicchio","pepperoncini","pickles"]
  },
  {
    id: "moons-space",
    prompt: "Name a Planet or Moon in Our Solar System",
    tip: "Everyone types Mars, Earth, Jupiter, and Moon. Moons of Saturn, Uranus, and Neptune are instant +100s.",
    common: ["mercury","venus","earth","mars","jupiter","saturn","uranus","neptune","pluto","moon","the moon","sun"],
    uncommon: ["europa","titan","io","ganymede","callisto","phobos","deimos","triton","enceladus","ceres","eris","haumea","makemake","charon"],
    rare: ["mimas","iapetus","rhea","dione","tethys","hyperion","phoebe","miranda","ariel","umbriel","titania","oberon","proteus","nereid","amalthea","himalia","pan","atlas","prometheus","pandora","janus","epimetheus","methone","larissa","galatea","despina","thalassa","naiad","puck","sycorax","styx","nix","kerberos","hydra","sedna","quaoar","orcus","gonggong"]
  }
];
