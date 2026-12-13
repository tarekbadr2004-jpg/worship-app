const sb = supabase.createClient(CFG.URL, CFG.KEY);
const root = document.getElementById('app');
const PRAYERS = [['fajr','الفجر'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
const POPTS = [['takbir','تكبيرة الإحرام'],['ontime','في وقتها'],['qada','قضاء'],['missed','فاتتني']];
const WIRD = [['1','صفحة'],['2','صفحتان'],['rub3','ربع حزب'],['3','٣ صفحات'],['4','٤ صفحات'],['5','٥ صفحات'],['nusf','نصف حزب'],['6','٦ صفحات'],['7','٧ صفحات'],['8','٨ صفحات'],['9','٩ صفحات'],['hizb','حزب (١٠ صفحات)'],['hizb15','حزب ونصف'],['juz','جزء (٢٠ صفحة)'],['juz1h','جزء ونصف'],['juz2','جزءان'],['juz2h','جزءان ونصف'],['juz3','٣ أجزاء'],['juz4','٤ أجزاء'],['juz5','٥ أجزاء'],['juz10','١٠ أجزاء'],['half','نصف ختمة (١٥ جزء)'],['khatma','ختمة كاملة'],['other','غير ذلك (اكتب بنفسك)']];
const wirdLabel = d => d.wird === 'other' ? (d.wirdText || 'غير ذلك') : ((WIRD.find(w => w[0] === d.wird) || [])[1] || '');
const COUNTERS = [['istighfar','ألف استغفار','أستغفر الله العظيم وأتوب إليه'],['salawat','ألف صلاة على النبي ﷺ','اللهم صلِّ وسلم على نبينا محمد'],['hawqala','ألف حوقلة','لا حول ولا قوة إلا بالله']];
const TARGET = 1000;
const SURAHS = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
const AYAHS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const dowOf = date => new Date(date + 'T12:00:00').getDay();
const isFast = date => { const w = dowOf(date); return w === 1 || w === 4; };
const totalOf = date => 12 + (isFast(date) ? 1 : 0);

let me = null, profile = null, partner = null, code = '', tab = 'me', banner = '', err = '', cache = { me: {}, partner: {} }, ready = false, viewDay = null, showCal = false, calMonth = null, loadedMonths = new Set(), chan = null, timer = null;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const arNum = n => n.toLocaleString('ar-EG');
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date());
const vd = () => viewDay || today();
const empty = () => ({ prayers: { fajr: '', dhuhr: '', asr: '', maghrib: '', isha: '' }, sabah: false, masaa: false, qiyam: false, siyam: false, wird: '', wirdText: '', quran: { surah: '', ayah: '' }, counters: { istighfar: 0, salawat: 0, hawqala: 0 } });
function norm(d) { const e = empty(); if (!d) return e; return { ...e, ...d, prayers: { ...e.prayers, ...(d.prayers || {}) }, counters: { ...e.counters, ...(d.counters || {}) }, quran: { ...e.quran, ...(d.quran || {}) } }; }
const done = (d, k) => k.startsWith('p:') ? d.prayers[k.slice(2)] !== '' : k.startsWith('c:') ? d.counters[k.slice(2)] >= TARGET : k === 'wird' ? d.wird !== '' : !!d[k];
function progress(d, date) {
  let n = PRAYERS.filter(p => done(d, 'p:' + p[0])).length;
  n += ['sabah', 'masaa', 'qiyam'].filter(k => d[k]).length + (d.wird !== '' ? 1 : 0) + (isFast(date) && d.siyam ? 1 : 0);
  return n + COUNTERS.filter(c => done(d, 'c:' + c[0])).length;
}

// ---------- theme ----------
const PRESETS = [['','أخضر افتراضي'],['#2b6cb0','أزرق'],['#7b4fb0','بنفسجي'],['#c05621','برتقالي'],['#b83280','وردي'],['#0e7490','تركوازي'],['#8c2f39','عنابي']];
const themeGet = () => { try { return JSON.parse(localStorage.getItem('w-theme') || '{}'); } catch (e) { return {}; } };
const themeSet = (t) => { localStorage.setItem('w-theme', JSON.stringify(t)); applyTheme(); render(); };
function applyTheme() {
  const t = themeGet(), r = document.documentElement;
  if (t.mode) r.setAttribute('data-mode', t.mode); else r.removeAttribute('data-mode');
  if (t.accent) r.style.setProperty('--teal', t.accent); else r.style.removeProperty('--teal');
}
applyTheme();
function themeBox() {
  const t = themeGet(), box = el('div', 'counter');
  box.appendChild(el('p', 'muted', '🎨 شكل الجدول — بيتحفظ على جهازك'));
  const mkRow = (label) => { const p = el('p', 'muted', label); p.style.margin = '6px 0 2px'; box.appendChild(p); return el('div', 'chips'); };
  const mc = mkRow('الوضع:');
  [['', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']].forEach(m => { const b = el('button', 'chip' + ((t.mode || '') === m[0] ? ' on' : ''), m[1]); b.onclick = () => themeSet({ ...themeGet(), mode: m[0] }); mc.appendChild(b); });
  box.appendChild(mc);
  const sc = mkRow('اللون الأساسي:');
  PRESETS.forEach(p => { const b = el('button', 'sw' + (t.accent === p[0] ? ' on' : '')); b.style.background = p[0] || '#1f7a67'; b.title = p[1]; b.onclick = () => themeSet({ ...themeGet(), accent: p[0] }); sc.appendChild(b); });
  const cst = el('button', 'sw cst' + (t.accent && !PRESETS.some(p => p[0] === t.accent) ? ' on' : '')); cst.title = 'لون مخصص';
  const cp = el('input'); cp.type = 'color'; cp.value = t.accent || '#1f7a67'; cp.title = 'اختار لونك';
  cp.onchange = () => themeSet({ ...themeGet(), accent: cp.value });
  cst.onclick = () => cp.click();
  sc.append(cst, cp); box.appendChild(sc);
  return box;
}

// ---------- data ----------
const dirtyPrefix = () => 'w-dirty-' + me.id + '-';
async function flush() {
  if (!me) return;
  for (const key of Object.keys(localStorage).filter(k => k.startsWith(dirtyPrefix()))) {
    const raw = localStorage.getItem(key), day = key.slice(dirtyPrefix().length);
    const { error } = await sb.from('entries').upsert({ user_id: me.id, day, data: JSON.parse(raw), updated_at: new Date().toISOString() });
    if (!error && localStorage.getItem(key) === raw) localStorage.removeItem(key);
  }
}
function saveMine(date) {
  localStorage.setItem(dirtyPrefix() + date, JSON.stringify(cache.me[date]));
  clearTimeout(timer); timer = setTimeout(() => flush().catch(() => {}), 500);
}
window.addEventListener('online', () => flush().catch(() => {}));
async function loadRange(from, to) {
  const { data } = await sb.from('entries').select('user_id,day,data').gte('day', from).lte('day', to);
  (data || []).forEach(r => { (r.user_id === me.id ? cache.me : cache.partner)[r.day] = norm(r.data); });
  Object.keys(localStorage).filter(k => k.startsWith(dirtyPrefix())).forEach(k => { try { cache.me[k.slice(dirtyPrefix().length)] = norm(JSON.parse(localStorage.getItem(k))); } catch (e) {} });
}
async function loadDays() {
  await flush().catch(() => {});
  const t = new Date();
  await loadRange(ymd(new Date(t.getFullYear(), t.getMonth() - 2, 1)), today());
  for (let i = 0; i < 3; i++) { const d = new Date(t.getFullYear(), t.getMonth() - i, 1); loadedMonths.add(d.getFullYear() + '-' + d.getMonth()); }
  ready = true; render();
}
async function refresh() { await flush().catch(() => {}); await loadRange(today(), today()); render(); }
async function ensureMonth(y, m) {
  const k = y + '-' + m; if (loadedMonths.has(k)) return;
  await loadRange(ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0)));
  loadedMonths.add(k); render();
}
async function loadProfile() {
  const { data: ps } = await sb.from('profiles').select('id,name,couple_id');
  profile = (ps || []).find(p => p.id === me.id) || null;
  partner = (ps || []).find(p => p.id !== me.id) || null;
  code = '';
  if (profile && profile.couple_id) { const r = await sb.rpc('my_code'); code = r.data || ''; }
}
function subscribe() {
  if (chan) sb.removeChannel(chan);
  chan = sb.channel('w-' + me.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'entries' }, p => {
      const r = p.new; if (r && partner && r.user_id === partner.id) { cache.partner[r.day] = norm(r.data); render(); }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nudges', filter: 'to_user=eq.' + me.id }, p => showNudge(p.new))
    .subscribe();
}
function showNudge(n) {
  localStorage.setItem('w-seen-' + me.id, String(n.id));
  banner = '🔔 ' + ((partner && partner.name) || 'شريكك') + ' بتفكّرك: ' + n.item; render();
}
async function checkMissed() {
  const { data } = await sb.from('nudges').select('id,item,created_at').eq('to_user', me.id).order('id', { ascending: false }).limit(1);
  const n = data && data[0]; if (!n) return;
  if (n.id > Number(localStorage.getItem('w-seen-' + me.id) || 0) && Date.now() - new Date(n.created_at).getTime() < 12 * 3600e3) showNudge(n);
}
const nudgedRecently = label => Date.now() - Number(localStorage.getItem('w-n-' + label) || 0) < 10 * 60e3;
async function sendNudge(label) {
  const k = 'w-n-' + label, last = Number(localStorage.getItem(k) || 0);
  if (Date.now() - last < 10 * 60e3) { banner = 'اتبعت تذكير بنفس العبادة من شوية، استنى ١٠ دقايق'; return render(); }
  const { error } = await sb.from('nudges').insert({ from_user: me.id, to_user: partner.id, item: label });
  if (!error) localStorage.setItem(k, String(Date.now()));
  banner = error ? 'ما قدرتش أبعت التذكير' : 'اتبعت التذكير ✓'; render();
}

// ---------- push ----------
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function b64(s) { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); }
async function enablePush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { banner = 'المتصفح ده ما بيدعمش الإشعارات'; return render(); }
    if (await Notification.requestPermission() !== 'granted') { banner = 'الإشعارات مرفوضة من إعدادات الجهاز'; return render(); }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(CFG.VAPID) });
    const { error } = await sb.from('push_subs').upsert({ endpoint: sub.endpoint, user_id: me.id, sub: sub.toJSON() });
    banner = error ? 'ما قدرتش أحفظ الإشعارات' : 'اتفعّلت الإشعارات ✓';
  } catch (e) { banner = 'ما اشتغلتش الإشعارات على الجهاز ده، هتوصلك جوه التطبيق'; }
  render();
}

