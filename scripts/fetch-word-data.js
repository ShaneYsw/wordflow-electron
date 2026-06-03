/**
 * WordFlow - Pre-fetch Word Data from Youdao API
 *
 * Reads raw word list(s) from data/*.json, fetches full details
 * (definition, phonetic, part of speech, example sentence) from
 * Youdao Dictionary API, then writes the enriched data back.
 *
 * Usage: node scripts/fetch-word-data.js [wordlist-id]
 *   - wordlist-id: optional, e.g. "cet4". If omitted, processes all JSON files.
 *
 * Examples:
 *   node scripts/fetch-word-data.js          # all word lists
 *   node scripts/fetch-word-data.js cet4     # only cet4
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

// ---------------------------------------------------------------------------
// Youdao API
// ---------------------------------------------------------------------------

function fetchWord(word) {
  return new Promise((resolve) => {
    const url = 'http://dict.youdao.com/jsonapi?jsonversion=2&client=mobile&q=' + encodeURIComponent(word);
    http.get(url, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const d = JSON.parse(data);
          let def = '', phone = '', pos = '', example = '';

          if (d.ec?.word?.[0]) {
            const ew = d.ec.word[0];
            phone = ew.usphone || ew.ukphone || '';
            if (ew.trs) {
              const parts = [];
              for (const t of ew.trs) {
                if (t.tr?.[0]?.l?.i) {
                  const text = t.tr[0].l.i.join('; ');
                  parts.push(text);
                  if (!pos) { const m = text.match(/^([a-z]+)\./); if (m) pos = m[0]; }
                }
              }
              def = parts.join('；');
            }
          }

          if (!phone && d.simple?.word?.[0]) {
            phone = d.simple.word[0].usphone || d.simple.word[0].ukphone || '';
          }

          if (d.blng_sents_part?.['sentence-pair']) {
            const pair = d.blng_sents_part['sentence-pair'][0];
            if (pair) example = (pair['sentence-eng'] || '').replace(/<\/?b>/g, '');
          }

          if (!def) def = word;
          resolve({ word, def, phone, pos, example });
        } catch {
          resolve({ word, def: word, phone: '', pos: '', example: '' });
        }
      });
    }).on('error', () => resolve({ word, def: word, phone: '', pos: '', example: '' }));
  });
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function processFile(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const words = raw.words;

  // If already enriched (word is object with .def), skip
  if (words.length > 0 && typeof words[0] === 'object' && words[0].def) {
    console.log(`  [SKIP] ${raw.id}: already enriched (${words.length} words)`);
    return;
  }

  console.log(`  Processing ${raw.id}: ${words.length} words...`);
  const enriched = [];
  let done = 0;

  for (const word of words) {
    const w = typeof word === 'string' ? word : word.word;
    const result = await fetchWord(w);
    enriched.push(result);
    done++;
    if (done % 50 === 0 || done === words.length) {
      process.stdout.write(`\r    ${done}/${words.length} (${Math.round(done / words.length * 100)}%)`);
    }
    // 200ms delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 200));
  }

  // Write enriched data back
  const output = {
    id: raw.id,
    name: raw.name,
    desc: raw.desc || '',
    words: enriched
  };

  // Write to enriched file first, then copy over if successful
  const enrichedPath = filePath.replace('.json', '.enriched.json');
  fs.writeFileSync(enrichedPath, JSON.stringify(output, null, 2), 'utf8');
  // Replace original
  fs.renameSync(enrichedPath, filePath);

  console.log(`\n  [DONE] ${raw.id}: ${enriched.length} words saved to ${path.basename(filePath)}`);
}

async function main() {
  const targetId = process.argv[2];
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json') && !f.includes('.enriched'));

  if (targetId) {
    const file = files.find(f => f.startsWith(targetId));
    if (!file) { console.error(`Word list "${targetId}" not found in ${DATA_DIR}`); process.exit(1); }
    await processFile(path.join(DATA_DIR, file));
  } else {
    for (const file of files) {
      await processFile(path.join(DATA_DIR, file));
    }
  }

  console.log('\nAll done!');
}

main().catch(e => { console.error(e); process.exit(1); });
