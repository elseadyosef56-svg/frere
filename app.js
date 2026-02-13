// Muslim Libya - Apple Premium v4.0
// Logic for Prayer, Quran (Offline/Online), Tafsir (Live), and Fatwa (Local DB)

const CONFIG = {
    ADHAN_API: 'https://api.aladhan.com/v1/timings',
    CALENDAR_API: 'https://api.aladhan.com/v1/calendar',
    QURAN_API: 'https://api.alquran.cloud/v1',
    ATHKAR_API: 'https://raw.githubusercontent.com/m6rck/hisn-elmuslim-json/main/hisn_elmuslim.json',
    DEFAULT_LAT: 32.8872,
    DEFAULT_LON: 13.1913
};

// State
const state = {
    settings: JSON.parse(localStorage.getItem('settings') || '{"adhan":true,"sound":"libya","lang":"ar","theme":"dark"}'),
    prayerData: {},
    hijri: null,
    location: { lat: CONFIG.DEFAULT_LAT, lon: CONFIG.DEFAULT_LON },
    points: parseInt(localStorage.getItem('points') || '0'),
    streak: parseInt(localStorage.getItem('streak') || '0'),
    tasbeeh: JSON.parse(localStorage.getItem('tasbeeh') || '{"today":0,"total":0,"goal":100}'),
    athkarCache: null
};

const i18n = {
    ar: {
        brand: 'مسلم ليبيا',
        cityLoading: 'جاري جلب الموقع...',
        sync: 'مزامنة',
        imsakLocked: '🔒 السحور والإفطار مقفلان حتى رمضان',
        imsakOpen: '🕌 مواعيد الإمساك والإفطار لليوم',
        imsak: 'إمساك',
        iftar: 'إفطار',
        nextPrayer: 'الصلاة القادمة',
        addhkarTitle: 'الأذكار والأدعية',
        audioTitle: 'الاستماع',
        imsakiaTitle: 'إمساكية رمضان',
        settingsTitle: 'الإعدادات'
    },
    en: {
        brand: 'Muslim Libya',
        cityLoading: 'Detecting location...',
        sync: 'Sync',
        imsakLocked: '🔒 Suhoor / Iftar unlocks in Ramadan',
        imsakOpen: '🕌 Today\'s Suhoor & Iftar',
        imsak: 'Imsak',
        iftar: 'Iftar',
        nextPrayer: 'Next Prayer',
        addhkarTitle: 'Adhkar & Duas',
        audioTitle: 'Audio',
        imsakiaTitle: 'Ramadan Imsakia',
        settingsTitle: 'Settings'
    }
};

const SURAH_NAMES = ["الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس", "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه", "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم", "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر", "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق", "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة", "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج", "نوح", "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس", "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد", "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات", "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر", "المسد", "الإخلاص", "الفلق", "الناس"];

// Init
document.addEventListener('DOMContentLoaded', () => initApp());

function initApp() {
    // Hide Splash
    setTimeout(() => {
        const splash = document.getElementById('splashScreen');
        if (splash) splash.classList.add('hidden');
    }, 1500);

    initTheme();
    initLanguage();
    initNav();
    initDateTime();
    initPrayer();
    initQuran();
    initTafsir();
    initFatwaSearch();
    initTasbeeh();
    initQibla();
    initSettings();
    initZakat();
    initDuas();
    initAudio();
    initImsakia();
    initKhatma(); // Placeholder for now

    // Vitals
    checkStreak();

    // Register service worker for offline + caching
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').then(() => console.log('SW registered')).catch(() => {});
    }
}

