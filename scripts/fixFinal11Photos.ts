import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { RECIPES_120 } from '../src/data/recipes120';

const OUT_DIR = path.resolve(process.cwd(), 'src/assets/recipes');
const TMP_DIR = path.resolve(process.cwd(), '.cache/recipe-tmp');
const CACHE_DIR = path.resolve(process.cwd(), '.cache');

// Direct Wikimedia Commons exact food photo filenames / targeted queries for the final 11 tiles
const EXACT_FIXES: Record<string, { exactFiles: string[]; queries: string[] }> = {
  rec_cafe_18: {
    exactFiles: ['File:Cantaloupe and prosciutto.jpg', 'File:Melon and eggs.jpg', 'File:Cantaloupe slices.jpg', 'File:Cantaloupes.jpg'],
    queries: ['cantaloupe melon slices plate', 'fresh cut cantaloupe bowl'],
  },
  rec_cafe_23: {
    exactFiles: ['File:Pão de queijo.jpg', 'File:Pao de queijo.jpg', 'File:Pão de Queijo brasileiro.jpg', 'File:Pao-de-queijo.jpg'],
    queries: ['pao de queijo', 'brazilian cheese bread plate'],
  },
  rec_lanche_04: {
    exactFiles: ['File:Chocolate_milkshake.jpg', 'File:Chocolate smoothie.jpg', 'File:Chocolate_milk_shake.jpg'],
    queries: ['chocolate protein shake glass', 'cocoa banana smoothie'],
  },
  rec_lanche_08: {
    exactFiles: ['File:Papaya_smoothie.jpg', 'File:Mango_smoothie.jpg'],
    queries: ['intitle:papaya smoothie', 'intitle:mango smoothie', 'intitle:smoothie papaya'],
  },
  rec_lanche_12: {
    exactFiles: ['File:Guava_fruit.jpg', 'File:Goiaba_vermelha.jpg', 'File:Pink_guava.jpg', 'File:Guavas.jpg'],
    queries: ['intitle:guava', 'intitle:goiaba'],
  },
  rec_lanche_16: {
    exactFiles: ['File:Cheese_quesadilla.jpg', 'File:Quesadilla.jpg', 'File:Tapioca_do_nordeste.jpg'],
    queries: ['intitle:tapioca', 'intitle:quesadilla'],
  },
  rec_lanche_17: {
    exactFiles: ['File:Mango_cubes.jpg', 'File:Diced_mango.jpg', 'File:Mango_with_yogurt.jpg'],
    queries: ['intitle:mango sliced', 'intitle:mango fruit', 'intitle:mango bowl'],
  },
  rec_lanche_23: {
    exactFiles: ['File:Iced_coffee_with_milk.jpg', 'File:Iced_latte.jpg', 'File:Iced_Coffee.jpg'],
    queries: ['intitle:"iced coffee"', 'intitle:"iced latte"', 'intitle:frappe coffee'],
  },
  rec_lanche_24: {
    exactFiles: ['File:Apple_with_peanut_butter.jpg', 'File:Sliced_apples.jpg', 'File:Apple_slices.jpg'],
    queries: ['intitle:apple peanut butter', 'intitle:apple sliced', 'intitle:apples plate'],
  },
  rec_lanche_27: {
    exactFiles: ['File:Sliced_pineapple.jpg', 'File:Pineapple_slices.jpg', 'File:Pineapple_chunks.jpg'],
    queries: ['intitle:pineapple slices', 'intitle:sliced pineapple', 'intitle:pineapple cut'],
  },
  rec_lanche_29: {
    exactFiles: ['File:Chicken_wraps.jpg', 'File:Chicken_wrap.jpg', 'File:Savory_crepe.jpg'],
    queries: ['intitle:chicken wrap', 'intitle:crepe chicken', 'intitle:galette'],
  },
};

const BAD = /(logo|diagram|chart|map|flag|menu|poster|cover|book|pdf|svg|icon|person|woman|man|people|festival|selfie|crowd|wedding|bento|cartoon|toy|clay|collage|grid|191\d|190\d|cookery|guide|church|house|store|shop|facade|street|market|factory|processing|starch|hand|machine)/i;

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
      bits += pixels[y * 9 + x] > pixels[y * 9 + x + 1] ? '1' : '0';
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
    headers: { 'User-Agent': 'DietaSelvagemRecipeCurator/1.0' },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getCommonsExactFiles(files: string[]): Promise<{ url: string; title: string }[]> {
  try {
    const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(files.join('|'))}&prop=imageinfo&iiprop=url|size&iiurlwidth=900&format=json`;
    const info = await fetchJson(infoUrl);
    const out: { url: string; title: string }[] = [];
    for (const page of Object.values(info?.query?.pages || {}) as any[]) {
      const ii = page?.imageinfo?.[0];
      if (!ii?.thumburl && !ii?.url) continue;
      if ((ii.width || 0) < 420 || (ii.height || 0) < 300) continue;
      out.push({ url: ii.thumburl || ii.url, title: page.title });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchCommonsClean(query: string): Promise<{ url: string; title: string }[]> {
  try {
    await new Promise((r) => setTimeout(r, 180));
    const url = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=6&srlimit=15&format=json`;
    const data = await fetchJson(url);
    const titles: string[] = (data?.query?.search || [])
      .map((x: any) => x.title)
      .filter((t: string) => /\.(jpe?g|png|webp)$/i.test(t) && !BAD.test(t));
    if (titles.length === 0) return [];
    return getCommonsExactFiles(titles);
  } catch {
    return [];
  }
}