// ---------- views ----------
function authView() {
  let signup = false;
  const draw = () => {
    root.innerHTML = '';
    const nm = el('input'); nm.placeholder = 'اسمك (مثلاً: طارق)';
    const em = el('input'); em.type = 'email'; em.placeholder = 'الإيميل'; em.autocomplete = 'email';
    const pw = el('input'); pw.type = 'password'; pw.placeholder = 'كلمة السر (٦ حروف على الأقل)';
    const go = el('button', 'btn pri', signup ? 'إنشاء حساب' : 'دخول'); go.style.width = '100%';
    const sw = el('button', 'btn', signup ? 'عندي حساب' : 'حساب جديد'); sw.style.marginTop = '10px';
    const e = el('div', 'err', err);
    go.onclick = async () => {
      err = ''; go.disabled = true;
      const r = signup ? await sb.auth.signUp({ email: em.value.trim(), password: pw.value, options: { data: { name: nm.value.trim() } } })
        : await sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value });
      go.disabled = false;
      if (r.error) { err = r.error.message; draw(); } else if (signup && !r.data.session) { err = 'اتبعتلك إيميل تأكيد. أو اقفل "Confirm email" من Supabase.'; draw(); }
    };
    sw.onclick = () => { signup = !signup; err = ''; draw(); };
    root.append(el('h1', '', 'جدول عباداتي اليومية'), el('p', 'muted', 'سجّل دخولك عشان الجدولين يتربطوا.'));
    if (signup) root.appendChild(nm);
    root.append(em, pw, e, go, sw);
  };
  draw();
}
function pairView() {
  root.innerHTML = '';
  root.append(el('h1', '', 'ربط الجدولين'), el('p', 'muted', 'واحد فيكم يعمل كود، والتاني يدخله.'));
  const mk = el('button', 'btn pri', 'أعمل كود جديد'); mk.style.width = '100%';
  mk.onclick = async () => { const r = await sb.rpc('create_couple'); if (r.error) { err = r.error.message; return pairView(); } await start(); };
  const inp = el('input'); inp.placeholder = 'اكتب كود الشريك'; inp.style.direction = 'ltr'; inp.style.textTransform = 'uppercase';
  const jn = el('button', 'btn', 'ادخل بالكود'); jn.style.width = '100%';
  jn.onclick = async () => { const r = await sb.rpc('join_couple', { c: inp.value }); if (r.error) { err = 'الكود غلط أو مكتمل'; return pairView(); } await start(); };
  root.append(mk, el('h2', '', 'أو'), inp, jn, el('div', 'err', err), outBtn());
}
const outBtn = () => { const b = el('button', 'btn', 'تسجيل خروج'); b.style.marginTop = '24px'; b.onclick = () => sb.auth.signOut(); return b; };