// Support Nav
function initNav() {
    const btns = document.querySelectorAll('.nav-btn:not(.tool-item)');
    btns.forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.dataset.section;
            if (!section) return;

            switchSection(section);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });

    // Tool menu items
    document.querySelectorAll('.tool-item').forEach(item => {
        item.addEventListener('click', () => {
            const section = item.dataset.section;
            switchSection(section);
            document.getElementById('toolsMenu').classList.add('hidden');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });

    const fab = document.getElementById('menuFab');
    if (fab) fab.addEventListener('click', () => document.getElementById('toolsMenu').classList.toggle('hidden'));
    const close = document.getElementById('closeMenuBtn');
    if (close) close.addEventListener('click', () => document.getElementById('toolsMenu').classList.add('hidden'));
}

function switchSection(section) {
    if (!section) return;
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(section);
    if (target) target.classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(b => {
        if (b.dataset.section === section) b.classList.add('active'); else b.classList.remove('active');
    });
}

// Clock
function initDateTime() {
    const update = () => {
        const now = new Date();
        const locale = state.settings.lang === 'en' ? 'en-GB' : 'ar-LY';
        const opts = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
        document.getElementById('currentTime').textContent = now.toLocaleTimeString(locale, opts);
        document.getElementById('gregorianDate').textContent = now.toLocaleDateString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        try {
            document.getElementById('hijriDate').textContent = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
        } catch (e) { }
    };
    update();
    setInterval(update, 1000);
}

// Theme + Language
function initTheme() {
    applyTheme(state.settings.theme || 'dark');
    const btn = document.getElementById('themeToggle');
    if (btn) btn.addEventListener('click', () => {
        const next = state.settings.theme === 'dark' ? 'light' : 'dark';
        state.settings.theme = next;
        localStorage.setItem('settings', JSON.stringify(state.settings));
        applyTheme(next);
    });
}

function applyTheme(mode) {
    document.body.classList.toggle('theme-light', mode === 'light');
    document.body.classList.toggle('theme-dark', mode !== 'light');
    const icon = document.getElementById('themeToggle');
    if (icon) icon.textContent = mode === 'light' ? '☀️' : '🌙';
    const meta = document.querySelector('meta[name=\"theme-color\"]');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#f5f7f2' : '#0a1f14');
}

function initLanguage() {
    applyLanguage(state.settings.lang || 'ar');
    const btn = document.getElementById('langToggle');
    if (btn) btn.addEventListener('click', () => {
        const next = state.settings.lang === 'ar' ? 'en' : 'ar';
        state.settings.lang = next;
        localStorage.setItem('settings', JSON.stringify(state.settings));
        applyLanguage(next);
    });
}

function applyLanguage(lang) {
    const dict = i18n[lang] || i18n.ar;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key]) el.textContent = dict[key];
    });
    updateImsakCard();
    // time formatting changes
    const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const now = new Date();
    document.getElementById('gregorianDate').textContent = now.toLocaleDateString(lang === 'ar' ? 'ar-LY' : 'en-GB', opts);
}

// Prayer Core
function initPrayer() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            p => fetchPrayer(p.coords.latitude, p.coords.longitude),
            () => fetchPrayer(CONFIG.DEFAULT_LAT, CONFIG.DEFAULT_LON),
            { timeout: 8000 }
        );
    } else {
        fetchPrayer(CONFIG.DEFAULT_LAT, CONFIG.DEFAULT_LON);
    }
}

async function fetchPrayer(lat, lon) {
    try {
        state.location = { lat, lon };
        const res = await fetch(`${CONFIG.ADHAN_API}?latitude=${lat}&longitude=${lon}&method=5&tune=0,0,0,0,0,0,0`);
        const data = await res.json();
        if (data.code === 200) {
            state.prayerData = data.data.timings;
            state.hijri = data.data.date.hijri;
            updatePrayerUI();
            startPrayerCountdown();
            fetchCity(lat, lon);
            updateImsakCard();
            scheduleAdhan();
        }
    } catch (e) { console.error(e); }
}

// Notifications & Adhan scheduling
function requestNotificationPermission() {
    if (!('Notification' in window)) return Promise.resolve('denied');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    return Notification.requestPermission();
}

function clearAdhanTimers() {
    if (state.adhanTimeouts && state.adhanTimeouts.length) {
        state.adhanTimeouts.forEach(id => clearTimeout(id));
    }
    state.adhanTimeouts = [];
}

