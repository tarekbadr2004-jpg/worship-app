const sb = supabase.createClient(CFG.URL, CFG.KEY);
const root = document.getElementById('app');
const PRAYERS = [['fajr','الفجر'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
const POPTS = [['takbir','تكبيرة الإحرام'],['ontime','في وقتها'],['qada','قضاء'],['missed','فاتتني']];
const WIRD = [['1','صفحة'],['2','صفحتان'],['5','٥ صفحات'],['rub3','ربع حزب'],['nusf','نصف حزب'],['juz','جزء']];
const COUNTERS = [['istighfar','ألف استغفار','أستغفر الله العظيم وأتوب إليه'],['salawat','ألف صلاة على النبي ﷺ','اللهم صلِّ وسلم على نبينا محمد'],['hawqala','ألف حوقلة','لا حول ولا قوة إلا بالله']];
const TARGET = 1000, dow = new Date().getDay(), FAST = dow === 1 || dow === 4, TOTAL = 12 + (FAST ? 1 : 0);

let me = null, profile = null, partner = null, code = '', tab = 'me', banner = '', err = '', days = { me: null, partner: null }, chan = null, timer = null;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const arNum = n => n.toLocaleString('ar-EG');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const empty = () => ({ prayers: { fajr: '', dhuhr: '', asr: '', maghrib: '', isha: '' }, sabah: false, masaa: false, qiyam: false, siyam: false, wird: '', counters: { istighfar: 0, salawat: 0, hawqala: 0 } });
function norm(d) { const e = empty(); if (!d) return e; return { ...e, ...d, prayers: { ...e.prayers, ...(d.prayers || {}) }, counters: { ...e.counters, ...(d.counters || {}) } }; }
const done = (d, k) => k.startsWith('p:') ? d.prayers[k.slice(2)] !== '' : k.startsWith('c:') ? d.counters[k.slice(2)] >= TARGET : k === 'wird' ? d.wird !== '' : !!d[k];
function progress(d) {
  let n = PRAYERS.filter(p => done(d, 'p:' + p[0])).length;
  n += ['sabah', 'masaa', 'qiyam'].filter(k => d[k]).length + (d.wird !== '' ? 1 : 0) + (FAST && d.siyam ? 1 : 0);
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
async function flush() {
  const key = 'w-dirty-' + today();
  const raw = localStorage.getItem(key); if (!raw || !me) return;
  const { error } = await sb.from('entries').upsert({ user_id: me.id, day: today(), data: JSON.parse(raw), updated_at: new Date().toISOString() });
  if (!error && localStorage.getItem(key) === raw) localStorage.removeItem(key);
}
function saveMine() {
  localStorage.setItem('w-dirty-' + today(), JSON.stringify(days.me));
  clearTimeout(timer); timer = setTimeout(() => flush().catch(() => {}), 500);
}
window.addEventListener('online', () => flush().catch(() => {}));
async function loadDays() {
  await flush().catch(() => {});
  const { data } = await sb.from('entries').select('user_id,data').eq('day', today());
  days.me = norm(null); days.partner = norm(null);
  (data || []).forEach(r => { if (r.user_id === me.id) days.me = norm(r.data); else days.partner = norm(r.data); });
  const dirty = localStorage.getItem('w-dirty-' + today());
  if (dirty) days.me = norm(JSON.parse(dirty));
  render();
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
      const r = p.new; if (r && partner && r.user_id === partner.id && r.day === today()) { days.partner = norm(r.data); render(); }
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

function dayView(p, d, editable) {
  const col = el('div');
  const n = progress(d), tk = PRAYERS.filter(x => d.prayers[x[0]] === 'takbir').length;
  const bar = el('div', 'progress'), f = el('div', 'bar'); f.style.width = Math.round(n / TOTAL * 100) + '%'; bar.appendChild(f);
  col.append(bar, el('p', 'muted', (n === TOTAL ? 'ما شاء الله، اليوم كامل.' : 'أنجز ' + arNum(n) + ' من ' + arNum(TOTAL) + ' النهارده.') + (tk ? ' تكبيرة الإحرام: ' + arNum(tk) + ' من ٥.' : '')));
  const mut = fn => { fn(days.me); saveMine(); render(); };
  const title = (text, key, cls) => {
    const t = el('div', cls || 'rt'); t.appendChild(el('span', '', text));
    if (!editable && partner) { const b = el('button', 'bell' + (nudgedRecently(text) ? ' sent' : ''), '🔔'); b.setAttribute('aria-label', 'ذكّر بـ ' + text); b.onclick = () => sendNudge(text); t.appendChild(b); }
    return t;
  };
  const chips = (text, key, opts, get, set, cls) => {
    const r = el('div', 'row'), c = el('div', 'chips');
    opts.forEach(o => { const b = el('button', 'chip ' + (cls || o[0]) + (get() === o[0] ? ' on' : ''), o[1]); b.disabled = !editable; b.onclick = () => mut(x => set(x, get() === o[0] ? '' : o[0])); c.appendChild(b); });
    r.append(title(text, key), c); col.appendChild(r);
  };
  const check = (text, key) => {
    const r = el('div', 'row'), b = el('button', 'btn' + (d[key] ? ' pri' : ''), d[key] ? 'تم ✓' : 'لسه'); b.style.alignSelf = 'flex-start'; b.disabled = !editable;
    b.onclick = () => mut(x => { x[key] = !x[key]; }); r.append(title(text, key), b); col.appendChild(r);
  };
  col.appendChild(el('h2', '', 'الصلوات'));
  PRAYERS.forEach(pr => chips(pr[1], 'p:' + pr[0], POPTS, () => d.prayers[pr[0]], (x, v) => { x.prayers[pr[0]] = v; }));
  col.appendChild(el('h2', '', 'الأذكار والقرآن'));
  check('أذكار الصباح', 'sabah'); chips('ورد القرآن', 'wird', WIRD, () => d.wird, (x, v) => { x.wird = v; }, 'wird');
  check('أذكار المساء', 'masaa'); check('قيام الليل', 'qiyam');
  if (FAST) check(dow === 1 ? 'صيام يوم الاثنين' : 'صيام يوم الخميس', 'siyam');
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
function render() {
  if (!me || !profile || !profile.couple_id || !days.me) return;
  root.innerHTML = '';
  const dt = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  root.append(el('h1', '', 'جدول عباداتي اليومية'), el('p', 'muted', dt));
  if (banner) { const b = el('div', 'banner'), x = el('button', 'btn', 'تمام'); x.onclick = () => { banner = ''; render(); }; b.append(el('span', '', banner), x); root.appendChild(b); }
  if (!partner) { const w = el('div', 'counter'); w.append(el('p', '', 'مستنيين الشريك يدخل بالكود ده:'), el('div', 'code', code)); root.appendChild(w); }
  const names = { me: 'جدولي', partner: partner ? 'جدول ' + (partner.name || 'الشريك') : 'جدول الشريك' };
  const tabs = el('div', 'tabs');
  ['me', 'partner'].forEach(k => { const b = el('button', 'btn' + (tab === k ? ' on' : ''), names[k]); b.onclick = () => { tab = k; render(); }; tabs.appendChild(b); });
  root.appendChild(tabs);
  if (tab === 'partner') root.appendChild(el('p', 'muted', 'للمشاهدة فقط. اضغط 🔔 جنب أي عبادة عشان تفكّر شريكك.'));
  root.appendChild(dayView(tab, tab === 'me' ? days.me : days.partner, tab === 'me'));
  const f = el('div', 'line'); f.style.marginTop = '24px';
  if (isIOS && !standalone) f.appendChild(el('p', 'muted', 'على iPhone: ضيف التطبيق للشاشة الرئيسية (Share ثم Add to Home Screen) عشان الإشعارات تشتغل.'));
  else if ('Notification' in window && Notification.permission !== 'granted') { const b = el('button', 'btn pri', 'فعّل الإشعارات'); b.onclick = enablePush; f.appendChild(b); }
  f.appendChild(themeBox());
  f.appendChild(outBtn()); root.appendChild(f);
}

async function start() {
  const { data } = await sb.auth.getSession();
  me = data.session ? data.session.user : null;
  if (!me) { days = { me: null, partner: null }; return authView(); }
  await loadProfile();
  if (!profile || !profile.couple_id) return pairView();
  subscribe(); await loadDays(); checkMissed();
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') start(); });
setInterval(async () => { if (!me || document.hidden) return; if (!partner) { await loadProfile(); if (partner) subscribe(); } await loadDays(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && me && profile && profile.couple_id) loadProfile().then(loadDays); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