const stopText = q => 'سورة ' + SURAHS[Number(q.surah) - 1] + (q.ayah ? ' آية ' + arNum(Number(q.ayah)) : '');
function lastStop(date) {
  const ks = Object.keys(cache.me).filter(k => k < date && cache.me[k].quran && cache.me[k].quran.surah).sort();
  return ks.length ? cache.me[ks[ks.length - 1]].quran : null;
}

function dayView(p, d, editable, date) {
  const col = el('div'), isToday = date === today(), total = totalOf(date);
  const n = progress(d, date), tk = PRAYERS.filter(x => d.prayers[x[0]] === 'takbir').length;
  const bar = el('div', 'progress'), f = el('div', 'bar'); f.style.width = Math.round(n / total * 100) + '%'; bar.appendChild(f);
  col.append(bar, el('p', 'muted', (n === total ? 'ما شاء الله، اليوم كامل.' : 'أنجز ' + arNum(n) + ' من ' + arNum(total) + (isToday ? ' النهارده.' : ' في اليوم ده.')) + (tk ? ' تكبيرة الإحرام: ' + arNum(tk) + ' من ٥.' : '')));
  const mut = fn => { const x = norm(cache.me[date]); fn(x); cache.me[date] = x; saveMine(date); render(); };
  const title = (text, key, cls) => {
    const t = el('div', cls || 'rt'); t.appendChild(el('span', '', text));
    if (!editable && partner && isToday) { const b = el('button', 'bell' + (nudgedRecently(text) ? ' sent' : ''), '🔔'); b.setAttribute('aria-label', 'ذكّر بـ ' + text); b.onclick = () => sendNudge(text); t.appendChild(b); }
    return t;
  };
  const chips = (text, key, opts, get, set, cls) => {
    const r = el('div', 'row'), c = el('div', 'chips');
    opts.forEach(o => { const b = el('button', 'chip ' + (cls || o[0]) + (get() === o[0] ? ' on' : ''), o[1]); b.disabled = !editable; b.onclick = () => mut(x => set(x, get() === o[0] ? '' : o[0])); c.appendChild(b); });
    r.append(title(text, key), c); col.appendChild(r);
  };
  const check = (text, key, read) => {
    const r = el('div', 'row'), ln = el('div', 'line'), b = el('button', 'btn' + (d[key] ? ' pri' : ''), d[key] ? 'تم ✓' : 'لسه'); b.disabled = !editable;
    b.onclick = () => mut(x => { x[key] = !x[key]; }); ln.appendChild(b);
    if (read && editable) { const rb = el('button', 'btn', '📖 اقرأ الأذكار'); rb.onclick = () => showAdhkar(key, date); ln.appendChild(rb); }
    r.append(title(text, key), ln); col.appendChild(r);
  };
  const wirdRow = () => {
    const r = el('div', 'row');
    r.appendChild(title('ورد القرآن النهارده'.replace('النهارده', isToday ? 'النهارده' : 'في اليوم ده'), 'wird'));
    if (editable) {
      const sel = el('select'); sel.setAttribute('aria-label', 'كام قريت');
      const o0 = el('option', '', 'خلصت قد إيه؟'); o0.value = ''; sel.appendChild(o0);
      WIRD.forEach(w => { const o = el('option', '', w[1]); o.value = w[0]; if (d.wird === w[0]) o.selected = true; sel.appendChild(o); });
      sel.onchange = () => mut(x => { x.wird = sel.value; if (sel.value !== 'other') x.wirdText = ''; });
      r.appendChild(sel);
      if (d.wird === 'other') {
        const t = el('input'); t.type = 'text'; t.placeholder = 'مثلاً: ٣ أجزاء وربع'; t.value = d.wirdText || '';
        t.onchange = () => mut(x => { x.wirdText = t.value.trim(); }); r.appendChild(t);
      }
    } else r.appendChild(el('div', 'muted', d.wird ? 'قرأ: ' + wirdLabel(d) : 'لسه ما سجّلش'));
    col.appendChild(r);
  };
  const quranRow = () => {
    const q = d.quran, r = el('div', 'row');
    r.appendChild(el('div', 'rt', '📖 وقفت فين في القرآن؟'));
    if (editable) {
      const line = el('div', 'qline');
      const sel = el('select'); sel.setAttribute('aria-label', 'السورة');
      const o0 = el('option', '', 'اختار السورة'); o0.value = ''; sel.appendChild(o0);
      SURAHS.forEach((nm, i) => { const o = el('option', '', arNum(i + 1) + '. ' + nm); o.value = String(i + 1); if (String(q.surah) === String(i + 1)) o.selected = true; sel.appendChild(o); });
      sel.onchange = () => mut(x => { x.quran.surah = sel.value; if (!sel.value) x.quran.ayah = ''; else if (Number(x.quran.ayah) > AYAHS[Number(sel.value) - 1]) x.quran.ayah = ''; });
      const ay = el('input'); ay.type = 'number'; ay.min = '1'; ay.inputMode = 'numeric'; ay.placeholder = q.surah ? 'آية (١–' + arNum(AYAHS[Number(q.surah) - 1]) + ')' : 'رقم الآية';
      if (q.surah) ay.max = String(AYAHS[Number(q.surah) - 1]); ay.value = q.ayah || ''; ay.disabled = !q.surah;
      ay.onchange = () => mut(x => { const v = Math.floor(Number(ay.value)); x.quran.ayah = v >= 1 && v <= AYAHS[Number(x.quran.surah) - 1] ? String(v) : ''; });
      line.append(sel, ay); r.appendChild(line);
      const ls = !q.surah ? lastStop(date) : null;
      if (ls) { const h = el('div', 'line'); h.append(el('span', 'muted', 'آخر وقفة مسجّلة: ' + stopText(ls)), (() => { const b = el('button', 'chip', 'كمّل من هنا'); b.onclick = () => mut(x => { x.quran = { ...ls }; }); return b; })()); r.appendChild(h); }
    } else r.appendChild(el('div', 'muted', q.surah ? 'وقف عند ' + stopText(q) : 'لسه ما سجّلش وقفة'));
    if (q.surah) {
      const ay = q.ayah || '1', ln = el('div', 'line');
      const lk = (t, href) => { const a = el('a', 'btn', t); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
      const cp = el('button', 'btn', '📋 انسخ الوقفة');
      cp.onclick = () => { const txt = stopText(q); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { banner = 'اتنسخت: ' + txt; render(); }).catch(() => { banner = 'الوقفة: ' + txt; render(); }); };
      ln.append(lk('📖 افتح مكاني في المصحف', 'https://tanzil.net/#' + q.surah + ':' + ay), lk('Quran.com', 'https://quran.com/' + q.surah + '/' + ay), cp);
      r.appendChild(ln);
    }
    col.appendChild(r);
  };
  col.appendChild(el('h2', '', 'الصلوات'));
  PRAYERS.forEach(pr => chips(pr[1], 'p:' + pr[0], POPTS, () => d.prayers[pr[0]], (x, v) => { x.prayers[pr[0]] = v; }));
  col.appendChild(el('h2', '', 'الأذكار والقرآن'));
  check('أذكار الصباح', 'sabah', true); wirdRow(); quranRow();
  check('أذكار المساء', 'masaa', true); check('قيام الليل', 'qiyam');
  if (isFast(date)) check(dowOf(date) === 1 ? 'صيام يوم الاثنين' : 'صيام يوم الخميس', 'siyam');
  col.appendChild(el('h2', '', 'الأذكار العددية'));
  COUNTERS.forEach(c => {
    const v = d.counters[c[0]], comp = v >= TARGET, box = el('div', 'counter' + (comp ? ' complete' : '')), head = el('div', 'ch'), left = el('div');
    left.append(title(c[1], 'c:' + c[0]), el('div', 'muted', c[2]));
    head.append(left, el('div', 'cv', comp ? 'تم ✓' : arNum(v) + ' / ' + arNum(TARGET)));
    const pb = el('div', 'progress'), pf = el('div', 'bar'); pf.style.width = Math.round(v / TARGET * 100) + '%'; pb.appendChild(pf); box.append(head, pb);
    if (editable) {
      const a = el('div', 'line');
      const plus = el('button', 'plus', '+١'); plus.disabled = comp; plus.onclick = () => { if (navigator.vibrate) navigator.vibrate(15); mut(x => { x.counters[c[0]] = Math.min(TARGET, x.counters[c[0]] + 1); }); };
      const mi = el('button', 'chip', '−١'); mi.disabled = v === 0; mi.onclick = () => mut(x => { x.counters[c[0]] = Math.max(0, x.counters[c[0]] - 1); });
      const th = el('button', 'chip', '+١٠٠٠'); th.disabled = comp; th.title = 'عديتها بسبحة خارجية؟ سجّل الـ ١٠٠٠ مرة واحدة'; th.onclick = () => { if (navigator.vibrate) navigator.vibrate([15, 60, 15]); mut(x => { x.counters[c[0]] = Math.min(TARGET, x.counters[c[0]] + TARGET); }); };
      const rs = el('button', 'chip', 'تصفير'); rs.disabled = v === 0; rs.onclick = () => mut(x => { x.counters[c[0]] = 0; });
      a.append(plus, mi, th, rs); box.appendChild(a);
    }
    col.appendChild(box);
  });
  return col;
}

