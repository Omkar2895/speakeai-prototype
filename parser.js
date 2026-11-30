/*
 * SpeakeAI parser: understands how Indian shopkeepers actually say dues.
 * Works on Hindi (Devanagari), Hinglish (Latin letters) and English.
 * No network, no keys. Runs in the browser and in Node (for tests).
 *
 * parse("Mishra ji ka dedh sau likh lo, Shanivaar tak dega", now)
 *   -> { intent: 'add', name: 'Mishra ji', amount: 150, due: '2026-12-05', ... }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SpeakeParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- number words 1..99 (Latin spellings vary a lot, so list common variants) ----------
  const ROMAN = [
    'ek', 'do', 'teen/tin', 'char/chaar', 'paanch/panch/paach', 'chhe/chhah/chhey/che', 'saat/sat', 'aath/ath/aat', 'nau/nao', 'das',
    'gyarah/gyaarah/gyara/igyarah', 'barah/baarah/bara', 'terah/tera', 'chaudah/chaudha', 'pandrah/pandra', 'solah/sola', 'satrah/satra', 'atharah/athara', 'unnis/unnees', 'bees/bis',
    'ikkis/ikkees', 'baais/bais/baees', 'teis/taeis/tayis', 'chaubis/chaubees', 'pachchis/pachis/pacchis/pachees', 'chhabbis/chabbis', 'sattais/sataees', 'atthais/athais', 'untis/untees', 'tees/tis',
    'iktis/ikattis/ikatis', 'battis/battees', 'taintis/tentis', 'chauntis/chautis', 'paintis/pentis', 'chhattis/chattis', 'saintis/sentis', 'adtis/artis/adatis', 'untalis/unchalis', 'chalis/chaalis',
    'iktalis/iktaalis', 'bayalis/byalis', 'taintalis/tentalis', 'chauvalis/chavalis/chauwalis', 'paintalis/pentalis', 'chhiyalis/chiyalis', 'saintalis/sentalis', 'adtalis/artalis', 'unchas/unanchas', 'pachas/pachaas',
    'ikyavan/ikyawan', 'bavan/baavan/bawan', 'tirpan/tirpun', 'chauvan/chauwan/chavan', 'pachpan/pachchpan', 'chhappan/chappan', 'sattavan/sattawan', 'atthavan/athavan/atthawan', 'unsath/unasath', 'saath/sath/saadh',
    'iksath/iksaath', 'basath/baasath', 'tirsath/tirasath', 'chausath/chaunsath', 'painsath/pensath', 'chhiyasath/chiyasath', 'sadsath/sarsath', 'adsath/arsath', 'unhattar/unhatar', 'sattar/satar',
    'ikhattar/ikhatar', 'bahattar/bahatar', 'tihattar/tihatar', 'chauhattar/chauhatar', 'pachhattar/pachattar/pachhatar', 'chhihattar/chihattar', 'satattar/satahtar', 'athattar/athahtar', 'unasi/unyasi', 'assi/aassi',
    'ikyasi', 'bayasi/byasi', 'tirasi/tiyasi', 'chaurasi', 'pachasi/pachaasi', 'chhiyasi/chiyasi', 'sattasi/satasi', 'atthasi/athasi', 'navasi/nawasi', 'nabbe',
    'ikyanve/ikyanabe', 'baanve/banve', 'tiranve/tiranabe', 'chauranve', 'panchanve/panchanbe', 'chhiyanve/chiyanve', 'sattanve/satanve', 'atthanve/athanve', 'ninyanve/ninanve/ninnanve'
  ];
  const DEVA = [
    'एक', 'दो', 'तीन', 'चार', 'पांच/पाँच/पाच', 'छह/छः/छे/छै', 'सात', 'आठ', 'नौ', 'दस',
    'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह/पन्द्रह/पंदरह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
    'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस/अठाईस', 'उनतीस', 'तीस',
    'इकतीस', 'बत्तीस', 'तैंतीस/तेंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
    'इकतालीस', 'बयालीस', 'तैंतालीस', 'चौवालीस/चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
    'इक्यावन', 'बावन', 'तिरपन/तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन/अठावन', 'उनसठ', 'साठ',
    'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
    'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी/उन्यासी', 'अस्सी',
    'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी/अठासी', 'नवासी', 'नब्बे',
    'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पंचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे/अठानवे', 'निन्यानवे'
  ];
  const ENGLISH = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
    thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
  };

  // Normalise a token so spelling variants meet: Latin (aa->a, ee->i, chh->ch, doubled letters) and
  // Devanagari (nukta and chandrabindu variations).
  function norm(token) {
    let s = String(token).normalize('NFD').replace(/़/g, '').replace(/ँ/g, 'ं').normalize('NFC').toLowerCase();
    if (/[a-z]/.test(s)) {
      s = s.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/ii/g, 'i').replace(/oo/g, 'u').replace(/chh/g, 'ch').replace(/([a-z])\1/g, '$1');
    }
    return s;
  }
  function setOf(list) { const s = new Set(); list.split(/\s+/).forEach(w => w && s.add(norm(w))); return s; }
  function mapOf(obj) { const m = {}; for (const k in obj) obj[k].split('/').forEach(w => { m[norm(w)] = Number(k); }); return m; }

  const NUM = {};
  ROMAN.forEach((v, i) => v.split('/').forEach(w => { NUM[norm(w)] = i + 1; }));
  DEVA.forEach((v, i) => v.split('/').forEach(w => { NUM[norm(w)] = i + 1; }));
  Object.keys(ENGLISH).forEach(w => { NUM[w] = ENGLISH[w]; });

  const MULT = {};
  'sau/sao/hundred/सौ'.split('/').forEach(w => { MULT[norm(w)] = 100; });
  'hazar/hajar/hazaar/thousand/हजार/हज़ार/k'.split('/').forEach(w => { MULT[norm(w)] = 1000; });
  'lakh/lac/lacs/lakhs/लाख'.split('/').forEach(w => { MULT[norm(w)] = 100000; });
  const QUANT = {}; // dedh = 1.5, dhai = 2.5 as quantities
  'dedh/derh/डेढ़/डेढ'.split('/').forEach(w => { QUANT[norm(w)] = 1.5; });
  'dhai/dhaai/ढाई/अढ़ाई/अढाई'.split('/').forEach(w => { QUANT[norm(w)] = 2.5; });
  const MOD = {}; // sawa +0.25, sade +0.5, paune -0.25 (modify the next number)
  'sawa/sava/सवा'.split('/').forEach(w => { MOD[norm(w)] = 0.25; });
  'sade/sadhe/साढ़े/साढे'.split('/').forEach(w => { MOD[norm(w)] = 0.5; });
  'paune/paun/poune/पौने/पौन'.split('/').forEach(w => { MOD[norm(w)] = -0.25; });

  const WEEKDAY = mapOf({
    0: 'ravivar/raviwar/itvar/itwar/sunday/रविवार/इतवार',
    1: 'somvar/somwar/monday/सोमवार',
    2: 'mangalvar/mangalwar/tuesday/मंगलवार',
    3: 'budhvar/budhwar/wednesday/बुधवार',
    4: 'guruvar/guruwar/veervar/brihaspativar/thursday/गुरुवार/वीरवार/बृहस्पतिवार',
    5: 'shukravar/shukrawar/friday/शुक्रवार',
    6: 'shanivar/shaniwar/shanichar/saturday/शनिवार/शनिचर'
  });

  const CURRENCY = setOf('₹ rs rupaye rupay rupee rupees rupaya रुपये रुपए रुपया रू inr paise paisa पैसे');
  const PARTICLE = setOf('ka ki ke ko ne se का की के को ने से');
  const TITLE = setOf('ji saab sahab sahib bhaiya bhai bhabhi didi aunty uncle madam sir mam babu chacha जी साब साहब भैया भाई दीदी आंटी अंकल बाबू चाचा');
  const ADD_KW = setOf('likh likho likhna likhlo add udhaar udhar udhari liya liye lena lene khata khate jod jodo note लिख लिखो उधार उधारी लिया लिए जोड़ जोड़ो खाते खाता');
  const CREDIT_KW = setOf('udhaar udhar udhari liya liye उधार उधारी लिया लिए');
  const PAY_KW = setOf('diya diye jama wapas vapas chukaya chuka paid mila mile received दिया दिए जमा वापस चुकाया चुका मिला मिले');
  const BAL_KW = setOf('kitna kitne kitni baaki baki bacha bakaya balance hisaab hisab batao bataiye total कितना कितने कितनी बाकी बचा बकाया हिसाब बताओ बताइए कुल');
  const FILLER = setOf('lo do de kar karo hai hain tha dega degi denge dunga dungi deta dena tak aaj abhi please plz mujhe mera meri mere aap bhi aur to toh na sunao bolo kya din mein me baad hafte hafta mahine mahina agle लो दो दे कर करो है हैं था देगा देगी देंगे दूंगा तक आज अभी मुझे मेरा मेरी मेरे आप भी और तो ना सुनाओ बोलो क्या दिन में बाद हफ्ते महीने अगले');
  const YES = setOf('haan han ha hanji haanji ji theek thik sahi yes yeah ok okay correct right हाँ हां हा जी ठीक सही ओके');
  const NO = setOf('nahi nahin na no galat ruko cancel नहीं नही ना गलत रुको');
  const DAYWORD = setOf('din दिन');
  const AAJ = setOf('aaj आज'), KAL = setOf('kal कल'), PARSO = setOf('parso parson परसों परसो');

  const DOW_ROMAN = ['Ravivar', 'Somvar', 'Mangalvar', 'Budhvar', 'Guruvar', 'Shukravar', 'Shanivar'];
  const DOW_DEVA = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
  const MON_ROMAN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MON_DEVA = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  const DEVA_FIRST = DEVA.map(v => v.split('/')[0]);

  // ---------- helpers ----------
  function tokenize(text) {
    let s = String(text || '').replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d)));
    s = s.replace(/(\d)[,٬](?=\d{2,3}\b)/g, '$1');
    s = s.replace(/₹/g, ' ₹ ').replace(/[।,.?!;:"'()\[\]]/g, ' ');
    return s.split(/\s+/).filter(Boolean).map(raw => ({ raw, key: norm(raw) }));
  }
  const isDigits = k => /^\d+(\.\d+)?$/.test(k);
  const isNumberish = k => isDigits(k) || k in NUM || k in MULT || k in QUANT || k in MOD;

  // Find runs of number tokens, e.g. [dedh sau] or [do hazaar paanch sau].
  function findRuns(tokens) {
    const runs = [];
    let i = 0;
    while (i < tokens.length) {
      if (!isNumberish(tokens[i].key)) { i++; continue; }
      let j = i;
      while (j < tokens.length && isNumberish(tokens[j].key)) j++;
      const nextKey = j < tokens.length ? tokens[j].key : '';
      // A lone "do" is usually the verb in "likh do", not the number two.
      const lone = j - i === 1 && tokens[i].key === norm('do') || (j - i === 1 && tokens[i].key === norm('दो'));
      if (!(lone && !CURRENCY.has(nextKey))) runs.push({ start: i, end: j, next: nextKey });
      i = j;
    }
    return runs;
  }

  function runValue(tokens, run) {
    let total = 0, current = 0, mod = 0;
    for (let i = run.start; i < run.end; i++) {
      const k = tokens[i].key;
      const nextK = i + 1 < run.end ? tokens[i + 1].key : '';
      if (isDigits(k)) { current += parseFloat(k) + mod; mod = 0; }
      else if (k in NUM) { current += NUM[k] + mod; mod = 0; }
      else if (k in QUANT) { current += QUANT[k]; }
      else if (k in MOD) {
        if (isDigits(nextK) || nextK in NUM) mod = MOD[k];
        else current += (MOD[k] < 0 ? 0.75 : 1 + MOD[k]);
      } else if (k in MULT) {
        const m = MULT[k];
        if (m === 100) current = (current || 1) * 100;
        else { total += (current || 1) * m; current = 0; }
      }
    }
    return Math.round(total + current);
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { const x = startOfDay(d); x.setDate(x.getDate() + n); return x; }

  function findDue(tokens, runs, now) {
    const today = startOfDay(now);
    for (let i = 0; i < tokens.length; i++) {
      const k = tokens[i].key;
      if (k in WEEKDAY) {
        let diff = (WEEKDAY[k] - today.getDay() + 7) % 7;
        if (diff === 0) diff = 7;
        return isoDate(addDays(today, diff));
      }
      if (AAJ.has(k) && tokens.some(t => t.key === norm('tak') || t.key === norm('तक'))) return isoDate(today);
      if (KAL.has(k)) return isoDate(addDays(today, 1));
      if (PARSO.has(k)) return isoDate(addDays(today, 2));
    }
    for (const run of runs) {
      if (DAYWORD.has(run.next)) return isoDate(addDays(today, runValue(tokens, run)));
      if (run.next === norm('hafte') || run.next === norm('hafta') || run.next === norm('हफ्ते')) return isoDate(addDays(today, 7 * runValue(tokens, run)));
    }
    const keys = tokens.map(t => t.key);
    if ((keys.includes('agle') || keys.includes(norm('अगले'))) && (keys.includes('hafte') || keys.includes('hafta') || keys.includes(norm('हफ्ते')))) return isoDate(addDays(today, 7));
    if (keys.some(k => k === 'mahine' || k === 'mahina' || k === norm('महीने')) && keys.some(k => ['end', 'ant', 'akhir', 'tak', norm('अंत'), norm('तक')].includes(k))) {
      return isoDate(new Date(today.getFullYear(), today.getMonth() + 1, 0));
    }
    return null;
  }

  function displayName(tokens) {
    return tokens.map(t => {
      if (/[a-zA-Z]/.test(t.raw)) {
        const lower = t.raw.toLowerCase();
        return TITLE.has(t.key) ? lower : lower.charAt(0).toUpperCase() + lower.slice(1);
      }
      return t.raw;
    }).join(' ');
  }

  function findName(tokens, runs) {
    const skip = new Set();
    runs.forEach(r => { for (let i = r.start; i < r.end; i++) skip.add(i); });
    const usable = tokens.map((t, i) => {
      const k = t.key;
      const bad = skip.has(i) || k in WEEKDAY || CURRENCY.has(k) || ADD_KW.has(k) || PAY_KW.has(k) || BAL_KW.has(k) || FILLER.has(k) || AAJ.has(k) || KAL.has(k) || PARSO.has(k);
      return bad ? null : t;
    });
    let cut = tokens.findIndex(t => PARTICLE.has(t.key));
    let pool;
    if (cut > 0) pool = usable.slice(0, cut).filter(Boolean);
    else pool = usable.filter(t => t && !PARTICLE.has(t.key));
    if (!pool.length) pool = usable.filter(t => t && !PARTICLE.has(t.key));
    return displayName(pool.slice(-3));
  }

  function parse(text, now) {
    now = now || new Date();
    const tokens = tokenize(text);
    const keys = tokens.map(t => t.key);
    const runs = findRuns(tokens);
    const amountRun = runs.find(r => !DAYWORD.has(r.next) && r.next !== norm('hafte') && r.next !== norm('hafta'));
    const amount = amountRun ? runValue(tokens, amountRun) : 0;
    const has = set => keys.some(k => set.has(k));
    const result = { intent: 'unknown', name: '', amount: amount || 0, due: null, raw: String(text || '') };
    if (!tokens.length) return result;

    result.name = findName(tokens, runs);
    result.due = findDue(tokens, runs, now);

    if (has(BAL_KW) && !amount) result.intent = 'balance';
    else if (amount && has(PAY_KW) && !has(CREDIT_KW)) result.intent = 'pay';
    else if (amount) result.intent = 'add';
    return result;
  }

  const isYes = text => { const k = tokenize(text).map(t => t.key); return k.some(x => YES.has(x)) && !k.some(x => NO.has(x)); };
  const isNo = text => tokenize(text).some(t => NO.has(t.key));

  // ---------- speaking numbers and dates in Hindi ----------
  function hindiNumber(n) {
    n = Math.round(n);
    if (n === 0) return 'शून्य';
    if (n < 100) return DEVA_FIRST[n - 1];
    if (n < 1000) return DEVA_FIRST[Math.floor(n / 100) - 1] + ' सौ' + (n % 100 ? ' ' + hindiNumber(n % 100) : '');
    if (n < 100000) return hindiNumber(Math.floor(n / 1000)) + ' हज़ार' + (n % 1000 ? ' ' + hindiNumber(n % 1000) : '');
    return hindiNumber(Math.floor(n / 100000)) + ' लाख' + (n % 100000 ? ' ' + hindiNumber(n % 100000) : '');
  }

  function parseISO(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }

  function describeDue(iso, now) {
    if (!iso) return null;
    const today = startOfDay(now || new Date());
    const d = parseISO(iso);
    const diff = Math.round((d - today) / 86400000);
    if (diff === 0) return { roman: 'aaj', deva: 'आज', diff };
    if (diff === 1) return { roman: 'kal', deva: 'कल', diff };
    if (diff >= 2 && diff <= 6) return { roman: DOW_ROMAN[d.getDay()], deva: DOW_DEVA[d.getDay()], diff };
    return { roman: d.getDate() + ' ' + MON_ROMAN[d.getMonth()], deva: d.getDate() + ' ' + MON_DEVA[d.getMonth()], diff };
  }

  // ---------- name matching ----------
  function baseName(name) {
    return tokenize(name).filter(t => !TITLE.has(t.key)).map(t => t.key).join('');
  }
  function editDistance(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) => [i].concat(new Array(n).fill(0)));
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return dp[m][n];
  }

  return { parse, isYes, isNo, hindiNumber, describeDue, baseName, editDistance, isoDate, tokenize, norm };
});