function scheduleAdhan() {
    clearAdhanTimers();
    if (!state.settings || !state.settings.adhan) return;
    const adhanUrls = {
        default: 'https://cdn.islamic.network/adhan/mp3/adhan-mishary-alfasy.mp3',
        fajr: 'https://cdn.islamic.network/adhan/mp3/adhan-mishary-alfasy-fajr.mp3'
    };
    requestNotificationPermission().then(perm => {
        const prayers = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
        prayers.forEach(p => {
            const t = state.prayerData[p];
            if (!t) return;
            const [h, m] = t.split(':').map(Number);
            const now = new Date();
            const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
            if (target <= now) target.setDate(target.getDate() + 1);
            const ms = target - now;
            const id = setTimeout(async () => {
                try {
                    const url = p === 'Fajr' ? adhanUrls.fajr : adhanUrls.default;
                    const a = new Audio(url);
                    a.crossOrigin = 'anonymous';
                    await a.play().catch(() => {});
                    if (perm === 'granted') new Notification(i18n[state.settings.lang].nextPrayer || 'Adhan', { body: `${p} - ${t}`, icon: '/' });
                } catch (e) { console.error('Adhan error', e); }
            }, ms);
            state.adhanTimeouts = state.adhanTimeouts || [];
            state.adhanTimeouts.push(id);
        });
    });
}

