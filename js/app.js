/**
 * Main Application Orchestrator for My Daily Life
 */


class KanbanApp {
  constructor() {
    this.board = new BoardController(this);
    this.modalManager = new ModalManager(this);
    this.aiCopilot = new AICopilot(this.board);
    this.dashboard = new DashboardController(this);
    
    // Initialize Knowledge Base
    if (window.KnowledgeController) {
      this.knowledge = new KnowledgeController();
      this.knowledge.init();
    }
  }

  async init() {
    // 1. Initialize Theme from LocalStorage (default to Dark theme)
    this.initTheme();

    // 2. Init Database (IndexedDB with LocalStorage fallback)
    await dbManager.init();

    // 3. Check Authentication
    this.checkAuth();

    // 4. Init Modals & DOM overlays
    this.modalManager.init();

    // 5. Init Board Controller
    await this.board.init();

    // 6. Initialize Gamification (before dashboard so it has access to coins/streak)
    this.initGamification();

    // 7. Init Dashboard Controller (after board is ready)
    this.dashboard.init();

    // 8. Setup Sidebar & Header Listeners
    this.attachNavigationListeners();

    // 9. Setup AI Chat UI
    this.attachAIListeners();

    // 10. Global Keyboard Shortcuts
    this.attachGlobalShortcuts();

    // Subscribe to board state changes to update the live DB sync badge and dynamic views
    this.board.subscribeStateChange(() => {
      const syncBadge = document.getElementById('db-sync-indicator');
      if (syncBadge) {
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        syncBadge.innerHTML = `<div class="status-dot"></div><span>Synced ${timeStr}</span>`;
      }
      this.updateDynamicViews();
    });

    // Start clock interval
    this.initClock();

    console.log('✨ My Daily Life App initialized successfully');
  }

  initGamification() {
    let coinsStr = localStorage.getItem('mdl_coins');
    let coins = 0;
    
    // First time login bonus
    if (coinsStr === null) {
      coins = 100;
      this.showToast('Welcome Bonus! +100 Coins 🎉', 'success');
      this.recordRewardHistory('Welcome Bonus', 100);
      localStorage.setItem('mdl_coins', coins);
    } else {
      coins = parseInt(coinsStr, 10);
      if (isNaN(coins)) coins = 0;
    }

    let streak = parseInt(localStorage.getItem('mdl_login_streak') || '0', 10);
    if (isNaN(streak)) streak = 0;
    let lastLogin = localStorage.getItem('mdl_last_login_date');

    const todayDate = new Date().toLocaleDateString('en-CA');

    // Track all login dates for the calendar
    let loginDates = [];
    try { loginDates = JSON.parse(localStorage.getItem('mdl_login_dates') || '[]'); } catch(e) { loginDates = []; }
    if (!loginDates.includes(todayDate)) {
      loginDates.push(todayDate);
      localStorage.setItem('mdl_login_dates', JSON.stringify(loginDates));
    }

    if (lastLogin !== todayDate) {
      if (lastLogin) {
        const last = new Date(lastLogin);
        const today = new Date(todayDate);
        const diffTime = Math.abs(today - last);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        
        if (diffDays === 1) {
          streak += 1;
        } else {
          streak = 1;
        }
      } else {
        streak = 1;
      }

      // Base daily login reward (scales with streak)
      let dailyReward = 1;
      if (streak >= 7) dailyReward = 3;
      else if (streak >= 3) dailyReward = 2;
      
      coins += dailyReward;
      this.showToast(`Daily Login! Streak: ${streak} 🔥 (+${dailyReward} Coins)`, 'success');
      this.recordRewardHistory('Daily Login Streak', dailyReward);

      // Streak milestone bonuses
      const milestones = { 3: 10, 7: 25, 14: 50, 30: 150, 60: 400, 100: 1000 };
      if (milestones[streak]) {
        coins += milestones[streak];
        this.showToast(`🎉 ${streak}-Day Streak Milestone! +${milestones[streak]} Bonus Coins!`, 'success');
        this.recordRewardHistory(`${streak}-Day Streak Milestone`, milestones[streak]);
      }
      
      localStorage.setItem('mdl_last_login_date', todayDate);
      localStorage.setItem('mdl_login_streak', streak);
      localStorage.setItem('mdl_coins', coins);
    }
    
    // Huge 5000 coin bonus logic (resetting because of NaN corruption)
    if (localStorage.getItem('mdl_bonus_5000_granted') !== 'true') {
      coins += 5000;
      this.showToast('Sorry for the bug! +5000 Coins 💰', 'success');
      this.recordRewardHistory('Bug Compensation Bonus', 5000);
      localStorage.setItem('mdl_coins', coins);
      localStorage.setItem('mdl_bonus_5000_granted', 'true');
    }
    
    this.coins = coins;
    this.loginStreak = streak;
    this.coinsSpent = parseInt(localStorage.getItem('mdl_coins_spent') || '0', 10);
    
    const navCoinsEl = document.getElementById('nav-coins');
    if (navCoinsEl) navCoinsEl.innerText = this.coins || 0;
    
    // Force UI to update store wallet if dashboard is initialized
    if (this.dashboard && typeof this.dashboard.updateStoreWallet === 'function') {
        this.dashboard.updateStoreWallet();
    }
  }

  getCoins() {
    return this.coins || 0;
  }

  getStreak() {
    return this.loginStreak || 0;
  }

  addCoins(amount, reason = '') {
    this.coins = (this.coins || 0) + amount;
    localStorage.setItem('mdl_coins', this.coins);
    
    if (reason) {
      this.showToast(`${reason} (+${amount} Coins)`, 'success');
      this.recordRewardHistory(reason, amount);
    }
    
    this.triggerDashboardUpdate();
  }

  spendCoins(amount, reason) {
    if (this.coins >= amount) {
      this.coins -= amount;
      this.coinsSpent += amount;
      
      localStorage.setItem('mdl_coins', this.coins);
      localStorage.setItem('mdl_coins_spent', this.coinsSpent);
      
      this.recordRewardHistory(reason, -amount);
      this.triggerDashboardUpdate();
      return true;
    }
    this.showToast('You do not have enough balance in your wallet to purchase this thing.', 'error');
    return false;
  }

