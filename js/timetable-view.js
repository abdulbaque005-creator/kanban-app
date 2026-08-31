// ============================================================
// MERGED SCHEDULE + MOTIVATIONAL QUOTES + INTERACTIVE FILTER
// ============================================================

// ===== CATEGORIES =====
const CATEGORIES = window.TIMETABLE_CATEGORIES;

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const DAY_ABBR = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
const SCHEDULE_START = 5 * 60 + 30;
const SCHEDULE_END   = 23 * 60 + 30;
const TOTAL_MINUTES  = SCHEDULE_END - SCHEDULE_START;
const PX_PER_MIN = 1.8;
const BODY_HEIGHT = TOTAL_MINUTES * PX_PER_MIN;

// ===== Helpers =====
function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function to12h(t) {
    const [h24, m] = t.split(':').map(Number);
    return `${h24 % 12 || 12}:${String(m).padStart(2,'0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}
function e(start, end, title, cat, detail) {
    return { start, end, title, cat, detail: detail || '' };
}

// ============================================================
// MERGED SCHEDULE DATA (verified against both source timetables)
// ============================================================
const schedule = window.TIMETABLE_SCHEDULE;

// ============================================================
// MOTIVATIONAL QUOTES — organized by activity category
// ============================================================
const QUOTES = {
    prayer: [
        { text: "Verily, in the remembrance of Allah do hearts find rest.", author: "Quran 13:28" },
        { text: "Indeed, prayer prohibits immorality and wrongdoing.", author: "Quran 29:45" },
        { text: "So verily, with hardship, there is ease. Verily, with hardship, there is ease.", author: "Quran 94:5-6" },
        { text: "And whoever puts their trust in Allah, then He will suffice them.", author: "Quran 65:3" },
        { text: "Do not lose hope, nor be sad.", author: "Quran 3:139" },
        { text: "Allah does not burden a soul beyond that it can bear.", author: "Quran 2:286" },
        { text: "Be patient. Indeed, the promise of Allah is truth.", author: "Quran 30:60" },
        { text: "And He found you lost and guided you.", author: "Quran 93:7" },
        { text: "My success is only by Allah.", author: "Quran 11:88" },
        { text: "Whoever is mindful of Allah, He will make a way out for them.", author: "Quran 65:2" },
        { text: "Call upon Me; I will respond to you.", author: "Quran 40:60" },
        { text: "The best of you are those who learn the Quran and teach it.", author: "Prophet Muhammad ﷺ" },
        { text: "The first matter that the servant will be brought to account for on the Day of Judgment is the prayer.", author: "Prophet Muhammad ﷺ" },
        { text: "When you pray, you are speaking to the Creator of the universe.", author: "Islamic Wisdom" },
        { text: "Pray not because you need something, but because you have a lot to be thankful for.", author: "Islamic Wisdom" },
    ],
    study: [
        { text: "The expert in anything was once a beginner.", author: "Helen Hayes" },
        { text: "Education is the passport to the future, for tomorrow belongs to those who prepare for it today.", author: "Malcolm X" },
        { text: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
        { text: "The beautiful thing about learning is that no one can take it away from you.", author: "B.B. King" },
        { text: "Live as if you were to die tomorrow. Learn as if you were to live forever.", author: "Mahatma Gandhi" },
        { text: "Genius is one percent inspiration and ninety-nine percent perspiration.", author: "Thomas Edison" },
        { text: "The roots of education are bitter, but the fruit is sweet.", author: "Aristotle" },
        { text: "Tell me and I forget. Teach me and I remember. Involve me and I learn.", author: "Benjamin Franklin" },
        { text: "The capacity to learn is a gift; the ability to learn is a skill; the willingness to learn is a choice.", author: "Brian Herbert" },
        { text: "Success is no accident. It is hard work, perseverance, learning, studying, sacrifice and most of all, love of what you are doing.", author: "Pelé" },
        { text: "Study hard what interests you the most in the most undisciplined, irreverent and original manner possible.", author: "Richard Feynman" },
        { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
        { text: "Knowledge is power.", author: "Francis Bacon" },
        { text: "Education is not the filling of a pail, but the lighting of a fire.", author: "W.B. Yeats" },
        { text: "The more that you read, the more things you will know. The more that you learn, the more places you'll go.", author: "Dr. Seuss" },
    ],
    sports: [
        { text: "The only bad workout is the one that didn't happen.", author: "Unknown" },
        { text: "Take care of your body. It's the only place you have to live.", author: "Jim Rohn" },
        { text: "The pain you feel today will be the strength you feel tomorrow.", author: "Arnold Schwarzenegger" },
        { text: "Champions keep playing until they get it right.", author: "Billie Jean King" },
        { text: "Your body can stand almost anything. It's your mind that you have to convince.", author: "Unknown" },
        { text: "Strength does not come from physical capacity. It comes from an indomitable will.", author: "Mahatma Gandhi" },
        { text: "The harder you work, the luckier you get.", author: "Gary Player" },
        { text: "Don't count the days, make the days count.", author: "Muhammad Ali" },
        { text: "It's not whether you get knocked down, it's whether you get up.", author: "Vince Lombardi" },
        { text: "The body achieves what the mind believes.", author: "Napoleon Hill" },
        { text: "A champion is defined not by their wins but by how they can recover when they fall.", author: "Serena Williams" },
        { text: "Exercise is king. Nutrition is queen. Put them together and you've got a kingdom.", author: "Jack LaLanne" },
        { text: "The only person you are destined to become is the person you decide to be.", author: "Ralph Waldo Emerson" },
        { text: "Fitness is not about being better than someone else. It's about being better than you used to be.", author: "Unknown" },
        { text: "Success isn't always about greatness. It's about consistency.", author: "Dwayne Johnson" },
    ],
    sleep: [
        { text: "Sleep is the best meditation.", author: "Dalai Lama" },
        { text: "A good laugh and a long sleep are the best cures in the doctor's book.", author: "Irish Proverb" },
        { text: "Your future depends on your dreams, so go to sleep.", author: "Mesut Barazany" },
        { text: "Rest when you're weary. Refresh and renew yourself, your body, your mind, your spirit.", author: "Ralph Marston" },
        { text: "Sleep is that golden chain that ties health and our bodies together.", author: "Thomas Dekker" },
        { text: "The best bridge between despair and hope is a good night's sleep.", author: "E. Joseph Cossman" },
        { text: "Each night, when I go to sleep, I die. And the next morning, when I wake up, I am reborn.", author: "Mahatma Gandhi" },
        { text: "Fatigue is the best pillow.", author: "Benjamin Franklin" },
        { text: "A well-spent day brings happy sleep.", author: "Leonardo da Vinci" },
        { text: "True silence is the rest of the mind, and is to the spirit what sleep is to the body.", author: "William Penn" },
    ],
    leetcode: [
        { text: "First, solve the problem. Then, write the code.", author: "John Johnson" },
        { text: "Every great developer you know got there by solving problems they were unqualified to solve until they actually did it.", author: "Patrick McKenzie" },
        { text: "Programming isn't about what you know; it's about what you can figure out.", author: "Chris Pine" },
        { text: "Simplicity is the soul of efficiency.", author: "Austin Freeman" },
        { text: "Any fool can write code that a computer can understand. Good programmers write code that humans can understand.", author: "Martin Fowler" },
        { text: "Talk is cheap. Show me the code.", author: "Linus Torvalds" },
        { text: "The only way to learn a new programming language is by writing programs in it.", author: "Dennis Ritchie" },
        { text: "Debugging is twice as hard as writing the code in the first place.", author: "Brian Kernighan" },
        { text: "Persistence is very important. You should not give up unless you are forced to give up.", author: "Elon Musk" },
        { text: "The function of good software is to make the complex appear to be simple.", author: "Grady Booch" },
        { text: "Code is like humor. When you have to explain it, it's bad.", author: "Cory House" },
        { text: "In order to be irreplaceable, one must always be different.", author: "Coco Chanel" },
        { text: "What we know is a drop, what we don't know is an ocean.", author: "Isaac Newton" },
        { text: "The best error message is the one that never shows up.", author: "Thomas Fuchs" },
        { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
    ],
    meal: [
        { text: "Let food be thy medicine and medicine be thy food.", author: "Hippocrates" },
        { text: "One cannot think well, love well, sleep well, if one has not dined well.", author: "Virginia Woolf" },
        { text: "Eat breakfast like a king, lunch like a prince, and dinner like a pauper.", author: "Adelle Davis" },
        { text: "He who has health has hope; and he who has hope has everything.", author: "Arabic Proverb" },
        { text: "Good food is the foundation of genuine happiness.", author: "Auguste Escoffier" },
        { text: "When walking, walk. When eating, eat.", author: "Zen Proverb" },
        { text: "Take care of your body with steadfast fidelity.", author: "Goethe" },
        { text: "A healthy outside starts from the inside.", author: "Robert Urich" },
        { text: "The food you eat can be either the safest and most powerful form of medicine or the slowest form of poison.", author: "Ann Wigmore" },
        { text: "Eat well, travel often, and take care of your body.", author: "Unknown" },
    ],
    revision: [
        { text: "Repetition is the mother of learning, the father of action, which makes it the architect of accomplishment.", author: "Zig Ziglar" },
        { text: "Review your goals twice every day in order to be focused on achieving them.", author: "Les Brown" },
        { text: "Practice does not make perfect. Only perfect practice makes perfect.", author: "Vince Lombardi" },
        { text: "The palest ink is better than the best memory.", author: "Chinese Proverb" },
        { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
        { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
        { text: "Don't practice until you get it right. Practice until you can't get it wrong.", author: "Unknown" },
        { text: "Excellence is not a skill. It is an attitude.", author: "Ralph Marston" },
        { text: "What we learn with pleasure we never forget.", author: "Alfred Mercier" },
        { text: "To learn and not to do is really not to learn. To know and not to do is really not to know.", author: "Stephen Covey" },
    ],
    travel: [
        { text: "All truly great thoughts are conceived while walking.", author: "Friedrich Nietzsche" },
        { text: "Walking is man's best medicine.", author: "Hippocrates" },
        { text: "An early-morning walk is a blessing for the whole day.", author: "Henry David Thoreau" },
        { text: "The journey of a thousand miles begins with a single step.", author: "Lao Tzu" },
        { text: "In every walk with nature, one receives far more than he seeks.", author: "John Muir" },
        { text: "Walking is the best possible exercise.", author: "Thomas Jefferson" },
        { text: "Everywhere is within walking distance if you have the time.", author: "Steven Wright" },
        { text: "A walk in nature walks the soul back home.", author: "Mary Davis" },
        { text: "Not all those who wander are lost.", author: "J.R.R. Tolkien" },
        { text: "Adopt the pace of nature: her secret is patience.", author: "Ralph Waldo Emerson" },
    ],
    personal: [
        { text: "Almost everything will work again if you unplug it for a few minutes, including you.", author: "Anne Lamott" },
        { text: "Self-care is not selfish. You cannot serve from an empty vessel.", author: "Eleanor Brown" },
        { text: "Caring for your body, mind, and spirit is your greatest and grandest responsibility.", author: "Deepak Chopra" },
        { text: "You owe yourself the love that you so freely give to other people.", author: "Unknown" },
        { text: "Be gentle with yourself, you're doing the best you can.", author: "Unknown" },
        { text: "The greatest weapon against stress is our ability to choose one thought over another.", author: "William James" },
        { text: "Balance is not something you find, it's something you create.", author: "Jana Kingsford" },
        { text: "You are allowed to be both a masterpiece and a work in progress simultaneously.", author: "Sophia Bush" },
        { text: "Take rest; a field that has rested gives a bountiful crop.", author: "Ovid" },
        { text: "Rest and self-care are so important. When you take time to replenish your spirit, it allows you to serve others from the overflow.", author: "Eleanor Brown" },
    ],
    college: [
        { text: "Computer science is no more about computers than astronomy is about telescopes.", author: "Edsger Dijkstra" },
        { text: "The science of today is the technology of tomorrow.", author: "Edward Teller" },
        { text: "The advance of technology is based on making it fit in so that you don't really even notice it.", author: "Bill Gates" },
        { text: "In theory, there is no difference between theory and practice. But, in practice, there is.", author: "Jan L.A. van de Snepscheut" },
        { text: "Pure mathematics is, in its way, the poetry of logical ideas.", author: "Albert Einstein" },
        { text: "Software is a great combination between artistry and engineering.", author: "Bill Gates" },
        { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb" },
        { text: "Be curious. Read widely. Try new things.", author: "Aaron Swartz" },
        { text: "The difference between ordinary and extraordinary is that little extra.", author: "Jimmy Johnson" },
        { text: "If people do not believe that mathematics is simple, it is only because they do not realize how complicated life is.", author: "John von Neumann" },
        { text: "Technology is best when it brings people together.", author: "Matt Mullenweg" },
        { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
        { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
        { text: "What we know is a drop, what we don't know is an ocean.", author: "Isaac Newton" },
        { text: "The important thing is not to stop questioning. Curiosity has its own reason for existing.", author: "Albert Einstein" },
    ],
};

// Map subject categories to quote pools
function getQuotePool(cat) {
    if (QUOTES[cat]) return QUOTES[cat];
    // College subjects → use 'college' pool
    if (['cse202','cse205','cse276','cse306','mth401','int335','pel132'].includes(cat)) return QUOTES.college;
    return QUOTES.study; // fallback
}

// ============================================================
// TIME & SCHEDULE HELPERS
// ============================================================
function getTodayName() { return DAYS[(new Date().getDay() + 6) % 7]; }
function getTodayIdx() { return (new Date().getDay() + 6) % 7; }
function getCurrentMinutes() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
}
function getCurrentEvent() {
    const events = schedule[getTodayName()] || [];
    const nowMin = getCurrentMinutes();
    return events.find(ev => nowMin >= toMin(ev.start) && nowMin < toMin(ev.end)) || null;
}
function getNextEvent() {
    const events = schedule[getTodayName()] || [];
    const nowMin = getCurrentMinutes();
    return events.find(ev => toMin(ev.start) > nowMin) || null;
}

// ============================================================
// DASHBOARD
// ============================================================
function updateDashboard() {
    const now = new Date();
    document.getElementById('dash-date').textContent = now.toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    const h = now.getHours() % 12 || 12;
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    document.getElementById('dash-clock').textContent = `${h}:${m}:${s} ${now.getHours() >= 12 ? 'PM' : 'AM'}`;

    const current = getCurrentEvent();
    const nowTitle = document.getElementById('dash-now-title');
    const nowTime = document.getElementById('dash-now-time');
    if (current) {
        const cat = CATEGORIES[current.cat];
        nowTitle.innerHTML = `<span class="cat-dot" style="background:${cat.color}"></span>${current.title}`;
        nowTime.textContent = `${to12h(current.start)} – ${to12h(current.end)}${current.detail ? '  ·  ' + current.detail : ''}`;
    } else {
        nowTitle.innerHTML = 'No scheduled activity';
        nowTime.textContent = '';
    }

    const next = getNextEvent();
    const nextTitle = document.getElementById('dash-next-title');
    const nextTime = document.getElementById('dash-next-time');
    if (next) {
        const cat = CATEGORIES[next.cat];
        const minsUntil = toMin(next.start) - getCurrentMinutes();
        const hrs = Math.floor(minsUntil / 60);
        const mins = minsUntil % 60;
        const untilStr = hrs > 0 ? `in ${hrs}h ${mins}m` : `in ${mins} min`;
        nextTitle.innerHTML = `<span class="cat-dot" style="background:${cat.color}"></span>${next.title}`;
        nextTime.textContent = `${to12h(next.start)} – ${to12h(next.end)}  ·  starts ${untilStr}`;
    } else {
        nextTitle.innerHTML = 'Nothing else today';
        nextTime.textContent = 'Rest well! 🌙';
    }
}

// ============================================================
// MOTIVATIONAL QUOTES
// ============================================================
let lastQuoteCat = null;

function showQuote(forceNewCat) {
    const current = getCurrentEvent();
    const cat = current ? current.cat : 'study';
    const pool = getQuotePool(cat);

    // Pick a random quote, different from last if possible
    let idx = Math.floor(Math.random() * pool.length);
    const quote = pool[idx];

    const textEl = document.getElementById('quote-text');
    const authorEl = document.getElementById('quote-author');

    // Fade transition
    textEl.style.opacity = '0';
    authorEl.style.opacity = '0';

    setTimeout(() => {
        textEl.textContent = quote.text;
        authorEl.textContent = quote.author;
        textEl.style.opacity = '1';
        authorEl.style.opacity = '1';
    }, 300);

    lastQuoteCat = cat;
}

// ============================================================
// LEGEND (clickable — full B&W filter)
// ============================================================
let activeFilter = null;

function renderLegend() {
    const el = document.getElementById('legend');
    const usedCats = new Set();
    Object.values(schedule).forEach(dayEvents => dayEvents.forEach(ev => usedCats.add(ev.cat)));

    const order = ['sleep','prayer','study','revision','leetcode','meal','travel','sports','personal',
                   'cse202','cse205','cse276','cse306','mth401','int335','pel132'];

    order.forEach(key => {
        if (!usedCats.has(key)) return;
        const cat = CATEGORIES[key];
        const item = document.createElement('div');
        item.className = 'legend-item';
        item.dataset.cat = key;
        item.innerHTML = `<span class="legend-dot" style="background:${cat.color}"></span>${cat.label}`;
        item.addEventListener('click', () => handleLegendClick(key, item));
        el.appendChild(item);
    });
}

function handleLegendClick(catKey, itemEl) {
    const grid = document.querySelector('.timetable-grid');
    const allCards = document.querySelectorAll('.event-card');
    const allLegendItems = document.querySelectorAll('.legend-item');

    if (activeFilter === catKey) {
        // Deselect
        activeFilter = null;
        grid.classList.remove('has-filter');
        allCards.forEach(c => c.classList.remove('highlighted'));
        allLegendItems.forEach(li => li.classList.remove('active'));
        return;
    }

    activeFilter = catKey;
    grid.classList.add('has-filter');
    allLegendItems.forEach(li => li.classList.remove('active'));
    itemEl.classList.add('active');

    let firstMatch = null;
    allCards.forEach(card => {
        if (card.dataset.cat === catKey) {
            card.classList.add('highlighted');
            if (!firstMatch) firstMatch = card;
        } else {
            card.classList.remove('highlighted');
        }
    });

    if (firstMatch) {
        const scrollContainer = document.getElementById('timetable-scroll');
        const containerRect = scrollContainer.getBoundingClientRect();
        const cardRect = firstMatch.getBoundingClientRect();
        scrollContainer.scrollTo({
            top: cardRect.top - containerRect.top + scrollContainer.scrollTop - 80,
            behavior: 'smooth'
        });
    }
}

// ============================================================
// TIMETABLE
// ============================================================
function renderTimetable() {
    const container = document.getElementById('timetable-scroll');
    const grid = document.createElement('div');
    grid.className = 'timetable-grid';

    // Time Axis
    const timeAxis = document.createElement('div');
    timeAxis.className = 'time-axis';
    const taxHeader = document.createElement('div');
    taxHeader.className = 'time-axis-header';
    taxHeader.innerHTML = '<span>Time</span>';
    timeAxis.appendChild(taxHeader);

    const taxBody = document.createElement('div');
    taxBody.className = 'time-axis-body';
    taxBody.style.height = BODY_HEIGHT + 'px';

    for (let m = SCHEDULE_START; m <= SCHEDULE_END; m += 30) {
        const h = Math.floor(m / 60);
        const min = m % 60;
        const mark = document.createElement('div');
        mark.className = 'time-mark' + (min === 0 ? ' on-hour' : '');
        mark.style.top = ((m - SCHEDULE_START) * PX_PER_MIN) + 'px';
        mark.textContent = `${h % 12 || 12}:${String(min).padStart(2,'0')} ${h >= 12 ? 'PM' : 'AM'}`;
        taxBody.appendChild(mark);
    }
    timeAxis.appendChild(taxBody);
    grid.appendChild(timeAxis);

    // Days
    const daysWrap = document.createElement('div');
    daysWrap.className = 'days-container';
    const todayIdx = getTodayIdx();

    DAYS.forEach((dayName, di) => {
        const col = document.createElement('div');
        col.className = 'day-col';

        const header = document.createElement('div');
        header.className = 'day-header' + (di === todayIdx ? ' today' : '');
        header.innerHTML = `<span class="day-abbr">${DAY_ABBR[di]}</span><span class="day-full">${dayName}</span>`;
        col.appendChild(header);

        const body = document.createElement('div');
        body.className = 'day-body';
        body.style.height = BODY_HEIGHT + 'px';

        // Gridlines
        for (let m = SCHEDULE_START; m <= SCHEDULE_END; m += 60) {
            const line = document.createElement('div');
            line.className = 'hour-line';
            line.style.top = ((m - SCHEDULE_START) * PX_PER_MIN) + 'px';
            body.appendChild(line);
        }
        for (let m = SCHEDULE_START + 30; m <= SCHEDULE_END; m += 60) {
            const line = document.createElement('div');
            line.className = 'half-hour-line';
            line.style.top = ((m - SCHEDULE_START) * PX_PER_MIN) + 'px';
            body.appendChild(line);
        }

        // Events
        const events = schedule[dayName] || [];
        events.forEach((ev, idx) => {
            const startMin = toMin(ev.start);
            const endMin = toMin(ev.end);
            const top = (startMin - SCHEDULE_START) * PX_PER_MIN;
            const height = (endMin - startMin) * PX_PER_MIN;

            const card = document.createElement('div');
            card.className = `event-card ${CATEGORIES[ev.cat].css}`;
            card.dataset.cat = ev.cat;
            card.style.top = top + 'px';
            card.style.height = height + 'px';
            card.style.animationDelay = (idx * 0.035) + 's';

            const timeStr = `${to12h(ev.start)} – ${to12h(ev.end)}`;

            if (height < 35) {
                card.innerHTML = `<div class="ev-title">${ev.title}</div>`;
            } else if (height < 60) {
                card.innerHTML = `<div class="ev-title">${ev.title}</div><div class="ev-time">${timeStr}</div>`;
            } else {
                card.innerHTML = `<div class="ev-title">${ev.title}</div>${ev.detail ? `<div class="ev-detail">${ev.detail}</div>` : ''}<div class="ev-time">${timeStr}</div>`;
            }
            card.title = `${ev.title}\n${timeStr}${ev.detail ? '\n' + ev.detail : ''}`;
            body.appendChild(card);
        });

        // Now line
        if (di === todayIdx) {
            const nowMin = getCurrentMinutes();
            if (nowMin >= SCHEDULE_START && nowMin <= SCHEDULE_END) {
                const nowLine = document.createElement('div');
                nowLine.className = 'now-line';
                nowLine.id = 'now-line';
                nowLine.style.top = ((nowMin - SCHEDULE_START) * PX_PER_MIN) + 'px';
                body.appendChild(nowLine);
            }
        }

        col.appendChild(body);
        daysWrap.appendChild(col);
    });

    grid.appendChild(daysWrap);
    container.appendChild(grid);

    // Auto-scroll
    const nowMin = getCurrentMinutes();
    if (nowMin >= SCHEDULE_START && nowMin <= SCHEDULE_END) {
        requestAnimationFrame(() => {
            container.scrollTop = Math.max(0, (nowMin - SCHEDULE_START - 90) * PX_PER_MIN);
        });
    }
}

function renderDaySelector() {
    const selector = document.getElementById('day-selector');
    const todayIdx = getTodayIdx();
    const columns = document.querySelectorAll('.day-col');
    
    // Set initially active column to today
    columns.forEach((col, idx) => {
        if (idx === todayIdx) col.classList.add('mobile-active');
        else col.classList.remove('mobile-active');
    });

    DAYS.forEach((dayName, idx) => {
        const btn = document.createElement('button');
        btn.className = 'day-tab' + (idx === todayIdx ? ' active is-today' : '');
        btn.innerHTML = `${DAY_ABBR[idx]}<span class="tab-day-name">${dayName}</span>`;
        
        btn.addEventListener('click', () => {
            // Update tabs
            document.querySelectorAll('.day-tab').forEach(t => t.classList.remove('active'));
            btn.classList.add('active');
            
            // Update columns
            columns.forEach((col, colIdx) => {
                if (idx === colIdx) col.classList.add('mobile-active');
                else col.classList.remove('mobile-active');
            });
            
            // Scroll tab into view if needed
            btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        });
        
        selector.appendChild(btn);
    });

    // Scroll active tab into view initially
    setTimeout(() => {
        const activeTab = selector.querySelector('.active');
        if (activeTab) {
            activeTab.scrollIntoView({ block: 'nearest', inline: 'center' });
        }
    }, 100);
}

function updateNowLine() {
    const line = document.getElementById('now-line');
    if (!line) return;
    const nowMin = getCurrentMinutes();
    if (nowMin >= SCHEDULE_START && nowMin <= SCHEDULE_END) {
        line.style.top = ((nowMin - SCHEDULE_START) * PX_PER_MIN) + 'px';
    }
}

// ============================================================
// QUOTE AUTO-SYNC — changes when activity changes
// ============================================================
let prevActivityCat = null;

function syncQuoteWithActivity() {
    const current = getCurrentEvent();
    const cat = current ? current.cat : null;
    if (cat !== prevActivityCat) {
        prevActivityCat = cat;
        showQuote();
    }
}

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    renderLegend();
    renderTimetable();
    renderDaySelector();
    updateDashboard();
    showQuote();

    // Refresh button
    document.getElementById('quote-refresh').addEventListener('click', () => showQuote());

    // Live updates every second
    setInterval(() => {
        updateDashboard();
        updateNowLine();
        syncQuoteWithActivity();
    }, 1000);
});

window.forceTimetableScroll = function() {
    updateNowLine();
    const todayIndex = new Date().getDay() || 7;
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const todayName = days[todayIndex - 1];
    
    // Switch to today's tab
    const tabs = document.querySelectorAll('.day-tab');
    tabs.forEach(t => {
        if (t.innerText === todayName) {
            t.click();
        }
    });
};
