import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { RECIPES_120 } from '../src/data/recipes120';

const OUT_DIR = path.resolve(process.cwd(), 'src/assets/recipes');
const TMP_DIR = path.resolve(process.cwd(), '.cache/recipe-tmp');
const CACHE_DIR = path.resolve(process.cwd(), '.cache');

// Exact replacement queries for every flagged tile from visual inspection
const REPLACE_TARGETS: Record<string, { commons: string[]; mealdbPreferred?: string[]; openverse?: string[] }> = {
  // Café da Manhã fixes
  rec_cafe_03: {
    commons: ['banana pancakes berries breakfast', 'oatmeal banana pancakes'],
    mealdbPreferred: ['Banana Pancakes', 'Pancakes'],
  },
  rec_cafe_08: {
    commons: ['savory crepe chicken', 'stuffed crepe plate', 'galette crepe'],
    mealdbPreferred: ['Chicken Enchilada', 'Crispy Sausages'],
  },
  rec_cafe_14: {
    commons: ['iced coffee glass milk', 'banana coffee smoothie'],
    openverse: ['iced coffee smoothie glass cup'],
  },
  rec_cafe_17: {
    commons: ['grilled sardines lemon', 'fried sardines plate', 'baked sardines'],
    mealdbPreferred: ['Escovitch Fish', 'Recheado Masala Fish'],
  },
  rec_cafe_18: {
    commons: ['cantaloupe melon bowl breakfast', 'sliced cantaloupe egg'],
    openverse: ['cantaloupe melon slices bowl'],
  },
  rec_cafe_23: {
    commons: ['Pão de queijo', 'cheese bread brazilian'],
    openverse: ['pao de queijo cheese bread'],
  },
  rec_cafe_26: {
    commons: ['guava fruit sliced', 'psidium guajava cut', 'smoothie bowl oats berries'],
    openverse: ['pink smoothie bowl oats'],
  },
  rec_cafe_28: {
    commons: ['chocolate mousse bowl', 'avocado chocolate pudding'],
    mealdbPreferred: ['Chocolate Avocado Mousse'],
  },

  // Almoço fixes
  rec_almoco_27: {
    commons: ['grilled chicken hearts skewer', 'churrasco coracao de frango', 'sauteed chicken liver'],
    mealdbPreferred: ['Chicken Handi', 'Chicken Karaage', 'Chicken Couscous'],
  },

  // Lanche fixes
  rec_lanche_02: {
    commons: ['hard boiled eggs sliced', 'sliced red apple plate'],
    openverse: ['sliced apple boiled egg plate'],
  },
  rec_lanche_03: {
    commons: ['yogurt bowl banana seeds', 'greek yogurt granola banana'],
    openverse: ['yogurt banana pumpkin seeds'],
  },
  rec_lanche_04: {
    commons: ['chocolate smoothie glass', 'cocoa banana milkshake'],
    openverse: ['chocolate protein smoothie glass'],
  },
  rec_lanche_05: {
    commons: ['roasted peanuts nuts bowl', 'brazil nuts orange'],
    openverse: ['roasted peanuts bowl', 'orange slices plate'],
  },
  rec_lanche_07: {
    commons: ['carrot sticks dip hummus', 'vegetable sticks dip bowl'],
    openverse: ['carrot cucumber sticks dip'],
  },
  rec_lanche_08: {
    commons: ['papaya smoothie glass', 'mango papaya smoothie'],
    openverse: ['papaya smoothie glass'],
  },
  rec_lanche_11: {
    commons: ['mashed avocado guacamole bowl', 'avocado dip lime'],
    openverse: ['guacamole avocado bowl lime'],
  },
  rec_lanche_12: {
    commons: ['Psidium guajava fruit cut', 'guava fruit white cheese'],
    openverse: ['fresh pink guava sliced'],
  },
  rec_lanche_13: {
    commons: ['quail eggs paprika', 'deviled eggs paprika plate'],
    openverse: ['boiled quail eggs plate', 'tangerine clementine fruit'],
  },
  rec_lanche_16: {
    commons: ['cheese quesadilla skillet', 'tapioca queijo', 'grilled flatbread cheese'],
    openverse: ['crispy cheese quesadilla'],
  },
  rec_lanche_17: {
    commons: ['mango yogurt parfait', 'diced fresh mango bowl'],
    openverse: ['fresh diced mango bowl'],
  },
  rec_lanche_18: {
    commons: ['dark chocolate mousse cup', 'chocolate pudding bowl'],
    mealdbPreferred: ['Chocolate Gateau', 'Salted Caramel Cheescake'],
    openverse: ['chocolate mousse bowl dessert'],
  },
  rec_lanche_19: {
    commons: ['boiled corn on the cob butter', 'sweet corn cob plate'],
    openverse: ['boiled sweet corn cob'],
  },
  rec_lanche_21: {
    commons: ['fresh watermelon slices plate', 'cut watermelon red'],
    openverse: ['fresh sliced watermelon red'],
  },
  rec_lanche_22: {
    commons: ['chicken croquettes baked', 'chicken nuggets baked sweet potato'],
    mealdbPreferred: ['Chicken Karaage', 'Kentucky Fried Chicken'],
  },
  rec_lanche_23: {
    commons: ['iced coffee latte glass', 'cold brew coffee glass'],
    openverse: ['iced coffee glass cold brew'],
  },
  rec_lanche_24: {
    commons: ['apple slices peanut butter', 'sliced apples nut butter'],
    openverse: ['apple slices peanut butter'],
  },
  rec_lanche_25: {
    commons: ['ricotta cheese cherry tomatoes', 'cottage cheese tomatoes herbs'],
    openverse: ['ricotta cheese tomatoes herbs'],
  },
  rec_lanche_27: {
    commons: ['fresh pineapple slices mint', 'cut pineapple plate'],
    openverse: ['fresh sliced pineapple fruit'],
  },
  rec_lanche_29: {
    commons: ['savory crepes rolled chicken', 'chicken crepes plate'],
    mealdbPreferred: ['Chicken Fajita Mac and Cheese', 'Tuna and Egg Briks'],
  },

  // Jantar fixes
  rec_jantar_13: {
    commons: ['roasted chicken thigh mashed cauliflower', 'roast chicken thigh plate'],
    mealdbPreferred: ['Roast fennel and aubergine paella', 'Chicken Marengo', 'Roasted Chicken'],
  },
  rec_jantar_20: {
    commons: ['grilled chicken patty salad', 'bunless burger chicken salad'],
    mealdbPreferred: ['Chicken Congee', 'Thai Green Curry', 'Tandoori chicken'],
  },
  rec_jantar_22: {
    commons: ['grilled steak salad sweet potato', 'beef steak green salad'],
    mealdbPreferred: ['Beef Wellington', 'Irish stew', 'Beef Sunday Roast', 'Steak Diane'],
  },
  rec_jantar_26: {
    commons: ['grilled chicken breast okra', 'grilled chicken tomato salad'],
    mealdbPreferred: ['Piri-piri chicken and slaw', 'Portuguese prego with green piri-piri', 'Chicken Basquaise'],
  },
  rec_jantar_27: {
    commons: ['grilled sardines potato salad', 'sardines onion salad'],
    mealdbPreferred: ['Mediterranean Pasta Salad', 'Grilled Mac and Cheese Sandwich', 'Mussels in White Wine'],
  },
};