  recordRewardHistory(reason, amount) {
    const history = JSON.parse(localStorage.getItem('mdl_reward_history') || '[]');
    history.unshift({ reason, amount, date: new Date().toISOString() });
    if (history.length > 50) history.pop(); // keep last 50
    localStorage.setItem('mdl_reward_history', JSON.stringify(history));
  }
  
  getRewardHistory() {
    return JSON.parse(localStorage.getItem('mdl_reward_history') || '[]');
  }
  
  triggerDashboardUpdate() {
    // Attempt to update dashboard UI if active
    if (this.dashboard) {
      if (typeof this.dashboard.updateStats === 'function') {
        this.dashboard.updateStats();
      }
      if (typeof this.dashboard.updateStoreWallet === 'function') {
        this.dashboard.updateStoreWallet();
      }
      if (typeof this.dashboard.updateGreeting === 'function') {
        this.dashboard.updateGreeting();
      }
    }
    
    // Update header nav coin balance
    const navCoinsEl = document.getElementById('nav-coins');
    if (navCoinsEl) {
      navCoinsEl.innerText = this.coins || 0;
    }
  }

  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.style.position = 'fixed';
    toast.style.bottom = '20px';
    toast.style.left = '50%';
    toast.style.transform = 'translateX(-50%)';
    toast.style.padding = '12px 24px';
    toast.style.borderRadius = 'var(--radius-md)';
    toast.style.color = '#fff';
    toast.style.fontWeight = '500';
    toast.style.boxShadow = 'var(--shadow-lg)';
    toast.style.zIndex = '9999';
    toast.style.transition = 'opacity 0.3s, transform 0.3s';
    toast.style.opacity = '0';
    toast.style.transform = 'translate(-50%, 20px)';
    
    if (type === 'success') {
      toast.style.background = 'linear-gradient(135deg, #10b981, #059669)';
    } else if (type === 'error') {
      toast.style.background = 'linear-gradient(135deg, #ef4444, #b91c1c)';
    } else {
      toast.style.background = 'linear-gradient(135deg, #3b82f6, #2563eb)';
    }
    
    toast.innerText = message;
    document.body.appendChild(toast);
    