async function fetchCity(lat, lon) {
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=ar`);
        const data = await res.json();
        const city = data.address.city || data.address.town || data.address.suburb || 'ليبيا';
        document.getElementById('cityName').textContent = city;
    } catch (e) { }
}

function updatePrayerUI() {
    const map = { Fajr: 'fajr', Sunrise: 'sunrise', Dhuhr: 'dhuhr', Asr: 'asr', Maghrib: 'maghrib', Isha: 'isha' };
    for (let k in map) {
        const el = document.getElementById(`${map[k]}Time`);
        if (el) el.textContent = state.prayerData[k];
    }
}

function isRamadan() {
    return state.hijri && parseInt(state.hijri.month.number, 10) === 9;
}

function updateImsakCard() {
    const card = document.getElementById('imsakCard');
    const imsakTimeEl = document.getElementById('imsakTime');
    const iftarTimeEl = document.getElementById('iftarTime');
    const lockText = document.getElementById('imsakLockText');
    if (!card || !imsakTimeEl || !iftarTimeEl || !lockText) return;

    if (!state.prayerData || !state.prayerData.Fajr) return;

    const fajr = state.prayerData.Fajr;
    const maghrib = state.prayerData.Maghrib;
    imsakTimeEl.textContent = shiftMinutes(fajr, -10); // 10 mins before fajr
    iftarTimeEl.textContent = maghrib;

    if (isRamadan()) {
        card.classList.remove('locked');
        lockText.textContent = i18n[state.settings.lang].imsakOpen || '';
        card.querySelector('.lock-icon').textContent = '🔓';
    } else {
        card.classList.add('locked');
        lockText.textContent = i18n[state.settings.lang].imsakLocked || '';
        card.querySelector('.lock-icon').textContent = '🔒';
    }
}

function shiftMinutes(timeStr, delta) {
    const [h, m] = timeStr.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m + delta, 0, 0);
    return d.toTimeString().slice(0, 5);
}

function startPrayerCountdown() {
    setInterval(() => {
        const now = new Date();
        const prayers = state.settings.lang === 'en'
            ? { 'Fajr': 'Fajr', 'Sunrise': 'Sunrise', 'Dhuhr': 'Dhuhr', 'Asr': 'Asr', 'Maghrib': 'Maghrib', 'Isha': 'Isha' }
            : { 'الفجر': 'Fajr', 'الشروق': 'Sunrise', 'الظهر': 'Dhuhr', 'العصر': 'Asr', 'المغرب': 'Maghrib', 'العشاء': 'Isha' };
        const list = [];
        for (let n in prayers) {
            const [h, m] = state.prayerData[prayers[n]].split(':');
            const d = new Date(); d.setHours(h, m, 0);
            if (d < now) d.setDate(d.getDate() + 1);
            list.push({ name: n, time: d });
        }
        list.sort((a, b) => a.time - b.time);
        const next = list[0];
        document.getElementById('nextPrayerName').textContent = next.name;
        const diff = next.time - now;
        const hh = Math.floor(diff / 3600000);
        const mm = Math.floor((diff % 3600000) / 60000);
        const ss = Math.floor((diff % 60000) / 1000);
        document.getElementById('countdown').textContent = `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}:${ss.toString().padStart(2, '0')}`;
    }, 1000);
}

// Quran Search/Load
function initQuran() {
    const sel = document.getElementById('surahSelect');
    if (!sel) return;
    SURAH_NAMES.forEach((n, i) => {
        const opt = document.createElement('option');
        opt.value = i + 1; opt.textContent = `${i + 1}. ${n}`;
        sel.appendChild(opt);
    });
    sel.addEventListener('change', e => {
        if (e.target.value) loadSurahText(e.target.value);
    });
    // Khatma buttons
    const markBtn = document.getElementById('markSurahBtn');
    const resetBtn = document.getElementById('resetKhatmaBtn');
    if (markBtn) markBtn.addEventListener('click', () => {
        const num = Number(sel.value);
        if (!num) return alert('اختر السورة أولاً');
        recordKhatma(num);
        updateKhatmaUI();
        alert(`تم وضع سورة ${num} كمقروءة`);
    });
    if (resetBtn) resetBtn.addEventListener('click', () => {
        if (!confirm('إعادة الختمة ستزيل التقدم. متابعة؟')) return;
        localStorage.removeItem('khatma');
        initKhatma();
        updateKhatmaUI();
    });
}

async function loadSurahText(num) {
    const area = document.getElementById('quranText');
    area.innerHTML = '<p class="glass" style="text-align:center;">جاري التحميل...</p>';
    try {
        const res = await fetch(`${CONFIG.QURAN_API}/surah/${num}`);
        const data = await res.json();
        let html = `<div style="padding:20px; font-family:'Amiri'; text-align:center;">`;
        if (num != 1 && num != 9) html += `<p style="font-size:1.8rem; color:var(--gold); margin-bottom:20px;">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>`;
        data.data.ayahs.forEach(a => {
            html += `<span style="font-size:2rem; line-height:2.8;">${a.text} <span style="color:var(--gold); font-size:1.2rem;">﴿${a.numberInSurah}﴾</span> </span>`;
        });
        html += `</div>`;
        area.innerHTML = html;
        // mark progress for khatma (simple tracker)
        recordKhatma(Number(num));
        addPoints(10);
    } catch (e) { area.innerHTML = '<p>خطأ في الاتصال بالكلاود. يرجى مراجعة الإنترنت.</p>'; }
}

// Simple Khatma tracker: store read surahs and progress
function initKhatma() {
    state.khatma = JSON.parse(localStorage.getItem('khatma') || '{"read":[], "completed":0}');
    updateKhatmaUI();
}

function updateKhatmaUI() {
    const el = document.getElementById('khatmaProgress');
    const kh = state.khatma || JSON.parse(localStorage.getItem('khatma') || '{"read":[], "completed":0}');
    if (el) el.textContent = `ختمة: ${kh.completed || 0}/114`;
}

function recordKhatma(surahNum) {
    if (!state.khatma) initKhatma();
    const read = new Set(state.khatma.read || []);
    if (!read.has(surahNum)) {
        read.add(surahNum);
        state.khatma.read = Array.from(read).sort((a,b)=>a-b);
        state.khatma.completed = state.khatma.read.length;
        localStorage.setItem('khatma', JSON.stringify(state.khatma));
    }
}

// Fatwa DB
function initFatwaSearch() {
    const input = document.getElementById('fatwaSearchInput');
    const area = document.getElementById('fatwaResults');
    const btn = document.getElementById('searchFatwaBtn');

    const doSearch = () => {
        const q = input.value.trim().toLowerCase();
        if (!q) return;
        area.innerHTML = '<div style="text-align:center; padding:30px;"><div class="loader-dot"></div> جاري البحث في فتاوى دار الإفتاء...</div>';

        setTimeout(() => {
            const db = (typeof FATWA_db !== 'undefined' ? FATWA_db : []);
            const res = db.filter(f => f.question.includes(q) || f.answer.includes(q));
            renderResults(res);
        }, 300);
    };

    const renderResults = (res) => {
        area.innerHTML = '';
        if (res.length === 0) {
            area.innerHTML = `<div class="fatwa-card glass"><div class="fatwa-q">عذراً، لم نجد نتائج.</div><div class="fatwa-a">يرجى البحث بكلمة أخرى مثل "صلاة" أو "زكاة".</div></div>`;
            return;
        }
        res.forEach(item => {
            const card = document.createElement('div');
            card.className = 'fatwa-card glass';
            card.innerHTML = `<div class="fatwa-q">❓ ${item.question}</div><div class="fatwa-a">📝 ${item.answer}</div><small class="fatwa-source">المصدر: ${item.source}</small>`;
            area.appendChild(card);
        });
    };

    if (btn) btn.addEventListener('click', doSearch);
    if (input) input.addEventListener('keyup', (e) => { if (e.key === 'Enter') doSearch(); });
}

// Tafsir Live
function initTafsir() {
    const sel = document.getElementById('tafsirSurahSelect');
    const btn = document.getElementById('getTafsirBtn');
    if (!sel) return;

    SURAH_NAMES.forEach((n, i) => {
        const opt = document.createElement('option');
        opt.value = i + 1; opt.textContent = `${i + 1}. ${n}`;
        sel.appendChild(opt);
    });

    if (btn) btn.addEventListener('click', async () => {
        const num = sel.value;
        if (!num) return;
        const area = document.getElementById('tafsirContent');
        area.innerHTML = '<div class="glass" style="text-align:center;">جاري جلب بيانات "قالون" و "الجلالين" من الكلاود...</div>';
        try {
            const tRes = await fetch(`${CONFIG.QURAN_API}/surah/${num}/quran-qaloon`);
            const tData = await tRes.json();
            const fRes = await fetch(`${CONFIG.QURAN_API}/surah/${num}/ar.jalalayn`);
            const fData = await fRes.json();

            let h = `<h2 style="text-align:center; color:var(--gold); margin:20px 0;">سورة ${SURAH_NAMES[num - 1]}</h2>`;
            tData.data.ayahs.forEach((a, i) => {
                h += `<div class="glass" style="margin-bottom:20px; text-align:right;">
                        <p style="font-family:'Amiri'; font-size:1.8rem; line-height:2.4;">${a.text} <span style="color:var(--gold);">(${a.numberInSurah})</span></p>
                        <hr style="border:0.5px solid rgba(255,255,255,0.05); margin:15px 0;">
                        <p style="color:var(--text-sec); font-size:1rem; line-height:1.7;"><strong>التفسير الميسر:</strong> ${fData.data.ayahs[i].text}</p>
                      </div>`;
            });
            area.innerHTML = h;
        } catch (e) { area.innerHTML = '<p>خطأ في المزامنة. يرجى المحاولة لاحقاً.</p>'; }
    });
}

// Smart Compass HUD
function initQibla() {
    const start = document.getElementById('startCompassBtn');
    if (!start) return;
    start.addEventListener('click', async () => {
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            const ok = await DeviceOrientationEvent.requestPermission();
            if (ok === 'granted') startListening();
        } else startListening();
        start.style.display = 'none';
    });

    const startListening = () => {
        navigator.geolocation.getCurrentPosition(p => {
            const lat = p.coords.latitude, lon = p.coords.longitude;
            const q = calcQ(lat, lon);
            document.getElementById('qiblaAngle').textContent = Math.round(q) + '°';
            document.getElementById('qiblaMarker').style.transform = `translate(-50%, 0) rotate(${q}deg)`;

            window.addEventListener('deviceorientationabsolute', e => {
                const h = e.alpha || e.webkitCompassHeading;
                if (h !== undefined) {
                    document.getElementById('phoneHeading').textContent = Math.round(h) + '°';
                    document.getElementById('compassDial').style.transform = `rotate(${-h}deg)`;
                }
            }, true);
        });
    };

    const calcQ = (lat, lon) => {
        const kLat = 21.4225, kLon = 39.8262;
        const φ1 = lat * Math.PI / 180, φ2 = kLat * Math.PI / 180;
        const Δλ = (kLon - lon) * Math.PI / 180;
        const y = Math.sin(Δλ) * Math.cos(φ2);
        const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
        return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    };
}

// Minimal helpers
function initTasbeeh() {
    let { today, total, goal } = state.tasbeeh;
    const btn = document.getElementById('tasbeehBtn');
    const dp = document.getElementById('counterDisplay');
    if (dp) dp.textContent = today;
    if (btn) btn.addEventListener('click', () => {
            today = Number(today || 0) + 1;
            total = Number(total || 0) + 1;
            const now = new Date().toISOString();
            const history = JSON.parse(localStorage.getItem('tasbeeh_history') || '[]');
            history.push({ at: now, delta: 1 });
            localStorage.setItem('tasbeeh_history', JSON.stringify(history));
        state.tasbeeh = { today, total, goal };
        localStorage.setItem('tasbeeh', JSON.stringify(state.tasbeeh));
        if (dp) dp.textContent = today;
            if (navigator.vibrate) navigator.vibrate(60);
            if (today >= goal) {
                addPoints(5);
                if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
            }
    });
}
function initZakat() {
    const btn = document.getElementById('calcZakatBtn');
    if (btn) btn.addEventListener('click', () => {
        const cash = parseFloat(document.getElementById('cashAmount').value) || 0;
        document.getElementById('zakatResult').classList.remove('hidden');
        document.getElementById('zakatDue').textContent = (cash * 0.025).toFixed(2) + ' د.ل';
    });
}

function initSettings() {
    const lang2 = document.getElementById('langToggle2');
    const theme2 = document.getElementById('themeToggle2');
    const adhanEl = document.getElementById('adhanToggle');
    const syncBtn = document.getElementById('syncBtn');
    const syncDot = document.getElementById('syncDot');

    if (lang2) lang2.addEventListener('click', () => {
        const next = state.settings.lang === 'ar' ? 'en' : 'ar';
        state.settings.lang = next; localStorage.setItem('settings', JSON.stringify(state.settings)); applyLanguage(next);
    });
    if (theme2) theme2.addEventListener('click', () => {
        const next = state.settings.theme === 'dark' ? 'light' : 'dark';
        state.settings.theme = next; localStorage.setItem('settings', JSON.stringify(state.settings)); applyTheme(next);
    });
    if (adhanEl) {
        adhanEl.checked = !!state.settings.adhan;
        adhanEl.addEventListener('change', () => {
            state.settings.adhan = adhanEl.checked; localStorage.setItem('settings', JSON.stringify(state.settings));
            if (state.settings.adhan) scheduleAdhan(); else clearAdhanTimers();
        });
    }

    if (syncBtn) syncBtn.addEventListener('click', async () => {
        try {
            syncDot.style.background = '#ffd56a';
            await new Promise(r => setTimeout(r, 800));
            syncDot.style.background = '#2ad37d';
        } catch (e) { syncDot.style.background = '#ff6b6b'; }
    });
}

function initAudio() {
    document.querySelectorAll('audio').forEach(a => {
        a.addEventListener('play', async () => {
            try {
                const src = a.currentSrc || a.src;
                if (!src || !('caches' in window)) return;
                const cache = await caches.open('muslim-libya-audio-v1');
                const match = await cache.match(src);
                if (!match) {
                    const resp = await fetch(src, { mode: 'cors' });
                    if (resp && resp.ok) await cache.put(src, resp.clone());
                }
            } catch (e) { console.error('Audio cache failed', e); }
        });
    });
}

function initImsakia() {
    const btn = document.getElementById('loadImsakiaBtn');
    const table = document.getElementById('imsakiaTable');
    if (!btn || !table) return;
    btn.addEventListener('click', async () => {
        table.innerHTML = '<div class="glass" style="text-align:center;">جاري جلب الإمساكية...</div>';
        try {
            const lat = state.location.lat || CONFIG.DEFAULT_LAT;
            const lon = state.location.lon || CONFIG.DEFAULT_LON;
            const now = new Date();
            const month = now.getMonth() + 1;
            const year = now.getFullYear();
            const res = await fetch(`${CONFIG.CALENDAR_API}?latitude=${lat}&longitude=${lon}&method=5&month=${month}&year=${year}`);
            const data = await res.json();
            if (!data || !data.data) { table.innerHTML = '<p>لا توجد بيانات.</p>'; return; }
            const rows = data.data.map(d => {
                const g = new Date(d.date.gregorian.date);
                const hij = d.date.hijri;
                const imsak = shiftMinutes(d.timings.Fajr, -10);
                const iftar = d.timings.Maghrib;
                return `<div class="imsakia-row"><div>${d.date.gregorian.day}/${d.date.gregorian.month.number}</div><div>${hij.day} ${hij.month.ar}</div><div class="imsak-time">${imsak}</div><div class="imsak-time">${iftar}</div></div>`;
            }).join('');
            table.innerHTML = `<div class="imsakia-row imsakia-head"><div>ميلادي</div><div>هجري</div><div>إمساك</div><div>إفطار</div></div>${rows}`;
        } catch (e) { table.innerHTML = '<p>فشل تحميل الإمساكية.</p>'; }
    });
}
function initDuas() {
    // Load adhkar/duas from remote JSON and wire UI
    const listEl = document.getElementById('adhkarList');
    async function loadAthkar() {
        if (state.athkarCache) return state.athkarCache;
        try {
            const res = await fetch(CONFIG.ATHKAR_API);
            const data = await res.json();
            state.athkarCache = data;
            return data;
        } catch (e) { console.error('Athkar load failed', e); return [];} 
    }

    document.querySelectorAll('.chip[data-adhkar]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const key = btn.dataset.adhkar;
            const data = await loadAthkar();
            let items = data.filter(d => (d.category || '').includes(key) || (d.title || '').includes(key));
            if (!items || items.length === 0) items = data.slice(0, 20);
            render(items);
        });
    });

    const loadAll = document.getElementById('loadAllDuas');
    if (loadAll) loadAll.addEventListener('click', async () => {
        const data = await loadAthkar();
        render(data.slice(0, 200));
    });

    function render(items) {
        if (!listEl) return;
        listEl.innerHTML = '';
        items.forEach(it => {
            const el = document.createElement('div');
            el.className = 'adhkar-item glass';
            el.innerHTML = `<div style="font-weight:800; color:var(--gold);">${it.title || 'أذكار'}</div><p style="margin-top:8px;">${it.ar || it.text || it.content || ''}</p><small>${it.source || ''}</small>`;
            listEl.appendChild(el);
        });
    }
}

function addPoints(v) { state.points = Number(state.points || 0) + Number(v || 0); localStorage.setItem('points', state.points); }
function checkStreak() {
    const d = new Date().toDateString();
    if (state.lastVisit !== d) { state.streak++; state.lastVisit = d; localStorage.setItem('streak', state.streak); localStorage.setItem('lastVisit', d); }
    if (document.getElementById('streakDays')) document.getElementById('streakDays').textContent = state.streak;
}