const BAD_WORDS = /(logo|diagram|chart|map|flag|menu|poster|cover|book|pdf|svg|icon|person|woman|man|people|festival|selfie|crowd|wedding|bento|cartoon|toy|clay|collage|grid|box|harry|potter|lasagna|pastry|croissant|sandwich|beer|hops)/i;

function computeDHash(imgPath: string): string {
  const pgm = execFileSync('convert', [imgPath, '-colorspace', 'Gray', '-resize', '9x8!', '-depth', '8', 'pgm:-']);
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
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function searchCommonsStrict(query: string): Promise<{ url: string; title: string }[]> {
  try {
    await new Promise((r) => setTimeout(r, 180));
    const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=6&srlimit=16&format=json`;
    const data = await fetchJson(searchUrl);
    const titles: string[] = (data?.query?.search || [])
      .map((x: any) => x.title)
      .filter((t: string) => /\.(jpe?g|png|webp)$/i.test(t) && !BAD_WORDS.test(t));
    if (titles.length === 0) return [];
    const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(titles.join('|'))}&prop=imageinfo&iiprop=url|size&iiurlwidth=900&format=json`;
    const info = await fetchJson(infoUrl);
    const out: { url: string; title: string }[] = [];
    for (const page of Object.values(info?.query?.pages || {}) as any[]) {
      const ii = page?.imageinfo?.[0];
      if (!ii?.thumburl && !ii?.url) continue;
      const w = Number(ii.width || 0);
      const h = Number(ii.height || 0);
      if (w < 480 || h < 360) continue;
      const ratio = w / h;
      if (ratio < 0.72 || ratio > 2.0) continue;
      out.push({ url: ii.thumburl || ii.url, title: page.title || query });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchOpenverseStrict(query: string): Promise<{ url: string; title: string }[]> {
  try {
    await new Promise((r) => setTimeout(r, 250));
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=20&filter_dead=true&mature=false&aspect_ratio=wide,square`;
    const data = await fetchJson(url);
    const results: { url: string; title: string }[] = [];
    for (const item of data?.results || []) {
      const imgUrl: string = item.url || '';
      const title: string = item.title || '';
      if (!imgUrl || /\.(svg|gif|tif|bmp)(\?|$)/i.test(imgUrl)) continue;
      if (BAD_WORDS.test(title) || BAD_WORDS.test(imgUrl)) continue;
      // Avoid untitled DSC/IMG numeric dumps that often contain non-food photos
      if (/^(IMG|DSC|P\d|IP\d|Photo|Untitled)/i.test(title.trim())) continue;
      const w = Number(item.width || 0);
      const h = Number(item.height || 0);
      if (w && h && (w < 500 || h < 380 || w / h < 0.75 || w / h > 2.0)) continue;
      results.push({ url: imgUrl, title });
    }
    return results;
  } catch {
    return [];
  }
}

async function downloadAndNormalize(url: string, outPath: string): Promise<{ ok: boolean; dhash?: string }> {
  const tmpFile = path.join(TMP_DIR, `fix_${crypto.createHash('md5').update(url).digest('hex')}.img`);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'DietaSelvagemRecipeCurator/1.0' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { ok: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.startsWith('image/') || ct.includes('svg')) return { ok: false };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 15000) return { ok: false };
    fs.writeFileSync(tmpFile, buf);

    const ident = execFileSync('identify', ['-format', '%w %h', `${tmpFile}[0]`], { timeout: 8000 }).toString().trim();
    const [w, h] = ident.split(' ').map(Number);
    if (!w || !h || w < 440 || h < 320) return { ok: false };
    if (w / h < 0.7 || w / h > 2.1) return { ok: false };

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
        '88',
        outPath,
      ],
      { timeout: 10000 }
    );
    return { ok: true, dhash: computeDHash(outPath) };
  } catch {
    return { ok: false };
  }
}

async function main() {
  const manifestPath = path.join(CACHE_DIR, 'recipe_photo_manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const mealDbPool: { url: string; title: string }[] = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, 'mealdb_pool.json'), 'utf8'));

  // Build existing used URLs & hashes EXCLUDING targets being replaced
  const usedUrls = new Set<string>();
  const usedDHashes: string[] = [];
  for (const r of RECIPES_120) {
    if (REPLACE_TARGETS[r.id]) continue;
    if (manifest[r.id]?.url) usedUrls.add(manifest[r.id].url);
    usedDHashes.push(computeDHash(path.join(OUT_DIR, `${r.id}.jpg`)));
  }

  function isNearDup(dh: string): boolean {
    return usedDHashes.some((prev) => hammingDistance(dh, prev) <= 6);
  }

  for (const [recipeId, spec] of Object.entries(REPLACE_TARGETS)) {
    const outPath = path.join(OUT_DIR, `${recipeId}.jpg`);
    const candidates: { url: string; title: string; source: string }[] = [];

    // Check preferred MealDB matches first when specified
    if (spec.mealdbPreferred) {
      for (const kw of spec.mealdbPreferred) {
        const hit = mealDbPool.find((m) => m.title.toLowerCase().includes(kw.toLowerCase()) && !usedUrls.has(m.url));
        if (hit) candidates.push({ ...hit, source: 'mealdb' });
      }
    }

    // Wikimedia Commons exact food searches
    for (const q of spec.commons) {
      const hits = await searchCommonsStrict(q);
      for (const h of hits) candidates.push({ ...h, source: 'commons' });
    }

    // Openverse strict searches
    for (const q of spec.openverse || []) {
      const hits = await searchOpenverseStrict(q);
      for (const h of hits) candidates.push({ ...h, source: 'openverse' });
    }

    let replaced = false;
    for (const c of candidates) {
      if (usedUrls.has(c.url)) continue;
      const res = await downloadAndNormalize(c.url, outPath);
      if (!res.ok || !res.dhash || isNearDup(res.dhash)) continue;
      usedUrls.add(c.url);
      usedDHashes.push(res.dhash);
      manifest[recipeId] = { source: c.source, title: c.title, url: c.url };
      console.log(`[FIXED] ${recipeId} -> [${c.source}] ${c.title.slice(0, 65)}`);
      replaced = true;
      break;
    }

    if (!replaced) {
      throw new Error(`Failed to find clean replacement for ${recipeId}`);
    }
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  // Verify 120 unique SHA-256 hashes
  const hashes = new Set<string>();
  for (const r of RECIPES_120) {
    hashes.add(crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT_DIR, `${r.id}.jpg`))).digest('hex'));
  }
  console.log(`\nVerification complete: 120 JPGs, ${hashes.size} unique SHA-256 hashes.`);

  // Rebuild 4 contact sheets cleanly
  for (const cat of ['cafe', 'almoco', 'lanche', 'jantar']) {
    const files = fs.readdirSync(OUT_DIR).filter((f) => f.startsWith(`rec_${cat}_`) && f.endsWith('.jpg')).sort().map((f) => path.join(OUT_DIR, f));
    execFileSync('montage', [...files, '-tile', '5x6', '-geometry', '260x195+4+4', '-background', '#101812', path.resolve(process.cwd(), `.playwright-cli/sheet_v2_${cat}.jpg`)]);
  }
  console.log('Rebuilt 4 contact sheets: sheet_v2_*.jpg');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