    // Animate in
    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translate(-50%, 0)';
    });
    
    // Remove after 3 seconds
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translate(-50%, 20px)';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  initTheme() {
    const savedTheme = localStorage.getItem('kanban_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('kanban_theme', newTheme);
  }

  checkAuth() {
    // Pre-seed default registered accounts so existing users are recognized immediately
    const users = JSON.parse(localStorage.getItem('kanban_users') || '{}');
    let updated = false;

    const defaultAccounts = [
      {
        key: 'abdul.baque005@gmail.com',
        firstName: 'Abdul',
        lastName: 'Baque',
        email: 'abdul.baque005@gmail.com',
        username: 'abdulbaque005',
        password: 'abdulbaque@08',
        profession: 'engineer'
      },
      {
        key: 'abdulbaque005',
        firstName: 'Abdul',
        lastName: 'Baque',
        email: 'abdul.baque005@gmail.com',
        username: 'abdulbaque005',
        password: 'abdulbaque@08',
        profession: 'engineer'
      }
    ];

    defaultAccounts.forEach(acc => {
      if (!users[acc.key]) {
        users[acc.key] = acc;
        updated = true;
      }
    });

    if (updated) {
      localStorage.setItem('kanban_users', JSON.stringify(users));
    }

    // Bind OTP digit auto-focusing behavior
    this.initOTPInputs();

    // Google Auth Button
    const googleBtn = document.getElementById('btn-google-auth');
    if (googleBtn) {
      googleBtn.onclick = () => {
        localStorage.setItem('kanban_user', 'abdulbaque005');
        localStorage.setItem('kanban_display_name', 'Abdul');
        localStorage.setItem('kanban_full_name', 'Abdul Baque');
        localStorage.setItem('kanban_user_profession', 'engineer');
        this.closeAuthOverlay(document.getElementById('auth-overlay'));
      };
    }

    const user = localStorage.getItem('kanban_user');
    const authOverlay = document.getElementById('auth-overlay');
    const authHeading = document.getElementById('auth-heading');
    const authSubtitle = document.getElementById('auth-subtitle');
    const authBtnText = document.getElementById('auth-btn-text');
    const authToggle = document.getElementById('btn-auth-toggle');
    const authSubmit = document.getElementById('btn-auth-submit');
    const signinForm = document.getElementById('auth-signin-form');
    const signupForm = document.getElementById('auth-signup-form');

    this.isSignUp = false;

    // Always attach event listeners so they work if the user logs out later
    if (authToggle) {
      authToggle.onclick = (e) => {
        e.preventDefault();
        this.isSignUp = !this.isSignUp;

        if (this.isSignUp) {
          signinForm.style.display = 'none';
          signupForm.style.display = 'block';
          authHeading.innerText = 'Create Your Account';
          authSubtitle.innerText = 'Fill in your details to get started';
          authBtnText.innerText = 'Sign Up & Send OTP';
          authToggle.innerText = 'Already have an account? Sign in';
        } else {
          signinForm.style.display = 'block';
          signupForm.style.display = 'none';
          authHeading.innerText = 'Sign in to My Daily Life';
          authSubtitle.innerText = 'Welcome back! Sign in to access your workspace';
          authBtnText.innerText = 'Sign In';
          authToggle.innerText = 'Need an account? Sign up';
        }
      };
    }

    const handleAuth = () => {
      if (this.isSignUp) {
        this.handleSignUp();
      } else {
        this.handleSignIn();
      }
    };

    if (authSubmit) authSubmit.onclick = handleAuth;

    // Enter key support on all fields
    document.querySelectorAll('.auth-field').forEach(field => {
      field.onkeydown = (e) => { if (e.key === 'Enter') handleAuth(); };
    });

    if (!user && authOverlay) {
      authOverlay.style.display = 'flex';

      // Reset to Sign In view
      this.resetAuthForms();

    } else if (authOverlay) {
      authOverlay.style.display = 'none';
      if (user) {
         // Populate currentUser from local storage so dashboard can use it
         const users = JSON.parse(localStorage.getItem('kanban_users') || '{}');
         for (const [key, uData] of Object.entries(users)) {
           if (uData.username === user || uData.firstName === user || key === user) {
             this.currentUser = uData;
             this.currentUser.identifier = key;
             break;
           }
         }
         // Fallback if not found in kanban_users
         if (!this.currentUser) {
            this.currentUser = { identifier: user, username: user };
         }
      }
    }
  }

  handleSignIn() {
    const inputStr = document.getElementById('signin-username').value.trim();
    const password = document.getElementById('signin-password').value.trim();

    if (inputStr.length < 3) {
      this.shakeField('signin-username');
      return;
    }
    if (password.length < 3) {
      this.shakeField('signin-password');
      return;
    }

    const users = JSON.parse(localStorage.getItem('kanban_users') || '{}');
    const lowerInput = inputStr.toLowerCase();

    // Find account by key, username, or email (case-insensitive)
    let foundKey = null;
    let foundUserData = null;

    for (const [key, uData] of Object.entries(users)) {
      if (
        key.toLowerCase() === lowerInput ||
        (uData.email && uData.email.toLowerCase() === lowerInput) ||
        (uData.username && uData.username.toLowerCase() === lowerInput)
      ) {
        foundKey = key;
        foundUserData = uData;
        break;
      }
    }

    if (!foundUserData) {
      alert('No account found with that username or email. Please check your spelling or sign up.');
      return;
    }

    if (foundUserData.password !== password) {
      alert('Incorrect password. Please try again.');
      return;
    }

    // Login successful
    const activeUsername = foundUserData.username || foundUserData.firstName || foundKey;
    const displayName = foundUserData.firstName || activeUsername;
    const fullName = (foundUserData.firstName && foundUserData.lastName) 
      ? `${foundUserData.firstName} ${foundUserData.lastName}` 
      : (foundUserData.fullName || displayName);
    const profession = foundUserData.profession || 'engineer';

    localStorage.setItem('kanban_user', activeUsername);
    localStorage.setItem('kanban_display_name', displayName);
    localStorage.setItem('kanban_full_name', fullName);
    localStorage.setItem('kanban_user_profession', profession);
    
    // Set the current user object so dashboard.js can use it!
    this.currentUser = foundUserData;
    this.currentUser.identifier = foundKey; // Ensure identifier is present

    this.closeAuthOverlay(document.getElementById('auth-overlay'));
  }

  handleSignUp() {
    let firstName = document.getElementById('signup-first-name').value.trim();
    let lastName = document.getElementById('signup-last-name').value.trim();
    let dob = document.getElementById('signup-dob').value;
    let profession = document.getElementById('signup-profession').value;
    let email = document.getElementById('signup-email').value.trim();
    let phone = document.getElementById('signup-phone') ? document.getElementById('signup-phone').value.trim() : '';
    let username = document.getElementById('signup-username').value.trim();
    let password = document.getElementById('signup-password').value;
    let confirmPassword = document.getElementById('signup-confirm-password').value;

    if (!email && !phone) {
      alert('Please enter an Email address or Phone number to receive your OTP verification code.');
      this.shakeField('signup-email');
      return;
    }

    if (!password || password.length < 3) {
      alert('Please enter a password with at least 3 characters.');
      this.shakeField('signup-password');
      return;
    }

    if (password !== confirmPassword) {
      alert('Passwords do not match! Please check your password.');
      this.shakeField('signup-confirm-password');
      return;
    }

    // Default fallbacks for optional fields
    firstName = firstName || 'User';
    username = username || (email ? email.split('@')[0] : 'user_' + Date.now().toString().slice(-4));
    profession = profession || 'engineer';
    dob = dob || new Date().toISOString().split('T')[0];

    const users = JSON.parse(localStorage.getItem('kanban_users') || '{}');
    if (users[username] || (email && users[email])) {
      alert('An account with that username or email already exists. Please sign in instead.');
      return;
    }

    const pendingUser = {
      username,
      firstName,
      lastName,
      fullName: lastName ? `${firstName} ${lastName}` : firstName,
      dob,
      profession,
      email,
      phone,
      password,
      createdAt: new Date().toISOString()
    };

    this.pendingSignupUser = pendingUser;
    const targetContact = phone || email;

    // Show inline OTP verification screen
    this.showInlineOTPStep(targetContact);
  }

  showInlineOTPStep(targetContact) {
    const signupForm = document.getElementById('auth-signup-form');
    const submitBtn = document.getElementById('btn-auth-submit');
    const googleBtn = document.getElementById('btn-google-auth');
    const toggleBtn = document.getElementById('btn-auth-toggle');
    const otpStep = document.getElementById('auth-otp-step');
    const otpDesc = document.getElementById('auth-otp-desc');
    const otpInput = document.getElementById('inline-otp-input');
    const totpInput = document.getElementById('inline-totp-input');
    const btnVerify = document.getElementById('btn-verify-inline-otp');
    const btnResend = document.getElementById('btn-resend-inline-otp');
    const btnBack = document.getElementById('btn-back-inline-otp');

    // Generate 6-digit OTP
    const generatedOTP = Math.floor(100000 + Math.random() * 900000).toString();
    this.currentOTP = generatedOTP;

    if (signupForm) signupForm.style.display = 'none';
    if (submitBtn) submitBtn.style.display = 'none';
    if (googleBtn) googleBtn.style.display = 'none';
    if (toggleBtn) toggleBtn.style.display = 'none';

    if (otpDesc) {
      otpDesc.innerHTML = `We sent a 6-digit OTP code to <strong>${targetContact}</strong>. Please check your notifications.`;
    }

    if (otpInput) {
      otpInput.value = '';
      otpInput.focus();
    }
    if (totpInput) totpInput.value = '';

    if (otpStep) otpStep.style.display = 'block';

    // Show top desktop & SMS banner notification
    this.showOTPToast(targetContact, generatedOTP);

    // Bind Verification Action
    if (btnVerify) {
      btnVerify.onclick = (e) => {
        e.preventDefault();
        const enteredOTP = (otpInput ? otpInput.value.trim() : '') || (totpInput ? totpInput.value.trim() : '');

        if (enteredOTP === this.currentOTP) {
          // Success! Save user account
          const u = this.pendingSignupUser;
          if (!u) return;

          u.emailVerified = true;
          if (u.phone) u.phoneVerified = true;

          const users = JSON.parse(localStorage.getItem('kanban_users') || '{}');
          users[u.username] = u;
          if (u.email) users[u.email] = u;

          localStorage.setItem('kanban_users', JSON.stringify(users));
          localStorage.setItem('kanban_user', u.username);
          localStorage.setItem('kanban_display_name', u.firstName);
          localStorage.setItem('kanban_full_name', u.fullName);
          localStorage.setItem('kanban_user_profession', u.profession);

          alert(`🎉 Account Created & Verified! Welcome, ${u.fullName}!`);
          this.closeAuthOverlay(document.getElementById('auth-overlay'));
        } else {
          if (otpInput) {
            this.shakeField('inline-otp-input');
            otpInput.value = '';
            otpInput.focus();
          }
          alert('❌ Invalid OTP code! Please check the code sent to you and try again.');
        }
      };
    }

    if (btnResend) {
      btnResend.onclick = (e) => {
        e.preventDefault();
        const newOTP = Math.floor(100000 + Math.random() * 900000).toString();
        this.currentOTP = newOTP;
        if (otpDesc) {
          otpDesc.innerHTML = `We sent a new 6-digit OTP to <strong>${targetContact}</strong>.<br><span style="color: var(--accent-primary); font-size: 12px; font-weight: 600; margin-top: 6px; display: inline-block;">🔑 New OTP Code: <strong>${newOTP}</strong></span>`;
        }
        this.showOTPToast(targetContact, newOTP);
      };
    }

    if (btnBack) {
      btnBack.onclick = (e) => {
        e.preventDefault();
        if (otpStep) otpStep.style.display = 'none';
        if (signupForm) signupForm.style.display = 'block';
        if (submitBtn) submitBtn.style.display = 'flex';
        if (googleBtn) googleBtn.style.display = 'flex';
        if (toggleBtn) toggleBtn.style.display = 'inline-block';
      };
    }
  }

  // ============================================
  // OTP Verification System
  // ============================================
  initOTPInputs() {
    const inputs = document.querySelectorAll('.otp-digit');
    inputs.forEach((input, index) => {
      input.onkeyup = (e) => {
        if (e.key >= '0' && e.key <= '9') {
          if (index < inputs.length - 1) inputs[index + 1].focus();
        } else if (e.key === 'Backspace') {
          if (index > 0) inputs[index - 1].focus();
        }
      };
    });
  }

  promptOTPVerification(targetContact, callback) {
    const otpModal = document.getElementById('otp-modal');
    const targetDesc = document.getElementById('otp-target-desc');
    const btnVerify = document.getElementById('btn-otp-verify');
    const btnCancel = document.getElementById('btn-otp-cancel');
    const btnResend = document.getElementById('btn-otp-resend');

    // Generate random 6-digit OTP
    const generatedOTP = Math.floor(100000 + Math.random() * 900000).toString();
    this.currentOTP = generatedOTP;

    if (targetDesc) {
      targetDesc.innerHTML = `We sent a 6-digit OTP to <strong>${targetContact}</strong>.<br><span style="color: var(--accent-primary); font-size: 12px; margin-top: 4px; display: inline-block;">🔑 Demo OTP Code: <strong>${generatedOTP}</strong></span>`;
    }

    // Clear digit inputs
    document.querySelectorAll('.otp-digit').forEach(i => i.value = '');

    if (otpModal) otpModal.style.display = 'flex';

    // Show floating toast with the OTP code for quick copy/paste
    this.showOTPToast(targetContact, generatedOTP);

    const verifyAction = () => {
      const enteredOTP = Array.from(document.querySelectorAll('.otp-digit')).map(i => i.value).join('');
      if (enteredOTP === this.currentOTP) {
        otpModal.style.display = 'none';
        alert('✅ OTP Verified Successfully!');
        if (callback) callback(true);
      } else {
        alert('❌ Invalid OTP code. Please try again!');
        document.querySelectorAll('.otp-digit').forEach(i => i.value = '');
        document.querySelector('.otp-digit').focus();
      }
    };

    if (btnVerify) btnVerify.onclick = verifyAction;

    if (btnCancel) {
      btnCancel.onclick = (e) => {
        e.preventDefault();
        otpModal.style.display = 'none';
        if (callback) callback(false);
      };
    }

    if (btnResend) {
      btnResend.onclick = (e) => {
        e.preventDefault();
        const newOTP = Math.floor(100000 + Math.random() * 900000).toString();
        this.currentOTP = newOTP;
        if (targetDesc) {
          targetDesc.innerHTML = `We sent a new 6-digit OTP to <strong>${targetContact}</strong>.<br><span style="color: var(--accent-primary); font-size: 12px; margin-top: 4px; display: inline-block;">🔑 New OTP Code: <strong>${newOTP}</strong></span>`;
        }
        this.showOTPToast(targetContact, newOTP);
      };
    }

    // Focus first input
    const firstDigit = document.querySelector('.otp-digit');
    if (firstDigit) firstDigit.focus();
  }

  showOTPToast(targetContact, otpCode) {
    // 1. Request & Trigger macOS / Desktop System Notification
    if ('Notification' in window) {
      const sendSystemNotification = () => {
        try {
          new Notification('💬 Verification OTP Alert', {
            body: `Your OTP verification code for ${targetContact} is: ${otpCode}`,
            icon: './logo.png'
          });
        } catch (e) {
          console.warn('System Notification error:', e);
        }
      };

      if (Notification.permission === 'granted') {
        sendSystemNotification();
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(perm => {
          if (perm === 'granted') sendSystemNotification();
        });
      }
    }

    // 2. Render iOS SMS / Gmail Banner Popup (slides down from top-center)
    let banner = document.getElementById('sms-banner-popup');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'sms-banner-popup';
      banner.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        width: 90%;
        max-width: 420px;
        background: rgba(30, 30, 45, 0.95);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 16px;
        padding: 14px 18px;
        box-shadow: 0 16px 48px rgba(0,0,0,0.6);
        z-index: 100000;
        color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        animation: smsSlideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        cursor: pointer;
      `;
      document.body.appendChild(banner);
    }

    const isPhone = targetContact.startsWith('+') || /^\d+$/.test(targetContact.replace(/\s+/g, ''));
    const icon = isPhone ? '💬' : '📧';
    const sourceTitle = isPhone ? `MESSAGES • ${targetContact}` : `GMAIL • ${targetContact}`;

    banner.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
        <div style="display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">
          <span>${icon}</span>
          <span>${sourceTitle}</span>
        </div>
        <span style="font-size: 11px; color: var(--text-muted);">now</span>
      </div>
      <div style="font-size: 14px; font-weight: 600; color: var(--text-primary); margin-bottom: 2px;">
        Verification OTP Code
      </div>
      <div style="font-size: 13px; color: var(--text-secondary);">
        Your code is <strong style="color: var(--accent-primary); font-size: 15px; letter-spacing: 1px;">${otpCode}</strong>. Valid for 10 minutes. Do not share.
      </div>
    `;

    banner.style.display = 'block';

    // Auto-hide after 10 seconds
    if (this.smsBannerTimer) clearTimeout(this.smsBannerTimer);
    this.smsBannerTimer = setTimeout(() => {
      if (banner) banner.style.display = 'none';
    }, 10000);
  }

  shakeField(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.borderColor = 'var(--accent-pink)';
    el.style.animation = 'shake 0.4s ease';
    setTimeout(() => {
      el.style.borderColor = 'var(--border-subtle)';
      el.style.animation = '';
    }, 2000);
  }

  resetAuthForms() {
    // Reset the auth state flag so sign-in works after logout
    this.isSignUp = false;

    const signinForm = document.getElementById('auth-signin-form');
    const signupForm = document.getElementById('auth-signup-form');
    const otpStep = document.getElementById('auth-otp-step');
    const authSubmit = document.getElementById('btn-auth-submit');
    const googleBtn = document.getElementById('btn-google-auth');
    const authHeading = document.getElementById('auth-heading');
    const authSubtitle = document.getElementById('auth-subtitle');
    const authBtnText = document.getElementById('auth-btn-text');
    const authToggle = document.getElementById('btn-auth-toggle');

    if (signinForm) signinForm.style.display = 'block';
    if (signupForm) signupForm.style.display = 'none';
    if (otpStep) otpStep.style.display = 'none';
    if (authSubmit) authSubmit.style.display = 'flex';
    if (googleBtn) googleBtn.style.display = 'flex';
    if (authHeading) authHeading.innerText = 'Sign in to My Daily Life';
    if (authSubtitle) authSubtitle.innerText = 'Welcome back! Sign in to access your workspace';
    if (authBtnText) authBtnText.innerText = 'Sign In';
    if (authToggle) { authToggle.innerText = 'Need an account? Sign up'; authToggle.style.display = ''; }

    // Clear all fields
    document.querySelectorAll('.auth-field').forEach(f => {
      if (f.tagName === 'SELECT') f.selectedIndex = 0;
      else f.value = '';
    });
  }

  closeAuthOverlay(overlay) {
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity 0.4s ease';
    setTimeout(() => {
      overlay.style.display = 'none';
      overlay.style.opacity = '1';
      // Refresh greeting and sidebar with new name
      if (this.dashboard) this.dashboard.updateGreeting();
      // Update sidebar role with profession
      const profession = localStorage.getItem('kanban_user_profession');
      const roleEl = document.getElementById('sidebar-user-role');
      if (roleEl && profession) {
        const labels = { student: '🎓 Student', teacher: '📚 Teacher', engineer: '⚙️ Engineer', doctor: '🩺 Doctor', designer: '🎨 Designer', business: '💼 Business', freelancer: '🚀 Freelancer', other: '🌐 Other' };
        roleEl.innerText = labels[profession] || profession;
      }
    }, 400);
  }

  logout() {
    if (confirm('Are you sure you want to log out?')) {
      localStorage.removeItem('kanban_user');
      localStorage.removeItem('kanban_display_name');
      localStorage.removeItem('kanban_user_profession');
      const authOverlay = document.getElementById('auth-overlay');
      if (authOverlay) {
        authOverlay.style.display = 'flex';
        authOverlay.style.opacity = '1';
        this.resetAuthForms();
      }
    }
  }

  openSettings() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;

    const displayName = localStorage.getItem('kanban_display_name') || localStorage.getItem('kanban_user') || '';
    const focusMins = localStorage.getItem('mdl_focus_duration') || '25';
    const breakMins = localStorage.getItem('mdl_break_duration') || '5';
    const dueReminders = localStorage.getItem('mdl_due_reminders') !== 'false';
    const reminderMins = localStorage.getItem('mdl_reminder_mins') || '15';
    const timerAlert = localStorage.getItem('mdl_timer_alert') !== 'false';
    const soundAlerts = localStorage.getItem('mdl_sound_alerts') !== 'false';

    document.getElementById('settings-display-name').value = displayName;
    document.getElementById('settings-focus-mins').value = focusMins;
    document.getElementById('settings-break-mins').value = breakMins;
    document.getElementById('settings-due-reminders').checked = dueReminders;
    document.getElementById('settings-reminder-mins').value = reminderMins;
    document.getElementById('settings-timer-alert').checked = timerAlert;
    document.getElementById('settings-sound-alerts').checked = soundAlerts;

    // Check verification status
    const isEmailVerified = localStorage.getItem('mdl_email_verified') === 'true';
    const isPhoneVerified = localStorage.getItem('mdl_phone_verified') === 'true';
    const storedPhone = localStorage.getItem('mdl_user_phone') || '';

    const emailBadge = document.getElementById('badge-email-verified');
    const emailStatus = document.getElementById('settings-email-status');
    const verifyEmailBtn = document.getElementById('btn-verify-email');

    if (isEmailVerified) {
      if (emailBadge) emailBadge.style.display = 'inline-block';
      if (emailStatus) emailStatus.innerText = 'Verified ✓';
      if (verifyEmailBtn) verifyEmailBtn.innerText = 'Verified ✓';
    }

    if (verifyEmailBtn) {
      verifyEmailBtn.onclick = () => {
        const userEmail = localStorage.getItem('kanban_user') || 'abdul.baque005@gmail.com';
        this.promptOTPVerification(userEmail, (verified) => {
          if (verified) {
            localStorage.setItem('mdl_email_verified', 'true');
            if (emailBadge) emailBadge.style.display = 'inline-block';
            if (emailStatus) emailStatus.innerText = 'Verified ✓';
            verifyEmailBtn.innerText = 'Verified ✓';
          }
        });
      };
    }

    const phoneInput = document.getElementById('settings-phone-input');
    const phoneBadge = document.getElementById('badge-phone-verified');
    const phoneStatus = document.getElementById('settings-phone-status');
    const verifyPhoneBtn = document.getElementById('btn-verify-phone');

    if (phoneInput && storedPhone) phoneInput.value = storedPhone;
    if (isPhoneVerified) {
      if (phoneBadge) phoneBadge.style.display = 'inline-block';
      if (phoneStatus) phoneStatus.innerText = 'Verified ✓';
      if (verifyPhoneBtn) verifyPhoneBtn.innerText = 'Verified ✓';
    }

    if (verifyPhoneBtn) {
      verifyPhoneBtn.onclick = () => {
        const pNum = phoneInput ? phoneInput.value.trim() : '+91 9876543210';
        if (!pNum) {
          alert('Please enter a phone number to verify.');
          return;
        }
        this.promptOTPVerification(pNum, (verified) => {
          if (verified) {
            localStorage.setItem('mdl_user_phone', pNum);
            localStorage.setItem('mdl_phone_verified', 'true');
            if (phoneBadge) phoneBadge.style.display = 'inline-block';
            if (phoneStatus) phoneStatus.innerText = 'Verified ✓';
            verifyPhoneBtn.innerText = 'Verified ✓';
          }
        });
      };
    }

    modal.classList.add('active');
  }

  saveSettings() {
    const displayName = document.getElementById('settings-display-name').value.trim();
    const focusMins = parseInt(document.getElementById('settings-focus-mins').value) || 25;
    const breakMins = parseInt(document.getElementById('settings-break-mins').value) || 5;
    const dueReminders = document.getElementById('settings-due-reminders').checked;
    const reminderMins = parseInt(document.getElementById('settings-reminder-mins').value) || 15;
    const timerAlert = document.getElementById('settings-timer-alert').checked;
    const soundAlerts = document.getElementById('settings-sound-alerts').checked;

    if (displayName) localStorage.setItem('kanban_display_name', displayName);
    localStorage.setItem('mdl_focus_duration', focusMins.toString());
    localStorage.setItem('mdl_break_duration', breakMins.toString());
    localStorage.setItem('mdl_due_reminders', dueReminders.toString());
    localStorage.setItem('mdl_reminder_mins', reminderMins.toString());
    localStorage.setItem('mdl_timer_alert', timerAlert.toString());
    localStorage.setItem('mdl_sound_alerts', soundAlerts.toString());

    document.getElementById('settings-modal').classList.remove('active');

    if (this.dashboard) {
      this.dashboard.updateGreeting();
      this.dashboard.applyTimerSettings();
    }

    alert('✨ Settings saved successfully!');
  }

  attachNavigationListeners() {
    // Theme Switcher Button
    const themeBtn = document.getElementById('btn-theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => this.toggleTheme());
    }

    // Sidebar Collapse/Expand Toggle Button
    const sidebarToggleBtn = document.getElementById('btn-toggle-sidebar');
    const sidebar = document.getElementById('app-sidebar');
    if (sidebarToggleBtn && sidebar) {
      sidebarToggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
      });
    }

    // Sidebar Action Buttons (Database & AI)
    const sidebarDbBtn = document.getElementById('btn-sidebar-db');
    if (sidebarDbBtn) {
      sidebarDbBtn.addEventListener('click', () => this.modalManager.openDatabaseModal());
    }

    const sidebarAiBtn = document.getElementById('btn-sidebar-ai');
    if (sidebarAiBtn) {
      sidebarAiBtn.addEventListener('click', () => {
        const aiDrawer = document.getElementById('ai-drawer');
        if (aiDrawer) aiDrawer.classList.remove('collapsed');
      });
    }

    // Sidebar Settings Button
    const settingsBtn = document.getElementById('btn-sidebar-settings');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => this.openSettings());
    }

    // Settings Modal Close
    const closeSettingsBtn = document.getElementById('btn-close-settings');
    if (closeSettingsBtn) {
      closeSettingsBtn.addEventListener('click', () => {
        document.getElementById('settings-modal').classList.remove('active');
      });
    }

    // Settings Modal Save
    const saveSettingsBtn = document.getElementById('btn-save-settings');
    if (saveSettingsBtn) {
      saveSettingsBtn.addEventListener('click', () => this.saveSettings());
    }

    // Settings modal backdrop click to close
    const settingsModal = document.getElementById('settings-modal');
    if (settingsModal) {
      settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) settingsModal.classList.remove('active');
      });
    }

    // Sidebar Logout Button
    const logoutBtn = document.getElementById('btn-sidebar-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.logout());
    }

    // Top Search Input
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.board.setFilter(e.target.value, undefined);
      });
    }

    // Priority Filter Pills
    document.querySelectorAll('.filter-pill[data-priority]').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill[data-priority]').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const priority = pill.dataset.priority;
        this.board.setFilter(undefined, priority, undefined);
      });
    });

    // Time Filter Pills
    document.querySelectorAll('.filter-pill[data-time]').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill[data-time]').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const time = pill.dataset.time;
        this.board.setFilter(undefined, undefined, time);
      });
    });

    // Header Database Modal Button
    const dbBtn = document.getElementById('btn-open-db');
    if (dbBtn) {
      dbBtn.addEventListener('click', () => this.modalManager.openDatabaseModal());
    }

    // Header New Action Button
    const newTaskBtn = document.getElementById('btn-header-new-task');
    if (newTaskBtn) {
      newTaskBtn.addEventListener('click', () => {
        this.modalManager.openCardModal({ columnId: 'todo', isNew: true });
      });
    }

    // View Switching Logic for Sidebar Links
    const views = {
      'Board': 'view-board',
      'Actions / Board': 'view-board',
      'Dashboard': 'view-dashboard',
      'Timetable': 'view-timetable',
      'Focus Timer': 'view-dashboard',
      'Habits': 'view-dashboard',
      'Roadmap': 'view-roadmap',
      'Horizon': 'view-horizon',
      'Reports': 'view-reports',
      'Knowledge': 'view-knowledge',
      'Workflows': 'view-workflows',
      'Rewards Store': 'view-store',
      'Profile': 'view-profile'
    };

    // Top Right Profile Button Navigation
    const topProfileBtn = document.getElementById('btn-top-profile');
    if (topProfileBtn) {
      topProfileBtn.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Remove active state from all sidebar items
        document.querySelectorAll('.nav-item').forEach(n => {
          if (!n.classList.contains('btn-sidebar-action')) n.classList.remove('active');
        });
        
        // Hide all views
        document.querySelectorAll('.app-view').forEach(v => v.style.display = 'none');
        
        // Show Profile View
        const targetView = document.getElementById('view-profile');
        if (targetView) targetView.style.display = 'block';
        
        // Update breadcrumbs
        const breadcrumbEl = document.getElementById('breadcrumb-current-view');
        const breadcrumbParentEl = document.getElementById('breadcrumb-parent-section');
        
        if (breadcrumbEl) breadcrumbEl.innerText = 'Profile';
        if (breadcrumbParentEl) breadcrumbParentEl.innerText = 'Account';
      });
    }

    document.querySelectorAll('.nav-item').forEach(item => {
      // Exclude special action buttons
      if (item.classList.contains('btn-sidebar-action')) return;

      item.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Update active state
        document.querySelectorAll('.nav-item').forEach(n => {
          if (!n.classList.contains('btn-sidebar-action')) n.classList.remove('active');
        });
        item.classList.add('active');

        // Hide all views
        document.querySelectorAll('.app-view').forEach(v => v.style.display = 'none');

        // Determine and show target view
        const spanText = item.querySelector('span');
        const viewName = spanText ? spanText.innerText.trim() : '';
        const targetViewId = views[viewName] || 'view-coming-soon';
        
        const targetView = document.getElementById(targetViewId);
        if (targetView) {
            targetView.style.display = 'block';
            if (viewName === 'Timetable' && window.forceTimetableScroll) {
                // slight delay to allow display:block to apply
                setTimeout(window.forceTimetableScroll, 50);
            }
        }

        // Update breadcrumb
        const breadcrumbEl = document.getElementById('breadcrumb-current-view');
        const breadcrumbParentEl = document.getElementById('breadcrumb-parent-section');
        
        if (breadcrumbEl) {
           breadcrumbEl.innerText = viewName || 'Dashboard';
        }
        
        if (breadcrumbParentEl) {
           const discoverViews = ['Dashboard', 'Roadmap', 'Horizon', 'Reports'];
           if (discoverViews.includes(viewName)) {
             breadcrumbParentEl.innerText = 'Discover';
           } else {
             breadcrumbParentEl.innerText = 'Workspace';
           }
        }

        if (window.lucide) window.lucide.createIcons();
      });
    });
  }

  initClock() {
    const clockEl = document.getElementById('nav-digital-clock');
    const updateClock = () => {
       if (clockEl) {
         clockEl.innerText = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
       }
    };
    updateClock();
    setInterval(updateClock, 1000);
    
    // Also periodically check for urgent tasks
    this.checkUrgentTask();
    setInterval(() => this.checkUrgentTask(), 10000);
  }

  checkUrgentTask() {
    // Removed to make room for coin balance in header
  }

  updateDynamicViews() {
    const cards = this.board.cards;
    
    // Update new dashboard
    if (this.dashboard) {
      this.dashboard.updateStats();
      this.dashboard.updateSchedule();
    }
    
    const total = cards.length;
    const done = cards.filter(c => c.columnId === 'done').length;
    const productivity = total > 0 ? Math.round((done / total) * 100) : 0;
    
    // Using simple logic to find tasks with upcoming deadlines (assuming we parse tags like 'Due:2026' or just a mock)
    // For now, let's just count tasks that are urgent as deadlines since we don't have explicit date fields yet
    const deadlines = cards.filter(c => c.priority === 'urgent' && c.columnId !== 'done').length;
    
    const prodEl = document.getElementById('dash-productivity');
    if (prodEl) prodEl.innerText = productivity + '%';
    const compEl = document.getElementById('dash-completed');
    if (compEl) compEl.innerText = done;
    const deadEl = document.getElementById('dash-deadlines');
    if (deadEl) deadEl.innerText = deadlines;

    // 2. Horizon Planning
    const horizonContainer = document.getElementById('horizon-container');
    if (horizonContainer) {
      const h1Cards = cards.filter(c => c.priority === 'urgent' || c.priority === 'high');
      const h2Cards = cards.filter(c => c.priority === 'medium' || c.priority === 'low');
      
      horizonContainer.innerHTML = `
        <div class="card" style="padding: 24px;">
          <h3 style="color: var(--accent-primary); margin-bottom: 12px;">Horizon 1: Core Business (High Priority)</h3>
          ${h1Cards.length === 0 ? '<p style="color: var(--text-secondary);">No tasks</p>' : 
            h1Cards.map(c => `<p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 8px;">• ${c.title}</p>`).join('')}
        </div>
        <div class="card" style="padding: 24px;">
          <h3 style="color: var(--accent-pink); margin-bottom: 12px;">Horizon 2: Emerging (Medium/Low)</h3>
          ${h2Cards.length === 0 ? '<p style="color: var(--text-secondary);">No tasks</p>' : 
            h2Cards.map(c => `<p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 8px;">• ${c.title}</p>`).join('')}
        </div>
      `;
    }

    // 3. Roadmap (Timeline Mock based on status)
    const roadmapContainer = document.getElementById('roadmap-container');
    if (roadmapContainer) {
       const q1 = cards.filter(c => c.columnId === 'done');
       const q2 = cards.filter(c => c.columnId === 'in_progress' || c.columnId === 'in_review');
       const q3 = cards.filter(c => c.columnId === 'backlog' || c.columnId === 'todo');

       roadmapContainer.innerHTML = `
          <div class="card" style="padding: 20px; border-left: 4px solid var(--accent-primary);">
             <h3 style="margin-bottom: 8px;">Past / Completed (${q1.length} tasks)</h3>
             <p style="color: var(--text-secondary); font-size: 14px;">
               ${q1.slice(0, 3).map(c => c.title).join(', ')}${q1.length > 3 ? '...' : ''}
             </p>
          </div>
          <div class="card" style="padding: 20px; border-left: 4px solid var(--accent-pink);">
             <h3 style="margin-bottom: 8px;">Current Focus (${q2.length} tasks)</h3>
             <p style="color: var(--text-secondary); font-size: 14px;">
               ${q2.slice(0, 3).map(c => c.title).join(', ')}${q2.length > 3 ? '...' : ''}
             </p>
          </div>
          <div class="card" style="padding: 20px; border-left: 4px solid var(--accent-green); opacity: 0.7;">
             <h3 style="margin-bottom: 8px;">Upcoming Pipeline (${q3.length} tasks)</h3>
             <p style="color: var(--text-secondary); font-size: 14px;">
               ${q3.slice(0, 3).map(c => c.title).join(', ')}${q3.length > 3 ? '...' : ''}
             </p>
          </div>
       `;
    }

    // 4. Reports (Bar Chart)
    const chart = document.getElementById('reports-chart');
    const labels = document.getElementById('reports-labels');
    if (chart && labels) {
      const columnCounts = this.board.columns.map(col => ({
        title: col.title,
        count: cards.filter(c => c.columnId === col.id).length
      }));
      const maxCount = Math.max(...columnCounts.map(c => c.count), 1); // Avoid div by 0

      chart.innerHTML = columnCounts.map((col, i) => {
        const height = (col.count / maxCount) * 100;
        const colors = ['var(--accent-primary)', 'var(--accent-pink)', 'var(--accent-purple)', 'var(--accent-green)'];
        return `
          <div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 8px; height: 100%;">
             <span style="color: var(--text-primary); font-weight: bold;">${col.count}</span>
             <div style="width: 100%; max-width: 60px; height: ${height}%; background: ${colors[i % colors.length]}; border-radius: 4px 4px 0 0; transition: height 0.5s ease;"></div>
          </div>
        `;
      }).join('');

      labels.innerHTML = columnCounts.map(col => `
          <div style="flex: 1; text-align: center;">${col.title}</div>
      `).join('');
    }
  }

  attachAIListeners() {
    const aiToggleBtn = document.getElementById('btn-toggle-ai');
    const aiDrawer = document.getElementById('ai-drawer');
    const aiCloseBtn = document.getElementById('btn-close-ai');
    const aiInput = document.getElementById('ai-input');
    const aiSendBtn = document.getElementById('btn-send-ai');

    if (aiToggleBtn && aiDrawer) {
      aiToggleBtn.addEventListener('click', () => {
        aiDrawer.classList.toggle('collapsed');
      });
    }

    if (aiCloseBtn && aiDrawer) {
      aiCloseBtn.addEventListener('click', () => {
        aiDrawer.classList.add('collapsed');
      });
    }

    const sendMessage = async () => {
      const text = aiInput.value.trim();
      if (!text) return;

      this.appendChatBubble(text, 'user');
      aiInput.value = '';

      // AI Processing
      const response = await this.aiCopilot.processMessage(text);
      this.appendChatBubble(response.reply, 'ai');
    };

    if (aiSendBtn) aiSendBtn.addEventListener('click', sendMessage);
    if (aiInput) {
      aiInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') sendMessage();
      });
    }

    // Quick prompt chips
    document.querySelectorAll('.quick-prompt-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        if (aiDrawer) aiDrawer.classList.remove('collapsed');
        aiInput.value = chip.innerText;
        sendMessage();
      });
    });
  }

  appendChatBubble(text, sender) {
    const container = document.getElementById('ai-chat-messages');
    if (!container) return;

    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}`;

    const formatted = text
      .replace(/`([^`]+)`/g, '<code style="background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 12px;">$1</code>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>');

    bubble.innerHTML = formatted;
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
  }

  attachGlobalShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Cmd/Ctrl + K focuses search bar
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('search-input');
        if (searchInput) searchInput.focus();
      }
      // Escape closes active modals or AI drawer
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
        const aiDrawer = document.getElementById('ai-drawer');
        if (aiDrawer && !aiDrawer.classList.contains('collapsed')) {
          aiDrawer.classList.add('collapsed');
        }
      }
    });
  }
}

// Initialize application on DOM content loaded
document.addEventListener('DOMContentLoaded', () => {
  window.app = new KanbanApp();
  window.app.init();
});