function showAdhkar(key, date) {
  const old = document.getElementById('adhkar-viewer'); if (old) old.remove();
  const v = el('div', 'viewer'); v.id = 'adhkar-viewer';
  const zs = [100, 160, 240, 340]; let zi = 0;
  const wrap = el('div', 'vscroll'), img = el('img'); img.src = 'adhkar.jpg'; img.alt = 'أذكار الصباح والمساء'; wrap.appendChild(img);
  const apply = () => { img.style.width = zs[zi] + '%'; };
  const close = () => { v.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const bar = el('div', 'vbar');
  const mk = (t, fn) => { const b = el('button', 'btn', t); b.onclick = fn; return b; };
  bar.append(mk('إغلاق ✕', close), mk('＋', () => { zi = Math.min(zs.length - 1, zi + 1); apply(); }), mk('－', () => { zi = Math.max(0, zi - 1); apply(); }));
  if (!norm(cache.me[date])[key]) { const dn = el('button', 'btn pri', 'خلصت ✓'); dn.onclick = () => { const x = norm(cache.me[date]); x[key] = true; cache.me[date] = x; saveMine(date); close(); render(); }; bar.appendChild(dn); }
  v.append(bar, wrap); document.body.appendChild(v); document.addEventListener('keydown', onKey); apply();
}

function calView(who) {
  const box = el('div', 'counter'), [y, m] = calMonth, t = new Date();
  const head = el('div', 'ch');
  const prev = el('button', 'chip', 'الشهر اللي فات'); prev.onclick = () => { calMonth = m === 0 ? [y - 1, 11] : [y, m - 1]; ensureMonth(calMonth[0], calMonth[1]); render(); };
  const isCur = y === t.getFullYear() && m === t.getMonth();
  const next = el('button', 'chip', 'الشهر الجاي'); next.disabled = isCur; next.onclick = () => { calMonth = m === 11 ? [y + 1, 0] : [y, m + 1]; ensureMonth(calMonth[0], calMonth[1]); render(); };
  head.append(prev, el('div', 'cv', new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(new Date(y, m, 1))), next);
  box.appendChild(head);
  const grid = el('div', 'calgrid');
  ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].forEach(x => grid.appendChild(el('div', 'calh', x)));
  const off = (new Date(y, m, 1).getDay() + 1) % 7, last = new Date(y, m + 1, 0).getDate(), td = today();
  for (let i = 0; i < off; i++) grid.appendChild(el('div'));
  for (let day = 1; day <= last; day++) {
    const date = ymd(new Date(y, m, day)), rec = cache[who][date];
    const pct = rec ? progress(rec, date) / totalOf(date) : 0;
    const b = el('button', 'cal' + (date === td ? ' today' : '') + (date === vd() ? ' sel' : '') + (pct >= 1 ? ' full' : ''), arNum(day) + (pct >= 1 ? ' ✓' : ''));
    if (pct > 0) { b.style.background = 'color-mix(in srgb, var(--teal) ' + Math.max(18, Math.round(pct * 100)) + '%, transparent)'; b.title = Math.round(pct * 100) + '%'; }
    b.disabled = date > td;
    b.onclick = () => { viewDay = date === td ? null : date; showCal = false; render(); };
    grid.appendChild(b);
  }
  box.append(grid, el('p', 'muted', 'اللون الأغمق = إنجاز أكتر، و✓ يعني اليوم كامل. اضغط على أي يوم عشان تشوفه' + (who === 'me' ? ' وتعدّل فيه.' : '.')));
  return box;
}

