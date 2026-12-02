import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { RECIPES_120 } from '../src/data/recipes120';
import { Recipe } from '../src/types/domain';

const OUT_DIR = path.resolve(process.cwd(), 'src/assets/recipes');
const TMP_DIR = path.resolve(process.cwd(), '.cache/recipe-tmp');
const CACHE_DIR = path.resolve(process.cwd(), '.cache');

// 6 high-res curated studio culinary photographs already in /src/assets/images/
const DIRECT_STUDIO_PHOTOS: Record<string, string> = {
  rec_cafe_01: 'src/assets/images/recipe_eggs_breakfast_1796160767311.jpg',
  rec_almoco_01: 'src/assets/images/recipe_chicken_plate_1796160767302.jpg',
  rec_almoco_03: 'src/assets/images/recipe_fish_seafood_1796160768460.jpg',
  rec_lanche_01: 'src/assets/images/recipe_fruits_snacks_1796160769381.jpg',
  rec_jantar_10: 'src/assets/images/recipe_soup_broth_1796160769353.jpg',
  rec_jantar_11: 'src/assets/images/recipe_beef_skillet_1796160768330.jpg',
};

// Specific culinary search queries per recipe (Openverse + TheMealDB + Wikimedia)
const RECIPE_SEARCH_HINTS: Record<string, { openverse: string[]; mealdbTags: string[]; commons?: string[] }> = {
  // ---- CAFÉ DA MANHÃ ----
  rec_cafe_02: { openverse: ['couscous fried egg breakfast', 'cornmeal polenta fried egg'], mealdbTags: ['breakfast', 'egg'], commons: ['cuscuz ovo'] },
  rec_cafe_03: { openverse: ['banana oat pancakes honey', 'banana pancakes breakfast'], mealdbTags: ['pancake', 'breakfast'] },
  rec_cafe_04: { openverse: ['tapioca crepe cheese', 'crepe egg cheese breakfast'], mealdbTags: ['crepe', 'breakfast'], commons: ['tapioca'] },
  rec_cafe_05: { openverse: ['chocolate oatmeal banana bowl', 'cocoa porridge banana'], mealdbTags: ['porridge', 'oatmeal'] },
  rec_cafe_06: { openverse: ['tomato herb omelette plate', 'omelette chives tomato'], mealdbTags: ['omelette', 'breakfast'] },
  rec_cafe_07: { openverse: ['fried egg yuca cassava', 'poached eggs breakfast plate'], mealdbTags: ['egg', 'breakfast'] },
  rec_cafe_08: { openverse: ['stuffed savory crepe chicken', 'chicken crepe herbs'], mealdbTags: ['crepe', 'chicken'] },
  rec_cafe_09: { openverse: ['yogurt papaya oats bowl', 'papaya granola yogurt'], mealdbTags: ['yogurt', 'breakfast'] },
  rec_cafe_10: { openverse: ['baked sweet potato egg', 'roasted sweet potato slices herbs'], mealdbTags: ['sweet potato', 'egg'] },
  rec_cafe_11: { openverse: ['black coffee skillet egg toast', 'coffee fried egg breakfast'], mealdbTags: ['breakfast', 'egg'] },
  rec_cafe_12: { openverse: ['boiled eggs avocado lemon plate', 'sliced avocado boiled egg'], mealdbTags: ['avocado', 'egg'] },
  rec_cafe_13: { openverse: ['ground beef cornmeal bowl', 'couscous beef herbs'], mealdbTags: ['beef', 'mince'] },
  rec_cafe_14: { openverse: ['coffee banana smoothie glass', 'iced coffee banana shake'], mealdbTags: ['smoothie'] },
  rec_cafe_15: { openverse: ['spinach cheese omelette plate', 'spinach omelet feta'], mealdbTags: ['omelette', 'spinach'] },
  rec_cafe_16: { openverse: ['grilled pineapple cinnamon', 'scrambled eggs fruit plate'], mealdbTags: ['breakfast', 'egg'] },
  rec_cafe_17: { openverse: ['grilled sardines lemon plate', 'roasted yam fish'], mealdbTags: ['sardine', 'fish'] },
  rec_cafe_18: { openverse: ['melon bowl boiled eggs chia', 'cantaloupe breakfast bowl'], mealdbTags: ['breakfast', 'melon'] },
  rec_cafe_19: { openverse: ['collard green wrap chicken', 'lettuce wrap chicken egg'], mealdbTags: ['chicken', 'salad'] },
  rec_cafe_20: { openverse: ['savory oatmeal poached egg', 'porridge poached egg herbs'], mealdbTags: ['poached egg', 'breakfast'] },
  rec_cafe_21: { openverse: ['banana oat mug cake', 'banana muffin healthy breakfast'], mealdbTags: ['banana', 'cake'] },
  rec_cafe_22: { openverse: ['scrambled eggs zucchini herbs', 'zucchini egg scramble'], mealdbTags: ['scrambled', 'egg'] },
  rec_cafe_23: { openverse: ['cheese bread skillet egg', 'pao de queijo coffee'], mealdbTags: ['cheese', 'breakfast'], commons: ['pao de queijo'] },
  rec_cafe_24: { openverse: ['baked apple cinnamon oats', 'roasted apple peanut butter'], mealdbTags: ['apple', 'cinnamon'] },
  rec_cafe_25: { openverse: ['huevos rancheros tomato pepper', 'shakshuka eggs tomato'], mealdbTags: ['shakshuka', 'eggs'] },
  rec_cafe_26: { openverse: ['pink guava bowl oats seeds', 'smoothie bowl seeds fruit'], mealdbTags: ['bowl', 'fruit'] },
  rec_cafe_27: { openverse: ['steak and eggs skillet', 'ground beef fried egg skillet'], mealdbTags: ['beef', 'egg'] },
  rec_cafe_28: { openverse: ['chocolate avocado mousse banana', 'avocado cocoa bowl'], mealdbTags: ['chocolate', 'mousse'] },
  rec_cafe_29: { openverse: ['fish tacos savory crepe', 'sardine flatbread herbs'], mealdbTags: ['fish', 'sardine'] },
  rec_cafe_30: { openverse: ['fried eggs banana coffee breakfast', 'eggs coffee morning plate'], mealdbTags: ['breakfast', 'eggs'] },

  // ---- ALMOÇO ----
  rec_almoco_02: { openverse: ['ground beef cassava onion', 'picadillo ground beef yuca'], mealdbTags: ['beef', 'mince', 'picadillo'] },
  rec_almoco_04: { openverse: ['roasted chicken thigh pumpkin rice', 'baked chicken thigh rice'], mealdbTags: ['chicken', 'thigh', 'roast'] },
  rec_almoco_05: { openverse: ['beef stew carrots brown rice', 'beef stir fry carrots rice'], mealdbTags: ['beef', 'stew', 'carrot'] },
  rec_almoco_06: { openverse: ['baked frittata rice beans salad', 'spanish tortilla rice plate'], mealdbTags: ['frittata', 'omelette'] },
  rec_almoco_07: { openverse: ['grilled sardines roasted potatoes', 'baked sardines salad lemon'], mealdbTags: ['sardine', 'mackerel', 'fish'] },
  rec_almoco_08: { openverse: ['grilled pork loin pineapple rice', 'pork chops rice pineapple'], mealdbTags: ['pork', 'chop', 'loin'] },
  rec_almoco_09: { openverse: ['pan fried beef liver onions', 'sauteed liver onions mashed'], mealdbTags: ['liver', 'beef'] },
  rec_almoco_10: { openverse: ['shredded chicken chickpeas vegetables', 'chicken chickpea bowl'], mealdbTags: ['chicken', 'chickpea'] },
  rec_almoco_11: { openverse: ['grilled steak fried egg rice beans', 'bife a cavalo rice beans'], mealdbTags: ['steak', 'beef'], commons: ['bife a cavalo'] },
  rec_almoco_12: { openverse: ['brazilian moqueca fish stew', 'fish stew tomatoes coconut rice'], mealdbTags: ['fish', 'seafood', 'stew'], commons: ['moqueca'] },
  rec_almoco_13: { openverse: ['braised pot roast sweet potato', 'beef pot roast green beans'], mealdbTags: ['pot roast', 'beef', 'brisket'] },
  rec_almoco_14: { openverse: ['chicken stroganoff rice plate', 'creamy chicken mushrooms rice'], mealdbTags: ['stroganoff', 'chicken'] },
  rec_almoco_15: { openverse: ['baiao de dois rice beans beef', 'rice black eyed peas beef'], mealdbTags: ['rice', 'beef'], commons: ['baiao de dois'] },
  rec_almoco_16: { openverse: ['beef burger patty salad potatoes', 'hamburger steak salad'], mealdbTags: ['burger', 'beef'] },
  rec_almoco_17: { openverse: ['pan seared salmon lentils zucchini', 'grilled salmon zucchini'], mealdbTags: ['salmon', 'fish'] },
  rec_almoco_18: { openverse: ['chicken okra polenta brazilian', 'frango com quiabo'], mealdbTags: ['chicken', 'stew'], commons: ['frango com quiabo'] },
  rec_almoco_19: { openverse: ['shepherds pie pumpkin ground beef', 'escondidinho carne'], mealdbTags: ['shepherd', 'beef', 'pie'], commons: ['escondidinho'] },
  rec_almoco_20: { openverse: ['crispy baked chicken breast rice', 'breaded chicken cutlet rice carrots'], mealdbTags: ['chicken', 'cutlet'] },
  rec_almoco_21: { openverse: ['tuna chickpea salad boiled egg', 'tuna salad greens egg'], mealdbTags: ['tuna', 'salad'] },
  rec_almoco_22: { openverse: ['grilled pork chop collard greens', 'pork chop black beans'], mealdbTags: ['pork', 'chop'] },
  rec_almoco_23: { openverse: ['ground beef sauteed cabbage rice', 'beef cabbage skillet rice'], mealdbTags: ['beef', 'cabbage'] },
  rec_almoco_24: { openverse: ['kung pao chicken peppers rice', 'chicken stir fry peppers rice'], mealdbTags: ['kung pao', 'chicken', 'stir'] },
  rec_almoco_25: { openverse: ['white fish tomato sauce', 'poached hake fish tomato sauce'], mealdbTags: ['cod', 'hake', 'fish'] },
  rec_almoco_26: { openverse: ['feijao tropeiro beans eggs kale', 'scrambled eggs black beans greens'], mealdbTags: ['beans', 'egg'], commons: ['feijao tropeiro'] },
  rec_almoco_27: { openverse: ['sauteed chicken hearts onions', 'chicken gizzards cassava'], mealdbTags: ['chicken'], commons: ['coracao de frango'] },
  rec_almoco_28: { openverse: ['arroz carreteiro beef rice egg', 'beef fried rice egg'], mealdbTags: ['fried rice', 'beef'], commons: ['arroz carreteiro'] },
  rec_almoco_29: { openverse: ['shredded chicken lentil roasted pumpkin', 'chicken lentils arugula salad'], mealdbTags: ['chicken', 'lentil'] },
  rec_almoco_30: { openverse: ['brazilian steak rice black beans egg', 'prato feito steak rice beans'], mealdbTags: ['steak', 'beef'], commons: ['prato feito'] },

  // ---- LANCHE ----
  rec_lanche_02: { openverse: ['boiled eggs apple slice healthy snack', 'hard boiled eggs apple'], mealdbTags: ['egg'] },
  rec_lanche_03: { openverse: ['greek yogurt pumpkin seeds banana', 'yogurt bowl banana seeds'], mealdbTags: ['yogurt'] },
  rec_lanche_04: { openverse: ['chocolate banana protein shake', 'cocoa banana smoothie glass'], mealdbTags: ['chocolate'] },
  rec_lanche_05: { openverse: ['roasted peanuts brazil nuts orange', 'peanuts orange slices snack'], mealdbTags: ['nuts'] },
  rec_lanche_06: { openverse: ['banana cinnamon crepe folded', 'sweet banana pancake cinnamon'], mealdbTags: ['pancake', 'crepe'] },
  rec_lanche_07: { openverse: ['sardine pate carrot cucumber sticks', 'fish dip vegetable sticks'], mealdbTags: ['sardine', 'dip'] },
  rec_lanche_08: { openverse: ['papaya oat smoothie glass', 'papaya milk smoothie'], mealdbTags: ['smoothie'] },
  rec_lanche_09: { openverse: ['chicken lettuce wrap fresh', 'shredded chicken lettuce cups'], mealdbTags: ['chicken', 'wrap'] },
  rec_lanche_10: { openverse: ['roasted sweet potato cubes cinnamon', 'baked sweet potato chunks'], mealdbTags: ['sweet potato'] },
  rec_lanche_11: { openverse: ['mashed avocado sunflower seeds lime', 'guacamole seeds bowl'], mealdbTags: ['avocado'] },
  rec_lanche_12: { openverse: ['fresh guava white cheese slice', 'fresh pink guava fruit plate'], mealdbTags: ['cheese'], commons: ['goiabada queijo', 'goiaba'] },
  rec_lanche_13: { openverse: ['quail eggs paprika tangerine', 'deviled eggs mandarin orange'], mealdbTags: ['egg'] },
  rec_lanche_14: { openverse: ['baked yuca cassava chips rosemary', 'crispy potato chips rosemary'], mealdbTags: ['chips', 'potato'] },
  rec_lanche_15: { openverse: ['hummus bowl carrot sticks', 'chickpea hummus carrots'], mealdbTags: ['hummus', 'chickpea'] },
  rec_lanche_16: { openverse: ['grilled cheese flatbread oregano', 'crispy cheese quesadilla skillet'], mealdbTags: ['cheese'] },
  rec_lanche_17: { openverse: ['mango cubes chia yogurt bowl', 'diced mango yogurt parfait'], mealdbTags: ['mango', 'yogurt'] },
  rec_lanche_18: { openverse: ['dark chocolate mousse banana bowl', 'cocoa dessert cup'], mealdbTags: ['chocolate', 'mousse'] },
  rec_lanche_19: { openverse: ['boiled sweet corn on the cob butter', 'corn on the cob salt'], mealdbTags: ['corn'] },
  rec_lanche_20: { openverse: ['sweet banana omelette plate', 'caramelized banana omelet'], mealdbTags: ['omelette', 'banana'] },
  rec_lanche_21: { openverse: ['fresh watermelon slices seeds lime', 'chilled watermelon wedges'], mealdbTags: ['watermelon'] },
  rec_lanche_22: { openverse: ['chicken sweet potato croquettes baked', 'baked chicken patties'], mealdbTags: ['chicken', 'cake'] },
  rec_lanche_23: { openverse: ['iced coffee cacao smoothie glass', 'iced mocha coffee glass'], mealdbTags: ['coffee'] },
  rec_lanche_24: { openverse: ['sliced apple peanut butter peanuts cinnamon', 'apple slices nut butter'], mealdbTags: ['apple'] },
  rec_lanche_25: { openverse: ['ricotta cheese tomatoes oregano', 'cottage cheese tomato herbs'], mealdbTags: ['cheese', 'tomato'] },
  rec_lanche_26: { openverse: ['creamy scrambled eggs bowl', 'soft scrambled eggs herbs'], mealdbTags: ['scrambled'] },
  rec_lanche_27: { openverse: ['fresh pineapple mint flaxseed plate', 'sliced pineapple mint leaves'], mealdbTags: ['pineapple'] },
  rec_lanche_28: { openverse: ['green kale apple ginger smoothie', 'green detox smoothie glass'], mealdbTags: ['green'] },
  rec_lanche_29: { openverse: ['chicken rolled oat crepe wraps', 'savory crepe rolls chicken'], mealdbTags: ['crepe', 'chicken'] },
  rec_lanche_30: { openverse: ['yellow cornmeal couscous banana cinnamon', 'polenta mashed banana cinnamon'], mealdbTags: ['cornmeal'] },

  // ---- JANTAR ----
  rec_jantar_01: { openverse: ['zucchini shredded chicken omelette', 'chicken omelet dinner'], mealdbTags: ['omelette', 'chicken'] },
  rec_jantar_02: { openverse: ['beef vegetable soup bowl', 'ground beef vegetable soup'], mealdbTags: ['soup', 'beef'] },
  rec_jantar_03: { openverse: ['baked tilapia tomato onion broccoli', 'roasted white fish broccoli'], mealdbTags: ['fish', 'baked'] },
  rec_jantar_04: { openverse: ['butternut squash chicken soup bowl', 'pumpkin ginger soup shredded chicken'], mealdbTags: ['pumpkin', 'squash', 'soup'] },
  rec_jantar_05: { openverse: ['ground beef green beans carrots egg', 'beef hash boiled egg'], mealdbTags: ['beef', 'carrot'] },
  rec_jantar_06: { openverse: ['warm chickpea tuna tomato salad', 'tuna chickpea salad bowl'], mealdbTags: ['tuna', 'chickpea'] },
  rec_jantar_07: { openverse: ['grilled chicken cabbage carrot salad', 'chicken breast coleslaw potato'], mealdbTags: ['chicken', 'cabbage'] },
  rec_jantar_08: { openverse: ['poached eggs sauteed spinach tomatoes', 'eggs florentine spinach tomato'], mealdbTags: ['egg', 'spinach'] },
  rec_jantar_09: { openverse: ['sardines couscous tomato vinaigrette', 'grilled sardines couscous'], mealdbTags: ['sardine', 'couscous'] },
  rec_jantar_12: { openverse: ['stuffed chicken crepes tomato', 'savory chicken pancake rolls'], mealdbTags: ['chicken', 'pancake'] },
  rec_jantar_13: { openverse: ['shredded chicken thigh cauliflower puree', 'chicken cauliflower mash'], mealdbTags: ['chicken', 'cauliflower'] },
  rec_jantar_14: { openverse: ['black bean soup ground beef herbs', 'caldinho de feijao preto'], mealdbTags: ['black bean', 'soup'], commons: ['caldinho de feijao'] },
  rec_jantar_15: { openverse: ['grilled fish beet carrot salad lemon', 'seared fish fillet root salad'], mealdbTags: ['fish', 'grilled'] },
  rec_jantar_16: { openverse: ['diced pork tenderloin zucchini cherry tomatoes', 'pork zucchini skillet'], mealdbTags: ['pork', 'zucchini'] },
  rec_jantar_17: { openverse: ['caprese omelette tomato basil cheese', 'tomato basil cheese omelet'], mealdbTags: ['omelette', 'tomato'] },
  rec_jantar_18: { openverse: ['shredded beef yuca cassava arugula', 'carne seca mandioca'], mealdbTags: ['beef', 'steak'], commons: ['carne de sol com mandioca'] },
  rec_jantar_19: { openverse: ['creamy cauliflower leek chicken soup', 'cauliflower leek soup bowl'], mealdbTags: ['soup', 'cauliflower'] },
  rec_jantar_20: { openverse: ['grilled chicken burger patty salad', 'chicken patty green salad'], mealdbTags: ['chicken', 'burger'] },
  rec_jantar_21: { openverse: ['tuna vegetable frittata skillet', 'skillet tuna egg pie'], mealdbTags: ['tuna', 'frittata'] },
  rec_jantar_22: { openverse: ['grilled steak green salad roasted sweet potato', 'steak sweet potato greens'], mealdbTags: ['steak', 'beef'] },
  rec_jantar_23: { openverse: ['stuffed zucchini boats ground beef', 'baked stuffed courgette beef'], mealdbTags: ['stuffed', 'zucchini', 'courgette'] },
  rec_jantar_24: { openverse: ['cobb salad chicken avocado boiled egg', 'chicken avocado egg salad bowl'], mealdbTags: ['salad', 'chicken'] },
  rec_jantar_25: { openverse: ['lentil stew poached egg kale', 'lentils poached egg greens'], mealdbTags: ['lentil', 'stew'] },
  rec_jantar_26: { openverse: ['grilled chicken breast okra tomato salad', 'chicken okra dinner plate'], mealdbTags: ['chicken', 'okra'] },
  rec_jantar_27: { openverse: ['roasted sardines potato onion salad', 'sardines potato salad'], mealdbTags: ['sardine', 'potato'] },
  rec_jantar_28: { openverse: ['ground beef cubed pumpkin pumpkin seeds', 'beef squash skillet'], mealdbTags: ['beef', 'pumpkin'] },
  rec_jantar_29: { openverse: ['mexidao rice beans fried eggs greens', 'rice beans fried egg skillet'], mealdbTags: ['rice', 'egg'] },
  rec_jantar_30: { openverse: ['light grilled fish colorful salad herbal tea', 'baked fish salad dinner'], mealdbTags: ['fish', 'salad'] },
};

