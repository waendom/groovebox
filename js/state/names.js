// RANDOM song names: two words (a describing word and a thing) or one compound word, at most 12
// characters. The words are plain and friendly (colours, weather, nature, places, sound, travel);
// nothing about violence, drugs, bodies, beliefs, politics or real names, so no pairing can turn rude.

const ADJ = [
  'AMBER', 'AZURE', 'BRIGHT', 'BRISK', 'CALM', 'CEDAR', 'CHROME', 'CLOUDY', 'COASTAL', 'COBALT',
  'COPPER', 'CORAL', 'COSMIC', 'CRISP', 'CRYSTAL', 'DAWN', 'DEEP', 'DISTANT', 'DREAMY', 'DUSTY',
  'EARLY', 'ELECTRIC', 'EMBER', 'EMERALD', 'EVENING', 'FADED', 'FERN', 'FLOATING', 'FOGGY', 'FROSTED',
  'GENTLE', 'GILDED', 'GLASS', 'GOLDEN', 'GRAND', 'HAZY', 'HIDDEN', 'HOLLOW', 'HONEY', 'HUSHED',
  'INDIGO', 'IVORY', 'JADE', 'LATE', 'LAZY', 'LEMON', 'LIQUID', 'LITTLE', 'LONG', 'LOST',
  'LUCKY', 'LUNAR', 'MARBLE', 'MELLOW', 'MIDNIGHT', 'MINT', 'MISTY', 'MODERN', 'MOSSY', 'NEON',
  'NIMBLE', 'NORTHERN', 'OCEAN', 'OLIVE', 'OPAL', 'ORANGE', 'PALE', 'PAPER', 'PASTEL', 'PEARL',
  'PLASTIC', 'POLAR', 'PURPLE', 'QUIET', 'RAINY', 'RAPID', 'ROSY', 'ROYAL', 'RUBY', 'RUSTY',
  'SALTY', 'SCARLET', 'SECRET', 'SILENT', 'SILK', 'SILVER', 'SLOW', 'SMOKY', 'SOFT', 'SOLAR',
  'SONIC', 'SPARKLY', 'STARRY', 'STATIC', 'STEEL', 'STILL', 'STORMY', 'SUNNY', 'SWIFT', 'TIDAL',
  'TIMBER', 'TINY', 'TROPIC', 'TURBO', 'VELVET', 'VINTAGE', 'VIOLET', 'WARM', 'WAVY', 'WINTER',
  'WOODEN', 'ZESTY', 'ARCTIC', 'BLUE', 'GREEN', 'RED', 'PINK', 'GREY', 'SPRING', 'AUTUMN',
  'SUMMER', 'MAGIC', 'FUZZY', 'HAPPY', 'SLEEPY', 'SHINY', 'CANDY', 'DIGITAL', 'ANALOG', 'RETRO',
];

