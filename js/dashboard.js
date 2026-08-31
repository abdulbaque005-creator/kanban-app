/**
 * Dashboard Controller — Pomodoro, Habits, Journal, Schedule, Greeting
 */
class DashboardController {
  constructor(app) {
    this.app = app;
    const focusMins = parseInt(localStorage.getItem('mdl_focus_duration') || '25');
    this.pomoInterval = null;
    this.pomoRunning = false;
    this.pomoSeconds = focusMins * 60;
    this.pomoTotal = focusMins * 60;
    this.pomoMode = 'focus'; // 'focus' or 'break'
    this.totalFocusMinutes = parseInt(localStorage.getItem('mdl_focus_mins') || '0');

    this.defaultHabits = [
      { id: 'h1', emoji: '💧', name: 'Drink 8 glasses of water', streak: 0 },
      { id: 'h2', emoji: '🏋️', name: 'Exercise 30 minutes', streak: 0 },
      { id: 'h3', emoji: '📖', name: 'Read for 20 minutes', streak: 0 },
      { id: 'h4', emoji: '🧘', name: 'Meditate', streak: 0 },
      { id: 'h5', emoji: '😴', name: 'Sleep before midnight', streak: 0 }
    ];

    this.quotes = [
      '"The secret of getting ahead is getting started." — Mark Twain',
      '"It always seems impossible until it\'s done." — Nelson Mandela',
      '"Do what you can, with what you have, where you are." — Theodore Roosevelt',
      '"Your time is limited, don\'t waste it living someone else\'s life." — Steve Jobs',
      '"Start where you are. Use what you have. Do what you can." — Arthur Ashe',
      '"The only way to do great work is to love what you do." — Steve Jobs',
      '"Believe you can and you\'re halfway there." — Theodore Roosevelt',
      '"Small daily improvements are the key to staggering long-term results." — Unknown',
      '"Don\'t watch the clock; do what it does. Keep going." — Sam Levenson',
      '"Success is the sum of small efforts repeated day in and day out." — Robert Collier',
      '"Discipline is the bridge between goals and accomplishment." — Jim Rohn',
      '"The best time to plant a tree was 20 years ago. The second best time is now." — Chinese Proverb'
    ];
  }

  init() {
    this.initProfile();
    this.updateGreeting();
    this.initPomodoro();
    this.initHabits();
    this.initJournal();
    this.updateSchedule();
    this.updateStats();
    this.initStore();
  }