async function searchOpenverseClean(query: string): Promise<{ url: string; title: string }[]> {
  try {
    await new Promise((r) => setTimeout(r, 250));
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=20&filter_dead=true&mature=false&aspect_ratio=wide,square`;
    const data = await fetchJson(url);
    const out: { url: string; title: string }[] = [];
    for (const item of data?.results || []) {
      const imgUrl: string = item.url || '';
      const title: string = item.title || '';
      if (!imgUrl || /\.(svg|gif|tif|bmp)(\?|$)/i.test(imgUrl)) continue;
      if (BAD.test(title) || BAD.test(imgUrl)) continue;
      if (/^(IMG|DSC|P\d|IP\d|Photo|Untitled)/i.test(title.trim())) continue;
      const w = Number(item.width || 0);
      const h = Number(item.height || 0);
      if (w && h && (w < 500 || h < 360 || w / h < 0.72 || w / h > 2.0)) continue;
      out.push({ url: imgUrl, title });
    }
    return out;
  } catch {
    return [];
  }
}

async function downloadAndValidateColorPhoto(url: string, outPath: string): Promise<{ ok: boolean; dhash?: string }> {
  const tmpFile = path.join(TMP_DIR, `f11_${crypto.createHash('md5').update(url).digest('hex')}.img`);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'DietaSelvagemRecipeCurator/1.0' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { ok: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.startsWith('image/') || ct.includes('svg')) return { ok: false };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 15000) return { ok: false };
    fs.writeFileSync(tmpFile, buf);

    const ident = execFileSync('identify', ['-format', '%w %h', `${tmpFile}[0]`], { timeout: 8000 }).toString().trim();
    const [w, h] = ident.split(' ').map(Number);
    if (!w || !h || w < 420 || h < 300 || w / h < 0.7 || w / h > 2.1) return { ok: false };

    execFileSync(
      'convert',
      [`${tmpFile}[0]`, '-auto-orient', '-resize', '800x600^', '-gravity', 'center', '-extent', '800x600', '-modulate', '101,106,100', '-strip', '-quality', '88', outPath],
      { timeout: 10000 }
    );

    // Reject grayscale/B&W archival photos using HSL saturation channel mean
    const satStr = execFileSync('convert', [outPath, '-colorspace', 'HSL', '-channel', 'G', '-separate', '-format', '%[fx:mean]', 'info:']).toString().trim();
    const meanSat = parseFloat(satStr);
    if (!Number.isFinite(meanSat) || meanSat < 0.14) {
      return { ok: false };
    }

    return { ok: true, dhash: computeDHash(outPath) };
  } catch {
    return { ok: false };
  }
}

async function main() {
  const manifestPath = path.join(CACHE_DIR, 'recipe_photo_manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const usedUrls = new Set<string>();
  const usedDHashes: string[] = [];
  for (const r of RECIPES_120) {
    if (EXACT_FIXES[r.id]) continue;
    if (manifest[r.id]?.url) usedUrls.add(manifest[r.id].url);
    usedDHashes.push(computeDHash(path.join(OUT_DIR, `${r.id}.jpg`)));
  }

  for (const [id, spec] of Object.entries(EXACT_FIXES)) {
    const outPath = path.join(OUT_DIR, `${id}.jpg`);
    const cands: { url: string; title: string; source: string }[] = [];

    const exact = await getCommonsExactFiles(spec.exactFiles);
    for (const e of exact) cands.push({ ...e, source: 'commons-exact' });

    for (const q of spec.queries) {
      const cm = await searchCommonsClean(q);
      for (const c of cm) cands.push({ ...c, source: 'commons' });
      const cleanQ = q.replace(/intitle:/g, '').replace(/"/g, '').trim();
      const ov = await searchOpenverseClean(cleanQ);
      for (const o of ov) cands.push({ ...o, source: 'openverse' });
    }

    let ok = false;
    for (const c of cands) {
      if (usedUrls.has(c.url)) continue;
      const res = await downloadAndValidateColorPhoto(c.url, outPath);
      if (!res.ok || !res.dhash) continue;
      if (usedDHashes.some((p) => hammingDistance(res.dhash!, p) <= 6)) continue;
      usedUrls.add(c.url);
      usedDHashes.push(res.dhash);
      manifest[id] = { source: c.source, title: c.title, url: c.url };
      console.log(`[CLEAN] ${id} -> [${c.source}] ${c.title.slice(0, 65)}`);
      ok = true;
      break;
    }
    if (!ok) throw new Error(`Could not replace ${id}`);
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  for (const cat of ['cafe', 'lanche']) {
    const files = fs.readdirSync(OUT_DIR).filter((f) => f.startsWith(`rec_${cat}_`) && f.endsWith('.jpg')).sort().map((f) => path.join(OUT_DIR, f));
    execFileSync('montage', [...files, '-tile', '5x6', '-geometry', '260x195+4+4', '-background', '#101812', path.resolve(process.cwd(), `.playwright-cli/sheet_v3_${cat}.jpg`)]);
  }
  console.log('Rebuilt sheet_v3_cafe.jpg & sheet_v3_lanche.jpg');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