const NOUN = [
  'ATLAS', 'AURORA', 'AVENUE', 'BAY', 'BEACON', 'BLOOM', 'BREEZE', 'BRIDGE', 'CANYON', 'CARGO',
  'CASCADE', 'CIRCUIT', 'CITY', 'CLOUD', 'COAST', 'COMET', 'CRANE', 'DELTA', 'DESERT', 'DRIFT',
  'DUNE', 'ECHO', 'ENGINE', 'FERRY', 'FIELD', 'FJORD', 'FLARE', 'FOREST', 'GALAXY', 'GARDEN',
  'GLACIER', 'GROOVE', 'HARBOR', 'HILL', 'HORIZON', 'ISLAND', 'JUNGLE', 'KITE', 'LAGOON', 'LANTERN',
  'LIGHT', 'LOOP', 'MACHINE', 'MEADOW', 'MIRROR', 'MOON', 'MOTEL', 'ORBIT', 'ORCHARD', 'PALACE',
  'PARADE', 'PATH', 'PIER', 'PIXEL', 'PLANET', 'PRISM', 'PULSE', 'RADIO', 'RAIN', 'RIVER',
  'ROCKET', 'ROUTE', 'SATURN', 'SIGNAL', 'SKY', 'SNOW', 'SPARK', 'SPIRAL', 'STATION', 'STEREO',
  'STREET', 'SUNSET', 'TAPE', 'TIDE', 'TOWER', 'TRAIN', 'TUNNEL', 'VALLEY', 'VAPOR', 'VOYAGE',
  'WAVE', 'WHALE', 'WIND', 'WINDOW', 'ZEPHYR', 'BEAT', 'BASS', 'DRUM', 'PIANO', 'CHORD',
  'TONE', 'DISCO', 'TEMPO', 'SYNTH', 'MOTION', 'POOL', 'LOUNGE', 'ARCADE', 'FOX', 'OWL',
  'TIGER', 'PANDA', 'HERON', 'FALCON', 'DOLPHIN', 'LOTUS', 'CACTUS', 'MANGO', 'PEACH', 'CHERRY',
  'PEPPER', 'TEA', 'COCOA', 'LEMONADE', 'SODA', 'GLOW', 'HAZE', 'MIST', 'FROST', 'THUNDER',
  'LAKE', 'REEF', 'SHORE', 'CAVE', 'PEAK', 'TRAIL', 'ROAD', 'CAFE', 'GARAGE', 'ROOFTOP',
  'BALLOON', 'COMPASS', 'SAIL', 'ANCHOR', 'STAR', 'NEBULA', 'COSMOS', 'METEOR', 'CRATER', 'VOLT',
];

const SOLO = [
  'AFTERGLOW', 'DAYDREAM', 'MOONRISE', 'SUNDOWN', 'NIGHTFALL', 'STARDUST', 'SKYLINE', 'WAVELENGTH',
  'HEATWAVE', 'UNDERTOW', 'FREEFALL', 'DOWNTOWN', 'OVERDRIVE', 'CROSSFADE', 'FEEDBACK', 'LOWLIGHT',
  'SOUNDWAVE', 'RAINDROP', 'SNOWFALL', 'SUNBEAM', 'TWILIGHT', 'WILDFLOWER', 'BACKBEAT', 'DREAMLAND',
  'LIGHTHOUSE', 'MOONLIGHT', 'NORTHSTAR', 'OFFSHORE', 'SEASHELL', 'SIDEWALK', 'SPRINGTIME', 'STARLIGHT',
  'SUNFLOWER', 'TIDEPOOL', 'UPTOWN', 'WATERFALL', 'WINDMILL', 'SLOW MOTION', 'NIGHT DRIVE', 'BLUE HOUR',
  'GOLDEN HOUR', 'DEEP WATER', 'OPEN ROAD', 'HIGH TIDE', 'LOW TIDE', 'FIRST LIGHT', 'LAST TRAIN', 'NEW MOON',
  'FULL MOON', 'SOFT FOCUS', 'NIGHT SHIFT', 'DAY TRIP', 'SIDE QUEST', 'LONG WAY', 'HOMEWARD', 'SKYWARD',
];

/** A random song name, never the one given (so every press gives a new one). */
export function randomName(current = '', rand = Math.random) {
  for (let tries = 0; tries < 50; tries++) {
    let name;
    if (rand() < 0.15) name = SOLO[Math.floor(rand() * SOLO.length)];
    else {
      const a = ADJ[Math.floor(rand() * ADJ.length)];
      const fit = NOUN.filter((n) => a.length + 1 + n.length <= 12 && n !== a);
      if (!fit.length) continue;
      name = `${a} ${fit[Math.floor(rand() * fit.length)]}`;
    }
    if (name !== current && name.length <= 12) return name;
  }
  return 'UNTITLED';
}

/** How many different names the generator can give (for the manual and tests). */
export function nameCount() {
  let n = SOLO.length;
  for (const a of ADJ) n += NOUN.filter((x) => a.length + 1 + x.length <= 12 && x !== a).length;
  return n;
}
export const NAME_WORDS = { ADJ, NOUN, SOLO };