interface Candidate {
  url: string;
  title: string;
  source: 'mealdb' | 'openverse' | 'commons';
  width?: number;
  height?: number;
}

const BAD_WORDS = /(logo|diagram|chart|map|flag|menu|poster|cover|book|pdf|svg|icon|person|woman|man|chef|market|supermarket|store|bottle|label|package|packaging|nutrition|cartoon|illustration|drawing|vector|clipart|screenshot|selfie|crowd|wedding|raw meat|slaughter|butcher|advertisement|flyer|infographic|recipe card|text)/i;

function computeDHash(imgPath: string): string {
  // 9x8 grayscale PGM bytes -> 64-bit dhash string
  const pgm = execFileSync('convert', [imgPath, '-colorspace', 'Gray', '-resize', '9x8!', '-depth', '8', 'pgm:-']);
  // Skip PGM header ("P5\n9 8\n255\n")
  let headerLines = 0;
  let offset = 0;
  while (headerLines < 3 && offset < pgm.length) {
    if (pgm[offset] === 0x0a) headerLines++;
    offset++;
  }
  const pixels = pgm.subarray(offset);
  let bits = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const idx = y * 9 + x;
      bits += pixels[idx] > pixels[idx + 1] ? '1' : '0';
    }
  }
  return bits;
}

function hammingDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'DietaSelvagemRecipeCurator/1.0 (https://dietaselvagem.app)' },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function loadMealDbPool(): Promise<Candidate[]> {
  const cachePath = path.join(CACHE_DIR, 'mealdb_pool.json');
  if (fs.existsSync(cachePath)) {
    return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
  }
  const categories = ['Breakfast', 'Chicken', 'Beef', 'Seafood', 'Vegetarian', 'Vegan', 'Pork', 'Side', 'Starter', 'Lamb', 'Goat', 'Miscellaneous', 'Dessert', 'Pasta'];
  const seen = new Set<string>();
  const pool: Candidate[] = [];
  for (const cat of categories) {
    try {
      const data = await fetchJson(`https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(cat)}`);
      for (const m of data?.meals || []) {
        if (!m.strMealThumb || seen.has(m.strMealThumb)) continue;
        seen.add(m.strMealThumb);
        pool.push({
          url: m.strMealThumb,
          title: `${cat}: ${m.strMeal}`,
          source: 'mealdb',
        });
      }
    } catch (e) {
      console.warn(`MealDB ${cat} failed:`, (e as Error).message);
    }
  }
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(cachePath, JSON.stringify(pool, null, 2));
  return pool;
}

const openverseCache = new Map<string, Candidate[]>();
async function searchOpenverse(query: string): Promise<Candidate[]> {
  if (openverseCache.has(query)) return openverseCache.get(query)!;
  const cacheFile = path.join(CACHE_DIR, `ov_${crypto.createHash('md5').update(query).digest('hex')}.json`);
  if (fs.existsSync(cacheFile)) {
    const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    openverseCache.set(query, cached);
    return cached;
  }

  try {
    await new Promise((r) => setTimeout(r, 250));
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=20&filter_dead=true&mature=false&aspect_ratio=wide,square`;
    const data = await fetchJson(url);
    const results: Candidate[] = [];
    for (const item of data?.results || []) {
      const imgUrl: string = item.url || '';
      const title: string = item.title || '';
      if (!imgUrl || /\.(svg|gif|tif|bmp)(\?|$)/i.test(imgUrl)) continue;
      if (BAD_WORDS.test(title) || BAD_WORDS.test(imgUrl)) continue;
      const w = Number(item.width || 0);
      const h = Number(item.height || 0);
      if (w && h) {
        if (w < 480 || h < 360) continue;
        const ratio = w / h;
        if (ratio < 0.72 || ratio > 2.1) continue;
      }
      results.push({ url: imgUrl, title, source: 'openverse', width: w, height: h });
    }
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify(results));
    openverseCache.set(query, results);
    return results;
  } catch (e) {
    console.warn(`Openverse "${query}" failed:`, (e as Error).message);
    openverseCache.set(query, []);
    return [];
  }
}

async function searchCommons(query: string): Promise<Candidate[]> {
  const cacheFile = path.join(CACHE_DIR, `cm_${crypto.createHash('md5').update(query).digest('hex')}.json`);
  if (fs.existsSync(cacheFile)) {
    return JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  }
  try {
    await new Promise((r) => setTimeout(r, 200));
    const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=6&srlimit=12&format=json`;
    const data = await fetchJson(searchUrl);
    const titles: string[] = (data?.query?.search || []).map((x: any) => x.title).filter((t: string) => /\.(jpe?g|png|webp)$/i.test(t) && !BAD_WORDS.test(t));
    if (titles.length === 0) return [];
    const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(titles.join('|'))}&prop=imageinfo&iiprop=url|size&iiurlwidth=900&format=json`;
    const info = await fetchJson(infoUrl);
    const out: Candidate[] = [];
    for (const page of Object.values(info?.query?.pages || {}) as any[]) {
      const ii = page?.imageinfo?.[0];
      if (!ii?.thumburl && !ii?.url) continue;
      const w = Number(ii.width || 0);
      const h = Number(ii.height || 0);
      if (w < 500 || h < 380) continue;
      const ratio = w / h;
      if (ratio < 0.72 || ratio > 2.1) continue;
      out.push({
        url: ii.thumburl || ii.url,
        title: page.title || query,
        source: 'commons',
        width: w,
        height: h,
      });
    }
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify(out));
    return out;
  } catch (e) {
    console.warn(`Commons "${query}" failed:`, (e as Error).message);
    return [];
  }
}

function scoreMealDbCandidate(mealTitle: string, tags: string[], recipe: Recipe): number {
  const m = mealTitle.toLowerCase();
  const rName = recipe.name.toLowerCase();
  let score = 0;

  // Strongly penalize unwanted categories/dishes
  if (/(cake|pie|pudding|tart|cookie|brownie|fudge|ice cream|jam|pancake|waffle)/i.test(m) && recipe.category !== 'lanche' && recipe.category !== 'cafe_da_manha') {
    score -= 10;
  }
  if (/pasta|spaghetti|lasagne|macaroni|noodle|penne|pizza|sandwich|bread/i.test(m) && !/(panqueca|torta)/i.test(rName)) {
    score -= 6;
  }

  for (const tag of tags) {
    if (m.includes(tag.toLowerCase())) score += 8;
  }

  // Category alignment
  if (recipe.category === 'almoco' || recipe.category === 'jantar') {
    if (/frango|sobrecoxa/.test(rName) && m.includes('chicken')) score += 5;
    if (/(carne|bife|patinho|acém|fígado|picadinho|hambúrguer)/.test(rName) && (m.includes('beef') || m.includes('steak') || m.includes('lamb') || m.includes('liver'))) score += 5;
    if (/(tilápia|peixe|sardinha|atum|merluza|salmão|moqueca)/.test(rName) && (m.includes('fish') || m.includes('salmon') || m.includes('tuna') || m.includes('seafood') || m.includes('cod'))) score += 6;
    if (/(caldo|sopa|caldinho|ensopadinho)/.test(rName) && (m.includes('soup') || m.includes('stew') || m.includes('broth'))) score += 7;
    if (/(lombo|bisteca|suíno)/.test(rName) && m.includes('pork')) score += 6;
  }
  return score;
}

async function downloadAndNormalize(url: string, outPath: string): Promise<{ ok: boolean; dhash?: string }> {
  const tmpFile = path.join(TMP_DIR, `${crypto.createHash('md5').update(url).digest('hex')}.img`);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'DietaSelvagemRecipeCurator/1.0' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { ok: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.startsWith('image/') || ct.includes('svg')) return { ok: false };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 14000) return { ok: false };
    fs.writeFileSync(tmpFile, buf);

    // Check real dimensions via identify
    const ident = execFileSync('identify', ['-format', '%w %h %m', `${tmpFile}[0]`], { timeout: 8000 }).toString().trim();
    const [wStr, hStr] = ident.split(' ');
    const w = Number(wStr);
    const h = Number(hStr);
    if (!w || !h || w < 420 || h < 320) return { ok: false };
    const ratio = w / h;
    if (ratio < 0.65 || ratio > 2.2) return { ok: false };

    // Crop & grade cleanly to 800x600 4:3
    execFileSync(
      'convert',
      [
        `${tmpFile}[0]`,
        '-auto-orient',
        '-resize',
        '800x600^',
        '-gravity',
        'center',
        '-extent',
        '800x600',
        '-modulate',
        '101,106,100',
        '-strip',
        '-quality',
        '87',
        outPath,
      ],
      { timeout: 10000 }
    );

    const dhash = computeDHash(outPath);
    return { ok: true, dhash };
  } catch {
    return { ok: false };
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  // Clean out old .svg files so only real photos exist in src/assets/recipes
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith('.svg')) {
      fs.unlinkSync(path.join(OUT_DIR, f));
    }
  }

  const usedUrls = new Set<string>();
  const usedDHashes: string[] = [];
  const manifest: Record<string, { source: string; title: string; url: string }> = {};

  function isNearDuplicate(dhash: string): boolean {
    for (const prev of usedDHashes) {
      if (hammingDistance(dhash, prev) <= 6) return true;
    }
    return false;
  }

  // 1. Copy the 6 direct studio food photographs first
  for (const [recipeId, relSrc] of Object.entries(DIRECT_STUDIO_PHOTOS)) {
    const srcAbs = path.resolve(process.cwd(), relSrc);
    const outPath = path.join(OUT_DIR, `${recipeId}.jpg`);
    execFileSync('convert', [srcAbs, '-resize', '800x600^', '-gravity', 'center', '-extent', '800x600', '-quality', '90', outPath]);
    const dh = computeDHash(outPath);
    usedDHashes.push(dh);
    manifest[recipeId] = { source: 'studio-generated', title: recipeId, url: relSrc };
  }

  // 2. Load MealDB pool
  const mealDbPool = await loadMealDbPool();
  console.log(`Loaded ${mealDbPool.length} MealDB candidates.`);

  // 3. Curate each remaining recipe
  for (const recipe of RECIPES_120) {
    if (DIRECT_STUDIO_PHOTOS[recipe.id]) continue;

    const outPath = path.join(OUT_DIR, `${recipe.id}.jpg`);
    const hints = RECIPE_SEARCH_HINTS[recipe.id];
    if (!hints) {
      throw new Error(`Missing RECIPE_SEARCH_HINTS for ${recipe.id}`);
    }

    const candidates: Candidate[] = [];

    // First gather Openverse candidates (specific to dish & great variety)
    for (const q of hints.openverse) {
      const ov = await searchOpenverse(q);
      candidates.push(...ov);
    }

    // Also check Wikimedia Commons if specified
    if (hints.commons) {
      for (const q of hints.commons) {
        const cm = await searchCommons(q);
        candidates.push(...cm);
      }
    }

    // Score & add matching MealDB dishes for Lunch/Dinner or omelets/porridge/salads
    const mealMatches = mealDbPool
      .map((m) => ({ m, score: scoreMealDbCandidate(m.title, hints.mealdbTags, recipe) }))
      .filter((x) => x.score >= 5)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((x) => x.m);

    // For Lunch & Dinner main plated courses, interleave top MealDB studio dishes with Openverse
    const orderedCandidates: Candidate[] =
      recipe.category === 'almoco' || recipe.category === 'jantar'
        ? [...mealMatches.slice(0, 3), ...candidates, ...mealMatches.slice(3)]
        : [...candidates, ...mealMatches];

    let chosen: Candidate | null = null;
    for (const cand of orderedCandidates) {
      if (usedUrls.has(cand.url)) continue;
      const res = await downloadAndNormalize(cand.url, outPath);
      if (!res.ok || !res.dhash) continue;
      if (isNearDuplicate(res.dhash)) continue;
      usedUrls.add(cand.url);
      usedDHashes.push(res.dhash);
      chosen = cand;
      break;
    }

    // Fallback broader search if needed
    if (!chosen) {
      const fallbackQuery =
        recipe.category === 'cafe_da_manha'
          ? 'healthy breakfast eggs fruit plate'
          : recipe.category === 'lanche'
          ? 'fresh fruit healthy snack bowl'
          : recipe.category === 'almoco'
          ? 'healthy grilled protein rice salad plate'
          : 'healthy light dinner plate';
      const extra = [...(await searchOpenverse(fallbackQuery)), ...mealDbPool];
      for (const cand of extra) {
        if (usedUrls.has(cand.url)) continue;
        const res = await downloadAndNormalize(cand.url, outPath);
        if (!res.ok || !res.dhash) continue;
        if (isNearDuplicate(res.dhash)) continue;
        usedUrls.add(cand.url);
        usedDHashes.push(res.dhash);
        chosen = cand;
        break;
      }
    }

    if (!chosen) {
      throw new Error(`Could not find unique real photo for ${recipe.id} (${recipe.name})`);
    }

    manifest[recipe.id] = { source: chosen.source, title: chosen.title, url: chosen.url };
    console.log(`[OK] ${recipe.id} (${recipe.name}) -> [${chosen.source}] ${chosen.title.slice(0, 60)}`);
  }

  fs.writeFileSync(path.join(CACHE_DIR, 'recipe_photo_manifest.json'), JSON.stringify(manifest, null, 2));

  // Verify 120 unique SHA-256 hashes on final JPEG files
  const hashes = new Set<string>();
  for (const r of RECIPES_120) {
    const p = path.join(OUT_DIR, `${r.id}.jpg`);
    if (!fs.existsSync(p)) throw new Error(`Missing output file ${p}`);
    hashes.add(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'));
  }
  console.log(`\nALL DONE! Generated ${RECIPES_120.length} real JPG photos. Unique SHA-256 hashes: ${hashes.size}`);

  // Generate 4 visual contact sheets in .playwright-cli/ for inspection
  const sheetDir = path.resolve(process.cwd(), '.playwright-cli');
  fs.mkdirSync(sheetDir, { recursive: true });
  const cats: [string, string][] = [
    ['cafe_da_manha', 'sheet_cafe.jpg'],
    ['almoco', 'sheet_almoco.jpg'],
    ['lanche', 'sheet_lanche.jpg'],
    ['jantar', 'sheet_jantar.jpg'],
  ];
  for (const [cat, sheetName] of cats) {
    const subset = RECIPES_120.filter((r) => r.category === cat);
    const args: string[] = [];
    for (const r of subset) {
      args.push('-label', `${r.dayNumber}. ${r.name.slice(0, 26)}`, path.join(OUT_DIR, `${r.id}.jpg`));
    }
    args.push('-tile', '5x6', '-geometry', '240x180+6+6', '-background', '#101812', '-fill', '#e6cfa0', '-pointsize', '12', path.join(sheetDir, sheetName));
    execFileSync('montage', args, { timeout: 20000 });
  }
  console.log('Generated 4 contact sheets in .playwright-cli/ for visual inspection.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