  // ============================================
  // Greeting Banner
  // ============================================
  updateGreeting() {
    const hour = new Date().getHours();
    let greeting, emoji;
    if (hour < 6)       { greeting = 'Good Night'; emoji = '🌙'; }
    else if (hour < 12) { greeting = 'Good Morning'; emoji = '☀️'; }
    else if (hour < 17) { greeting = 'Good Afternoon'; emoji = '🌤️'; }
    else if (hour < 21) { greeting = 'Good Evening'; emoji = '🌅'; }
    else                { greeting = 'Good Night'; emoji = '🌙'; }

    let name = this.profileData?.name || localStorage.getItem('kanban_display_name') || localStorage.getItem('kanban_user') || 'Friend';
    let displayUsername = this.profileData?.username || localStorage.getItem('kanban_user');
    
    if (localStorage.getItem('mdl_equipped_username') === 'username-pro') {
       name += ' (PRO)';
    } else if (localStorage.getItem('mdl_equipped_username') === 'username-legend') {
       name += ' (LEGEND)';
    }
    if (localStorage.getItem('mdl_badge_vip') === 'true') {
       displayUsername += ' ✨VIP';
    }

    const el = document.getElementById('dash-greeting-text');
    if (el) el.innerText = `${greeting}, ${name} ${emoji}`;

    // Also update sidebar profile
    const sidebarName = document.getElementById('sidebar-user-name');
    if (sidebarName) sidebarName.innerText = name;
    const sidebarRole = document.getElementById('sidebar-user-role');
    if (sidebarRole && displayUsername) sidebarRole.innerText = '@' + displayUsername;

    const subEl = document.getElementById('dash-greeting-sub');
    if (subEl) {
      const today = new Date();
      const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });
      const dateStr = today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      subEl.innerText = `Happy ${dayName}! It's ${dateStr}. Let's make it count!`;
    }

    const quoteEl = document.getElementById('dash-quote');
    if (quoteEl) {
      const randomQuote = this.quotes[Math.floor(Math.random() * this.quotes.length)];
      quoteEl.innerText = randomQuote;
    }
  }

  // ============================================
  // Stats
  // ============================================
  updateStats() {
    const cards = this.app.board.cards;
    const today = new Date().toLocaleDateString('en-CA');

    const todayCards = cards.filter(c => {
      const d = c.dueDate || (c.createdAt ? c.createdAt.substring(0, 10) : '');
      return d === today;
    });

    const total = todayCards.length;
    const done = todayCards.filter(c => c.columnId === 'done').length;
    const productivity = total > 0 ? Math.round((done / total) * 100) : 0;

    const el = (id, val) => { const e = document.getElementById(id); if (e) e.innerText = val; };
    el('stat-total', total);
    el('stat-done', done);
    el('stat-streak', productivity + '%');
    el('stat-focus', this.totalFocusMinutes + 'm');
    
    // Update the Rewards & Streak widget
    el('widget-streak', (this.app.loginStreak || 0) + ' 🔥');
    el('widget-coins', (this.app.coins || 0) + ' 🪙');
    
    this.renderCalendar();
  }
  
  renderCalendar() {
    const calEl = document.getElementById('streak-calendar');
    const statsEl = document.getElementById('activity-stats');
    if (!calEl) return;
    
    let loginDates = [];
    try { loginDates = JSON.parse(localStorage.getItem('mdl_login_dates') || '[]'); } catch(e) {}
    
    // Setup for 28 days (4 weeks) ending on today
    const today = new Date();
    today.setHours(0,0,0,0);
    
    let html = '';
    let loginCount = 0;
    
    // Generate 28 boxes
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = d.toLocaleDateString('en-CA');
      
      const isLogin = loginDates.includes(dateStr);
      if (isLogin) loginCount++;
      
      const bgColor = isLogin ? 'var(--accent-primary)' : 'var(--bg-column)';
      const tooltip = isLogin ? `Logged in on ${dateStr}` : `Missed on ${dateStr}`;
      const opacity = isLogin ? '1' : '0.5';
      
      html += `<div title="${tooltip}" style="aspect-ratio: 1; border-radius: 4px; background: ${bgColor}; opacity: ${opacity}; transition: opacity 0.2s;"></div>`;
    }
    
    calEl.innerHTML = html;
    if (statsEl) statsEl.innerText = `${loginCount} / 28 Days`;
  }

  // ============================================
  // Pomodoro Timer
  // ============================================
  initPomodoro() {
    const startBtn = document.getElementById('pomo-start');
    const resetBtn = document.getElementById('pomo-reset');
    const breakBtn = document.getElementById('pomo-break');

    if (startBtn) startBtn.addEventListener('click', () => this.togglePomodoro());
    if (resetBtn) resetBtn.addEventListener('click', () => this.resetPomodoro());
    if (breakBtn) breakBtn.addEventListener('click', () => this.switchPomoMode());

    // Direct Custom Set Button
    const applyBtn = document.getElementById('btn-apply-pomo-custom');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        const focusInput = document.getElementById('pomo-custom-focus');
        const breakInput = document.getElementById('pomo-custom-break');
        const focusVal = parseInt(focusInput.value) || 25;
        const breakVal = parseInt(breakInput.value) || 5;

        localStorage.setItem('mdl_focus_duration', focusVal.toString());
        localStorage.setItem('mdl_break_duration', breakVal.toString());

        this.applyTimerSettings();
      });
    }

    // Quick Preset Chips (15m, 20m, 25m, 45m, 60m)
    document.querySelectorAll('.pomo-preset-btn').forEach(chip => {
      chip.addEventListener('click', () => {
        const mins = parseInt(chip.dataset.mins);
        if (!mins) return;

        document.querySelectorAll('.pomo-preset-btn').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        const focusInput = document.getElementById('pomo-custom-focus');
        if (focusInput) focusInput.value = mins;

        localStorage.setItem('mdl_focus_duration', mins.toString());
        this.applyTimerSettings();
      });
    });

    this.applyTimerSettings();
  }

  applyTimerSettings() {
    if (this.pomoRunning) return;
    const focusMins = parseInt(localStorage.getItem('mdl_focus_duration') || '25');
    const breakMins = parseInt(localStorage.getItem('mdl_break_duration') || '5');

    const focusInput = document.getElementById('pomo-custom-focus');
    const breakInput = document.getElementById('pomo-custom-break');
    if (focusInput) focusInput.value = focusMins;
    if (breakInput) breakInput.value = breakMins;

    if (this.pomoMode === 'focus') {
      this.pomoTotal = focusMins * 60;
    } else {
      this.pomoTotal = breakMins * 60;
    }
    this.pomoSeconds = this.pomoTotal;
    this.renderPomoTime();
    this.renderPomoRing();
  }

  togglePomodoro() {
    const btn = document.getElementById('pomo-start');
    if (this.pomoRunning) {
      clearInterval(this.pomoInterval);
      this.pomoRunning = false;
      if (btn) { btn.innerText = 'Start'; btn.classList.add('active'); }
    } else {
      this.pomoRunning = true;
      if (btn) { btn.innerText = 'Pause'; btn.classList.remove('active'); }
      this.pomoInterval = setInterval(() => {
        this.pomoSeconds--;
        if (this.pomoSeconds <= 0) {
          clearInterval(this.pomoInterval);
          this.pomoRunning = false;
          if (btn) { btn.innerText = 'Start'; btn.classList.add('active'); }

          if (this.pomoMode === 'focus') {
            this.totalFocusMinutes += Math.round(this.pomoTotal / 60);
            localStorage.setItem('mdl_focus_mins', this.totalFocusMinutes.toString());
            this.updateStats();
          }

          const showAlert = localStorage.getItem('mdl_timer_alert') !== 'false';
          if (showAlert) {
            alert(this.pomoMode === 'focus' ? '🎉 Focus session finished! Time for a well-deserved break.' : '🔔 Break time is over! Ready to focus again?');
          }

          // Auto-switch mode
          this.switchPomoMode();
          return;
        }
        this.renderPomoTime();
        this.renderPomoRing();
      }, 1000);
    }
  }

  resetPomodoro() {
    clearInterval(this.pomoInterval);
    this.pomoRunning = false;
    this.pomoSeconds = this.pomoTotal;
    const btn = document.getElementById('pomo-start');
    if (btn) { btn.innerText = 'Start'; btn.classList.add('active'); }
    this.renderPomoTime();
    this.renderPomoRing();
  }

  switchPomoMode() {
    const breakBtn = document.getElementById('pomo-break');
    const labelEl = document.getElementById('pomo-label');
    const focusMins = parseInt(localStorage.getItem('mdl_focus_duration') || '25');
    const breakMins = parseInt(localStorage.getItem('mdl_break_duration') || '5');

    if (this.pomoMode === 'focus') {
      this.pomoMode = 'break';
      this.pomoTotal = breakMins * 60;
      if (breakBtn) breakBtn.innerText = 'Focus';
      if (labelEl) labelEl.innerText = 'Break';
    } else {
      this.pomoMode = 'focus';
      this.pomoTotal = focusMins * 60;
      if (breakBtn) breakBtn.innerText = 'Break';
      if (labelEl) labelEl.innerText = 'Focus';
    }
    this.resetPomodoro();
  }

  renderPomoTime() {
    const el = document.getElementById('pomo-time');
    if (!el) return;
    const mins = Math.floor(this.pomoSeconds / 60);
    const secs = this.pomoSeconds % 60;
    el.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  renderPomoRing() {
    const ring = document.getElementById('pomo-ring');
    if (!ring) return;
    const circumference = 2 * Math.PI * 70; // r=70
    const progress = this.pomoTotal > 0 ? (this.pomoTotal - this.pomoSeconds) / this.pomoTotal : 0;
    ring.style.strokeDashoffset = circumference * (1 - progress);
  }

  // ============================================
  // Habit Tracker
  // ============================================
  initHabits() {
    const today = new Date().toLocaleDateString('en-CA');
    const savedKey = `mdl_habits_${today}`;
    let saved = JSON.parse(localStorage.getItem(savedKey) || 'null');

    if (!saved) {
      // Check master custom habits list or default
      const customList = JSON.parse(localStorage.getItem('mdl_custom_habits') || 'null');
      const baseHabits = customList || this.defaultHabits;
      saved = baseHabits.map(h => ({ ...h, checked: false }));
    }

    // Toggle Add Habit Form
    const addBtn = document.getElementById('btn-add-habit');
    const form = document.getElementById('add-habit-form');
    const saveBtn = document.getElementById('btn-save-habit');

    if (addBtn && form) {
      addBtn.onclick = () => {
        form.style.display = form.style.display === 'none' ? 'flex' : 'none';
      };
    }

    if (saveBtn) {
      saveBtn.onclick = () => {
        const emoji = document.getElementById('habit-emoji-input').value.trim() || '✨';
        const name = document.getElementById('habit-name-input').value.trim();

        if (!name) return;

        const newHabit = { id: 'h_' + Date.now(), emoji, name, streak: 0, checked: false };
        saved.push(newHabit);
        localStorage.setItem(savedKey, JSON.stringify(saved));

        // Save master list
        const customList = JSON.parse(localStorage.getItem('mdl_custom_habits') || JSON.stringify(this.defaultHabits));
        customList.push(newHabit);
        localStorage.setItem('mdl_custom_habits', JSON.stringify(customList));

        document.getElementById('habit-name-input').value = '';
        form.style.display = 'none';

        this.renderHabits(saved, savedKey);
      };
    }

    this.renderHabits(saved, savedKey);
  }

  renderHabits(habits, saveKey) {
    const container = document.getElementById('dash-habits');
    if (!container) return;
    container.innerHTML = '';

    habits.forEach((habit, i) => {
      const row = document.createElement('div');
      row.className = 'habit-row';
      row.innerHTML = `
        <span class="habit-emoji">${habit.emoji}</span>
        <span class="habit-name">${habit.name}</span>
        <span class="habit-streak">${habit.streak > 0 ? '🔥 ' + habit.streak + 'd' : ''}</span>
        <input type="checkbox" class="habit-check" ${habit.checked ? 'checked' : ''}>
        <button class="btn btn-icon btn-del-habit" style="width:22px;height:22px;opacity:0.4;margin-left:4px;" title="Delete habit"><i data-lucide="trash-2" style="width:12px;height:12px;"></i></button>
      `;

      const checkbox = row.querySelector('.habit-check');
      checkbox.addEventListener('change', () => {
        habits[i].checked = checkbox.checked;
        localStorage.setItem(saveKey, JSON.stringify(habits));
      });

      const delBtn = row.querySelector('.btn-del-habit');
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        habits.splice(i, 1);
        localStorage.setItem(saveKey, JSON.stringify(habits));
        this.renderHabits(habits, saveKey);
      });

      container.appendChild(row);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  // ============================================
  // Quick Journal
  // ============================================
  initJournal() {
    const dateEl = document.getElementById('journal-date');
    if (dateEl) {
      dateEl.innerText = new Date().toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric'
      });
    }

    const saveBtn = document.getElementById('journal-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.saveJournalEntry());
    }

    this.renderJournalEntries();
  }

  saveJournalEntry() {
    const input = document.getElementById('journal-input');
    if (!input || !input.value.trim()) return;

    const entries = JSON.parse(localStorage.getItem('mdl_journal') || '[]');
    entries.unshift({
      date: new Date().toLocaleString('en-US', {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      }),
      text: input.value.trim()
    });

    // Keep only last 20 entries
    if (entries.length > 20) entries.length = 20;
    localStorage.setItem('mdl_journal', JSON.stringify(entries));
    input.value = '';
    this.renderJournalEntries();
  }

  renderJournalEntries() {
    const container = document.getElementById('journal-entries');
    if (!container) return;

    const entries = JSON.parse(localStorage.getItem('mdl_journal') || '[]');
    container.innerHTML = entries.slice(0, 5).map(e => `
      <div class="journal-entry-item">
        <div class="je-date">${e.date}</div>
        ${e.text}
      </div>
    `).join('');
  }

  // ============================================
  // Today's Schedule
  // ============================================
  updateSchedule() {
    const container = document.getElementById('dash-schedule');
    if (!container) return;

    const today = new Date().toLocaleDateString('en-CA');
    const cards = this.app.board.cards;

    const scheduled = cards.filter(c => {
      const d = c.dueDate || (c.createdAt ? c.createdAt.substring(0, 10) : '');
      return d === today && (c.startTime || c.dueTime);
    }).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

    if (scheduled.length === 0) {
      container.innerHTML = '<div class="schedule-empty">No scheduled tasks for today yet. Add tasks with a time!</div>';
      return;
    }

    container.innerHTML = scheduled.map(card => {
      const time = card.startTime || card.dueTime || '';
      // Convert 24h to 12h for display
      let displayTime = time;
      if (time) {
        const [h, m] = time.split(':');
        const hour = parseInt(h);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const h12 = hour % 12 || 12;
        displayTime = `${h12}:${m} ${ampm}`;
      }

      const estStr = card.estimate ? `${card.estimate}m` : '';

      return `
        <div class="schedule-item">
          <span class="schedule-time">${displayTime}</span>
          <div class="schedule-divider"></div>
          <span class="schedule-title">${card.title}</span>
          ${estStr ? `<span class="schedule-estimate">${estStr}</span>` : ''}
        </div>
      `;
    }).join('');
  }

  updateStoreWallet() {
    const coinsEl = document.getElementById('dash-reward-coins');
    const storeCoinsEl = document.getElementById('store-coins');
    const storeWalletCoins = document.getElementById('store-wallet-coins');
    const storeWalletSpent = document.getElementById('store-wallet-spent');
    
    let coins = 0;
    let spent = 0;
    
    if (window.app) {
       coins = window.app.getCoins();
       spent = window.app.coinsSpent || parseInt(localStorage.getItem('mdl_coins_spent') || '0', 10);
    } else {
       coins = parseInt(localStorage.getItem('mdl_coins') || '0', 10);
       spent = parseInt(localStorage.getItem('mdl_coins_spent') || '0', 10);
    }
    
    if (coinsEl) coinsEl.innerText = coins;
    if (storeCoinsEl) storeCoinsEl.innerText = coins;
    if (storeWalletCoins) storeWalletCoins.innerText = coins;
    if (storeWalletSpent) storeWalletSpent.innerText = spent;
    
    this.updateStoreHistory();
  }

  updateStoreHistory() {
    const listEl = document.getElementById('store-history-list');
    if (!listEl) return;
    
    let history = [];
    if (window.app && typeof window.app.getRewardHistory === 'function') {
      history = window.app.getRewardHistory();
    } else {
      history = JSON.parse(localStorage.getItem('mdl_reward_history') || '[]');
    }
    
    if (history.length === 0) {
      listEl.innerHTML = '<div style="color: var(--text-muted); font-size: 13px; text-align: center; margin-top: 20px;">No history yet. Start completing tasks to earn coins!</div>';
      return;
    }
    
    listEl.innerHTML = history.map(item => {
      const isPositive = item.amount > 0;
      const color = isPositive ? 'var(--accent-green)' : 'var(--accent-pink)';
      const sign = isPositive ? '+' : '';
      const dateStr = new Date(item.date).toLocaleDateString();
      
      return `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: var(--bg-column); border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);">
          <div>
            <div style="font-size: 13px; color: var(--text-primary); font-weight: 500;">${item.reason}</div>
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${dateStr}</div>
          </div>
          <div style="font-weight: bold; color: ${color};">
            ${sign}${item.amount} 🪙
          </div>
        </div>
      `;
    }).join('');
  }

  // ============================================
  // Rewards Store Logic
  // ============================================
  initStore() {
    this.updateStoreWallet();
    
    if (window.app) {
      const originalSync = this.syncProfileFromUser.bind(this);
      this.syncProfileFromUser = (u) => {
        originalSync(u);
        this.updateStoreWallet();
      };
    }

    let owned = [];
    try {
      owned = JSON.parse(localStorage.getItem('mdl_owned_items') || '[]');
    } catch(e) {}
    
    // Change already owned items to "Equip"
    document.querySelectorAll('.btn-buy').forEach(btn => {
       if (owned.includes(btn.dataset.itemId)) {
          btn.innerText = 'Equip';
          btn.classList.remove('btn-buy');
          btn.classList.add('btn-equip');
       }
    });
  }

  equipItem(itemId) {
      if (itemId.startsWith('avatar-')) {
         localStorage.setItem('mdl_equipped_avatar', itemId);
         this.updateProfileView();
         this.updateGreeting();
      } else if (itemId.startsWith('username-')) {
         localStorage.setItem('mdl_equipped_username', itemId);
         this.updateGreeting();
      } else if (itemId === 'badge-vip') {
         localStorage.setItem('mdl_badge_vip', 'true');
         this.updateGreeting();
      } else if (itemId.startsWith('theme-')) {
         localStorage.setItem('kanban_theme', itemId);
         document.documentElement.setAttribute('data-theme', itemId);
      }
  }

  showCustomAlert(icon, title, message, isConfirm, onConfirm) {
    const modal = document.getElementById('modal-custom-alert');
    if (!modal) return;
    
    document.getElementById('custom-alert-icon').innerText = icon;
    document.getElementById('custom-alert-title').innerText = title;
    document.getElementById('custom-alert-message').innerText = message;
    
    const btnCancel = document.getElementById('btn-custom-alert-cancel');
    const btnConfirm = document.getElementById('btn-custom-alert-confirm');
    
    // Clear old listeners
    const newCancel = btnCancel.cloneNode(true);
    const newConfirm = btnConfirm.cloneNode(true);
    btnCancel.parentNode.replaceChild(newCancel, btnCancel);
    btnConfirm.parentNode.replaceChild(newConfirm, btnConfirm);
    
    if (isConfirm) {
      newCancel.style.display = 'block';
      newConfirm.innerText = 'Yes, Confirm';
      newCancel.addEventListener('click', () => modal.style.display = 'none');
    } else {
      newCancel.style.display = 'none';
      newConfirm.innerText = 'OK';
    }
    
    newConfirm.addEventListener('click', () => {
      modal.style.display = 'none';
      if (isConfirm && onConfirm) onConfirm();
    });
    
    modal.style.display = 'flex';
  }

  // ============================================
  // Direct Button Handlers (Bypass Event Delegation)
  saveEditProfile() {
    const tempImg = document.getElementById('temp-profile-pic');
    const modalEdit = document.getElementById('modal-edit-profile');
    const updatedData = {
      identifier: window.app?.currentUser?.identifier,
      username: document.getElementById('edit-profile-username')?.value,
      name: document.getElementById('edit-profile-name')?.value,
      bio: document.getElementById('edit-profile-bio')?.value,
      dob: document.getElementById('edit-profile-dob')?.value,
    };
    if (tempImg) updatedData.profilePic = tempImg.src;
    
    if (updatedData.identifier) {
      try {
         // Save directly to kanban_users in localStorage
         let users = {};
         try {
           users = JSON.parse(localStorage.getItem('kanban_users') || '{}');
         } catch(e) {}
         
         if (users[updatedData.identifier]) {
             users[updatedData.identifier] = { ...users[updatedData.identifier], ...updatedData };
             localStorage.setItem('kanban_users', JSON.stringify(users));
             
             // Update active session values
             window.app.currentUser = users[updatedData.identifier];
             if (updatedData.name) localStorage.setItem('kanban_display_name', updatedData.name);
             
             this.syncProfileFromUser(window.app.currentUser);
             this.updateGreeting();
         }
         if (modalEdit) modalEdit.style.display = 'none';
      } catch(err) {
         console.error('Update profile error', err);
      }
    } else {
       this.profileData = { ...this.profileData, ...updatedData };
       this.updateProfileView();
       this.updateGreeting();
       if (modalEdit) modalEdit.style.display = 'none';
    }
  }

  // ============================================

  openEditProfile() {
    const modalEdit = document.getElementById('modal-edit-profile');
    if (!modalEdit) return;
    
    const usernameEl = document.getElementById('edit-profile-username');
    if (usernameEl) usernameEl.value = this.profileData.username || window.app?.currentUser?.identifier || '';
    
    const nameEl = document.getElementById('edit-profile-name');
    if (nameEl) nameEl.value = this.profileData.name || '';
    
    const bioEl = document.getElementById('edit-profile-bio');
    if (bioEl) bioEl.value = this.profileData.bio || '';
    
    const dobEl = document.getElementById('edit-profile-dob');
    if (dobEl) dobEl.value = this.profileData.dob || '';
    
    const previewImg = document.getElementById('edit-profile-img-preview');
    if (previewImg) {
      if (this.profileData.profilePic) {
        previewImg.innerHTML = `<img src="${this.profileData.profilePic}" style="width:100%; height:100%; object-fit:cover;">`;
      } else {
        previewImg.innerHTML = '👤';
      }
    }
    modalEdit.style.display = 'flex';
  }

  buyItem(btn) {
    if (btn.classList.contains('btn-equip')) {
       this.equipItem(btn.dataset.itemId);
       this.showCustomAlert('✅', 'Equipped!', 'Your reward has been equipped.', false);
       return;
    }

    const itemId = btn.dataset.itemId;
    const price = parseInt(btn.dataset.price);
    const user = window.app?.currentUser;
    
    if (!user) {
      this.showCustomAlert('⚠️', 'Sign In Required', 'Please sign in to access the reward store.', false);
      return;
    }
    
    this.showCustomAlert('🎁', 'Confirm Purchase', `Do you want to redeem ${itemId} for ${price} coins?`, true, async () => {
      if (window.app.getCoins() >= price) {
        try {
          // Deduct coins locally via app
          window.app.spendCoins(price, `Purchased ${itemId}`);
          
          // Add to owned items
          let owned = JSON.parse(localStorage.getItem('mdl_owned_items') || '[]');
          if (!owned.includes(itemId)) {
            owned.push(itemId);
            localStorage.setItem('mdl_owned_items', JSON.stringify(owned));
          }

          // Change button to equip
          btn.innerText = 'Equip';
          btn.classList.remove('btn-buy');
          btn.classList.add('btn-equip');
          
          // Ask if they want to equip now
          this.showCustomAlert('✨', 'Purchase Successful', 'Your reward was successfully purchased! Would you like to equip it right now?', true, () => {
             this.equipItem(itemId);
             this.showCustomAlert('✅', 'Equipped!', 'Your reward has been equipped.', false);
          });
        } catch(err) {
          this.showCustomAlert('❌', 'Error', "Error purchasing item.", false);
        }
      } else {
        this.showCustomAlert('💰', 'Insufficient Funds', "You do not have enough balance in your wallet to purchase this thing.", false);
      }
    });
  }

  // ============================================
  // Social & Profile Logic
  // ============================================
  initProfile() {
    this.profileData = {
      profilePic: null,
      name: 'User',
      username: 'user',
      bio: '',
      dob: '',
      followers: 0,
      friends: 0
    };

    if (window.app && window.app.currentUser) {
      this.syncProfileFromUser(window.app.currentUser);
    } else {
      this.updateProfileView();
    }
    
    // File upload handlers
    document.body.addEventListener('change', (e) => {
      if (e.target.id === 'profile-pic-upload') {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            const preview = document.getElementById('edit-profile-img-preview');
            if (preview) preview.innerHTML = `<img src="${ev.target.result}" style="width:100%; height:100%; object-fit:cover;" id="temp-profile-pic">`;
          };
          reader.readAsDataURL(file);
        }
      }
      if (e.target.id === 'post-pic-upload') {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            const preview = document.getElementById('new-post-img-preview');
            if (preview) preview.innerHTML = `<img src="${ev.target.result}" style="width:100%; height:100%; object-fit:cover;" id="temp-post-pic">`;
          };
          reader.readAsDataURL(file);
        }
      }
    });

    // Event Delegation for modals
    document.body.addEventListener('click', async (e) => {
      // 2. New Post Button
      if (e.target.id === 'btn-new-post' || e.target.closest('#btn-new-post')) {
        const modalNewPost = document.getElementById('modal-new-post');
        if (!modalNewPost) return;
        const newPostPreview = document.getElementById('new-post-img-preview');
        const captionEl = document.getElementById('new-post-caption');
        if (captionEl) captionEl.value = '';
        if (newPostPreview) newPostPreview.innerHTML = '📸';
        modalNewPost.style.display = 'flex';
      }

      // Cancel New Post
      if (e.target.id === 'btn-cancel-new-post' || e.target.closest('#btn-cancel-new-post')) {
        const modalNewPost = document.getElementById('modal-new-post');
        if (modalNewPost) modalNewPost.style.display = 'none';
      }

      // Save New Post
      if (e.target.id === 'btn-save-new-post' || e.target.closest('#btn-save-new-post')) {
        const tempImg = document.getElementById('temp-post-pic');
        const modalNewPost = document.getElementById('modal-new-post');
        if (!tempImg) {
           alert("Please select an image first!");
           return;
        }
        const caption = document.getElementById('new-post-caption')?.value;
        const userId = window.app?.currentUser?.id;
        
        if (userId) {
          try {
            const res = await fetch('http://localhost:3000/api/posts/create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ user_id: userId, image_data: tempImg.src, caption })
            });
            const data = await res.json();
            if (data.post) {
              if (modalNewPost) modalNewPost.style.display = 'none';
              this.fetchPosts();
            }
          } catch(e) { console.error('Failed to create post', e); }
        }
      }

      // 3. Find Friends Button
      if (e.target.id === 'btn-find-friends' || e.target.closest('#btn-find-friends')) {
        const modalFindFriends = document.getElementById('modal-find-friends');
        if (!modalFindFriends) return;
        
        modalFindFriends.style.display = 'flex';
        const listContainer = document.getElementById('friends-list-container');
        if (listContainer) listContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted);">Loading...</div>';
        
        try {
          const res = await fetch('http://localhost:3000/api/users/list', { method: 'POST', body: '{}' });
          const data = await res.json();
          if (data.users && listContainer) {
            listContainer.innerHTML = '';
            const myId = window.app?.currentUser?.id;
            const following = window.app?.currentUser?.following || [];
            
            data.users.forEach(u => {
              if (u.id === myId) return; // Skip self
              
              const isFollowing = following.includes(u.id);
              const btnHtml = isFollowing
                ? `<button class="btn btn-unfollow" data-id="${u.id}" style="background: var(--bg-card); color: var(--text-muted); border: 1px solid var(--border-subtle); padding: 4px 12px; border-radius: 6px; font-size: 12px;">Following</button>`
                : `<button class="btn btn-primary btn-follow" data-id="${u.id}" style="padding: 4px 12px; border-radius: 6px; font-size: 12px;">Follow</button>`;
                
              const picHtml = u.profilePic
                ? `<img src="${u.profilePic}" style="width:100%; height:100%; object-fit:cover;">`
                : '👤';
                
              listContainer.innerHTML += `
                <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px; border-bottom: 1px solid var(--border-subtle);">
                  <div style="display: flex; align-items: center; gap: 12px;">
                     <div style="width: 40px; height: 40px; border-radius: 50%; overflow: hidden; background: var(--bg-body); display: flex; align-items: center; justify-content: center; font-size: 20px;">
                        ${picHtml}
                     </div>
                     <div>
                       <div style="font-weight: bold; font-size: 14px;">${u.username || u.identifier || 'User'}</div>
                       <div style="font-size: 12px; color: var(--text-muted);">${u.bio || 'New member'}</div>
                     </div>
                  </div>
                  ${btnHtml}
                </div>
              `;
            });
            
            if (listContainer.innerHTML === '') {
              listContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted);">No other users found.</div>';
            }
          }
        } catch(e) {
          console.error("Failed to list users", e);
          if (listContainer) listContainer.innerHTML = '<div style="text-align: center; color: var(--accent-pink);">Failed to load users.</div>';
        }
      }

      // Close Find Friends
      if (e.target.id === 'btn-close-find-friends' || e.target.closest('#btn-close-find-friends')) {
        const modalFindFriends = document.getElementById('modal-find-friends');
        if (modalFindFriends) modalFindFriends.style.display = 'none';
      }

      // Follow / Unfollow actions
      if (e.target.classList.contains('btn-follow')) {
         const targetId = e.target.dataset.id;
         try {
           const res = await fetch('http://localhost:3000/api/users/follow', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ user_id: window.app?.currentUser?.id, target_id: targetId, action: 'follow' })
           });
           const data = await res.json();
           if (data.user) {
             window.app.currentUser = data.user;
             this.syncProfileFromUser(data.user);
             e.target.className = 'btn btn-unfollow';
             e.target.innerText = 'Following';
             e.target.style.background = 'var(--bg-card)';
             e.target.style.color = 'var(--text-muted)';
             e.target.style.border = '1px solid var(--border-subtle)';
           }
         } catch(err) { console.error(err); }
      }
      if (e.target.classList.contains('btn-unfollow')) {
         const targetId = e.target.dataset.id;
         try {
           const res = await fetch('http://localhost:3000/api/users/follow', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ user_id: window.app?.currentUser?.id, target_id: targetId, action: 'unfollow' })
           });
           const data = await res.json();
           if (data.user) {
             window.app.currentUser = data.user;
             this.syncProfileFromUser(data.user);
             e.target.className = 'btn btn-primary btn-follow';
             e.target.innerText = 'Follow';
             e.target.style.background = '';
             e.target.style.color = '';
             e.target.style.border = '';
           }
         } catch(err) { console.error(err); }
      }
    });
    
    this.fetchPosts();
  }

  syncProfileFromUser(user) {
    if (user.profilePic) this.profileData.profilePic = user.profilePic;
    if (user.bio) this.profileData.bio = user.bio;
    if (user.dob) this.profileData.dob = user.dob;
    if (user.username) this.profileData.username = user.username;
    if (user.firstName || user.lastName) this.profileData.name = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    if (user.followers !== undefined) this.profileData.followers = Array.isArray(user.followers) ? user.followers.length : user.followers;
    if (user.following !== undefined) this.profileData.friends = Array.isArray(user.following) ? user.following.length : (user.friends || 0);
    this.updateProfileView();
    this.updateGreeting();
  }

  updateProfileView() {
    const getAvatarHtml = () => {
      const equipped = localStorage.getItem('mdl_equipped_avatar');
      if (equipped === 'avatar-doctor') return '👨‍⚕️';
      if (equipped === 'avatar-engineer') return '👷';
      if (equipped === 'avatar-student') return '🎒';
      if (equipped === 'avatar-animated-galaxy') return '🌌';
      if (equipped === 'avatar-animated-matrix') return '💻';
      return '😊';
    };

    const picHtml = this.profileData.profilePic 
      ? `<img src="${this.profileData.profilePic}" style="width:100%; height:100%; object-fit:cover;">`
      : getAvatarHtml();
      
    const pageImg = document.getElementById('profile-page-img-inner');
    if (pageImg) pageImg.innerHTML = picHtml;
    
    const topImg = document.getElementById('top-profile-img');
    if (topImg) {
      topImg.innerHTML = picHtml;
    }
    
    const sidebarImgContainer = document.querySelector('.user-avatar-group');
    if (sidebarImgContainer) {
       let sidebarPicHtml = this.profileData.profilePic
         ? `<img src="${this.profileData.profilePic}" class="profile-img" style="object-fit: cover;">`
         : `<div class="profile-img" style="display:flex; align-items:center; justify-content:center; background:var(--bg-body); font-size:20px;">${getAvatarHtml()}</div>`;
         
       const infoDiv = sidebarImgContainer.querySelector('.user-info');
       sidebarImgContainer.innerHTML = sidebarPicHtml;
       if (infoDiv) sidebarImgContainer.appendChild(infoDiv);
    }
    
    const nameEl = document.getElementById('profile-page-name');
    if (nameEl) nameEl.innerText = this.profileData.name || 'User';
    
    const bioEl = document.getElementById('profile-page-bio');
    if (bioEl) bioEl.innerText = this.profileData.bio || '';
    
    const dobEl = document.getElementById('profile-page-dob');
    if (dobEl) {
       let displayDob = this.profileData.dob || '';
       if (displayDob && displayDob.includes('-')) {
          const parts = displayDob.split('-');
          if (parts.length === 3) {
             displayDob = `${parts[2]}-${parts[1]}-${parts[0]}`;
          }
       }
       dobEl.innerText = displayDob;
    }
    
    const usernameEl = document.getElementById('profile-page-username');
    if (usernameEl) {
       usernameEl.innerText = this.profileData.username || window.app?.currentUser?.identifier || 'Anonymous';
    }
    
    const followersEl = document.getElementById('profile-followers-count');
    if (followersEl) followersEl.innerText = this.profileData.followers || 0;
    
    const friendsEl = document.getElementById('profile-friends-count');
    if (friendsEl) friendsEl.innerText = this.profileData.friends || 0;
  }
  
  async fetchPosts() {
    const grid = document.getElementById('profile-posts-grid');
    if (!grid) return;
    
    const userId = window.app?.currentUser?.id;
    if (!userId) return;
    
    grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 40px;">Loading posts...</div>';
    
    try {
      const res = await fetch('http://localhost:3000/api/posts/list', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ user_id: userId })
      });
      const data = await res.json();
      if (data.posts && data.posts.length > 0) {
         grid.innerHTML = '';
         data.posts.forEach(post => {
            const el = document.createElement('div');
            el.style.width = '100%';
            el.style.aspectRatio = '1 / 1';
            el.style.backgroundColor = 'var(--bg-card)';
            el.innerHTML = `<img src="${post.image_data}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 4px;">`;
            grid.appendChild(el);
         });
         
         const postCountEl = document.getElementById('profile-posts-count');
         if (postCountEl) postCountEl.innerText = data.posts.length;
      } else {
         grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 40px; border: 1px dashed var(--border-subtle); border-radius: 8px;">No posts yet. Share your first moment!</div>';
         const postCountEl = document.getElementById('profile-posts-count');
         if (postCountEl) postCountEl.innerText = '0';
      }
    } catch(e) {
      console.error('Failed to load posts', e);
      grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--accent-pink); padding: 40px;">Error loading posts.</div>';
    }
  }
}