function render() {
  if (!me || !profile || !profile.couple_id || !ready) return;
  root.innerHTML = '';
  const date = vd(), isToday = date === today();
  const dt = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: isToday ? undefined : 'numeric' }).format(new Date(date + 'T12:00:00'));
  root.append(el('h1', '', 'جدول عباداتي اليومية'), el('p', 'muted', dt));
  if (banner) { const b = el('div', 'banner'), x = el('button', 'btn', 'تمام'); x.onclick = () => { banner = ''; render(); }; b.append(el('span', '', banner), x); root.appendChild(b); }
  if (!partner) { const w = el('div', 'counter'); w.append(el('p', '', 'مستنيين الشريك يدخل بالكود ده:'), el('div', 'code', code)); root.appendChild(w); }
  const names = { me: 'جدولي', partner: partner ? 'جدول ' + (partner.name || 'الشريك') : 'جدول الشريك' };
  const tabs = el('div', 'tabs');
  ['me', 'partner'].forEach(k => { const b = el('button', 'btn' + (tab === k ? ' on' : ''), names[k]); b.onclick = () => { tab = k; render(); }; tabs.appendChild(b); });
  root.appendChild(tabs);
  const bar = el('div', 'line');
  const cb = el('button', 'btn' + (showCal ? ' pri' : ''), '📅 التقويم');
  cb.onclick = () => { showCal = !showCal; if (showCal) { const d0 = new Date(date + 'T12:00:00'); calMonth = [d0.getFullYear(), d0.getMonth()]; ensureMonth(calMonth[0], calMonth[1]); } render(); };
  bar.appendChild(cb);
  if (!isToday) { const bk = el('button', 'btn', 'رجوع لليوم'); bk.onclick = () => { viewDay = null; render(); }; bar.appendChild(bk); bar.appendChild(el('span', 'muted', tab === 'me' ? '🕘 يوم سابق، تقدر تعدّل فيه' : '🕘 يوم سابق للمشاهدة')); }
  root.appendChild(bar);
  if (showCal) root.appendChild(calView(tab));
  if (tab === 'partner' && isToday) root.appendChild(el('p', 'muted', 'للمشاهدة فقط. اضغط 🔔 جنب أي عبادة عشان تفكّر شريكك.'));
  root.appendChild(dayView(tab, norm(cache[tab][date]), tab === 'me', date));
  const f = el('div', 'line'); f.style.marginTop = '24px';
  if (isIOS && !standalone) f.appendChild(el('p', 'muted', 'على iPhone: ضيف التطبيق للشاشة الرئيسية (Share ثم Add to Home Screen) عشان الإشعارات تشتغل.'));
  else if ('Notification' in window && Notification.permission !== 'granted') { const b = el('button', 'btn pri', 'فعّل الإشعارات'); b.onclick = enablePush; f.appendChild(b); }
  f.appendChild(themeBox());
  f.appendChild(outBtn()); root.appendChild(f);
}

async function start() {
  const { data } = await sb.auth.getSession();
  me = data.session ? data.session.user : null;
  if (!me) { cache = { me: {}, partner: {} }; ready = false; loadedMonths = new Set(); return authView(); }
  await loadProfile();
  if (!profile || !profile.couple_id) return pairView();
  subscribe(); await loadDays(); checkMissed();
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') start(); });
setInterval(async () => { if (!me || document.hidden) return; if (!partner) { await loadProfile(); if (partner) subscribe(); } await refresh(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && me && profile && profile.couple_id) loadProfile().then(refresh); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
