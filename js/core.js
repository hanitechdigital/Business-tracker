// js/core.js
import { auth, db } from './firebase.js';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-auth.js";
import { doc, getDoc, addDoc, collection, serverTimestamp, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { getModule } from './registry.js';
import { mountExtraSettings, refreshExtraSettings, cleanupExtraSettings, applyFullPageLanguage } from './settingsHelper.js';

// ═══════════════════════════════════════════
// 🌐 GLOBAL STATE (የመተግበሪያው ሁኔታ)
// ═══════════════════════════════════════════
export const state = {
  user: null,
  tenantId: null,
  tenantData: null,
  role: 'employee',
  branch: null,
  permissions: null,
  plan: 'basic',
  businessType: null,
  module: null,
  lowStockThreshold: 10,
  language: 'am',
};
window.state = state;

// ═══════════════════════════════════════════
// 🛠️ UTILITY FUNCTIONS (ረዳት ተግባራት)
// ═══════════════════════════════════════════
export function esc(s) { 
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); 
}
export function escJs(s) { 
  return String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"); 
}
export function money(n) { 
  return (Math.round((parseFloat(n) || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); 
}
export function todayStr() { 
  const d = new Date(); 
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); 
}
export function thisMonthStr() { 
  const d = new Date(); 
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); 
}
export function thisYearStr() { 
  return new Date().getFullYear().toString(); 
}

// መልእክት (Toast) ማሳያ
export function showToast(msg, type = 'success') {
  const host = document.getElementById('toastHost');
  if (!host) return;
  const existing = host.querySelector('.toast-notification');
  if (existing) existing.remove();
  
  const toast = document.createElement('div');
  toast.className = 'toast-notification ' + (type !== 'success' ? type : '');
  const icon = type === 'error' ? '❌' : type === 'warning' ? '⚠️' : type === 'info' ? 'ℹ️' : '✅';
  toast.innerHTML = `<span>${icon}</span> <span>${esc(msg)}</span>`;
  
  host.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => { 
    toast.classList.remove('show'); 
    setTimeout(() => toast.remove(), 300); 
  }, 3000);
}

// ═══════════════════════════════════════════
// 🔒 FORCE PASSWORD CHANGE ON FIRST LOGIN
// (Admin ወይም Owner የፈጠረው ተጠቃሚ ለመጀመሪያ ጊዜ ሲገባ)
// ═══════════════════════════════════════════
function showForcePasswordChangeModal(user, userData) {
  return new Promise((resolve) => {
    const splash = document.getElementById('splashScreen');
    if (splash) {
      splash.style.display = 'none';
      splash.classList.add('fade-out');
    }

    const existing = document.getElementById('hyForcePassChangeOverlay');
    if (existing) existing.remove();

    const isOwner = (userData.role || '').toLowerCase() === 'owner';
    const roleLabel = isOwner ? 'Owner / Admin' : 'Employee';

    const overlay = document.createElement('div');
    overlay.id = 'hyForcePassChangeOverlay';
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:9999999',
      'background:rgba(15, 23, 42, 0.85)',
      'backdrop-filter:blur(6px)',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding:16px',
      'font-family:inherit'
    ].join(';');

    overlay.innerHTML = `
      <div style="width:100%; max-width:410px; background:var(--card-bg, #ffffff); color:var(--text-main, #0f172a); border-radius:20px; padding:24px 22px; box-shadow:0 24px 50px rgba(0,0,0,0.4); border:2px solid #E6B928;">
        <div style="text-align:center; margin-bottom:16px;">
          <div style="width:58px; height:58px; margin:0 auto 10px; border-radius:50%; background:linear-gradient(135deg,#FCD23A 0%,#E6B928 100%); display:flex; align-items:center; justify-content:center; font-size:28px; box-shadow:0 8px 18px rgba(230,185,40,0.35);">🔐</div>
          <h3 style="margin:0 0 6px; font-size:18px; font-weight:800;">የይለፍ ቃል ይቀይሩ (Change Password)</h3>
          <p style="margin:0; font-size:12.5px; color:var(--text-muted, #64748b); line-height:1.5;">
            ለመጀመሪያ ጊዜ በጊዜያዊ ፓስወርድ ስለገቡ (${esc(roleLabel)})፣ ለደህንነትዎ ሲባል አዲስ የግል ፓስወርድ ማስገባት አለብዎት።
          </p>
          <div style="margin-top:8px; font-size:12px; font-weight:700; color:#B88910;">📧 ${esc(user.email || '')}</div>
        </div>

        <div id="hyForcePassErr" style="display:none; background:rgba(239,68,68,0.12); color:#dc2626; border:1px solid rgba(239,68,68,0.35); padding:9px 12px; border-radius:10px; font-size:12px; font-weight:600; margin-bottom:12px;"></div>

        <label style="display:block; font-size:12.5px; font-weight:700; margin-bottom:5px;">🔑 አዲስ ፓስወርድ (ቢያንስ 6 ፊደላት/ቁጥር) *</label>
        <input type="password" id="hyFirstNewPass" placeholder="••••••" autocomplete="new-password"
          style="width:100%; padding:11px 12px; border-radius:10px; border:1px solid var(--border, #cbd5e1); background:var(--bg, #f8fafc); color:inherit; font-size:14px; margin-bottom:12px; box-sizing:border-box;">

        <label style="display:block; font-size:12.5px; font-weight:700; margin-bottom:5px;">✅ አዲሱን ፓስወርድ በድጋሚ ያረጋግጡ *</label>
        <input type="password" id="hyFirstConfirmPass" placeholder="••••••" autocomplete="new-password"
          style="width:100%; padding:11px 12px; border-radius:10px; border:1px solid var(--border, #cbd5e1); background:var(--bg, #f8fafc); color:inherit; font-size:14px; margin-bottom:12px; box-sizing:border-box;">

        <div id="hyFirstCurrPassWrap" style="display:none; margin-bottom:12px;">
          <label style="display:block; font-size:12.5px; font-weight:700; margin-bottom:5px;">🔒 የአሁኑ ጊዜያዊ ፓስወርድ (Current Password) *</label>
          <input type="password" id="hyFirstCurrPass" placeholder="ጊዜያዊ ፓስወርድ ያስገቡ" autocomplete="current-password"
            style="width:100%; padding:11px 12px; border-radius:10px; border:1px solid var(--border, #cbd5e1); background:var(--bg, #f8fafc); color:inherit; font-size:14px; box-sizing:border-box;">
        </div>

        <button type="button" id="hyFirstPassSubmitBtn"
          style="width:100%; padding:12px; border:none; border-radius:12px; background:linear-gradient(135deg,#FCD23A 0%,#E6B928 100%); color:#1F242D; font-size:14px; font-weight:800; cursor:pointer; box-shadow:0 8px 18px rgba(230,185,40,0.3);">
          💾 ፓስወርድ ቀይርና ቀጥል
        </button>

        <button type="button" id="hyFirstPassLogoutBtn"
          style="width:100%; margin-top:8px; padding:9px; border:1px solid var(--border, #cbd5e1); border-radius:10px; background:transparent; color:var(--text-muted, #64748b); font-size:12.5px; font-weight:600; cursor:pointer;">
          🚪 ውጣ (Sign Out)
        </button>
      </div>
    `;

    document.body.appendChild(overlay);

    const errBox = document.getElementById('hyForcePassErr');
    const submitBtn = document.getElementById('hyFirstPassSubmitBtn');
    const logoutBtn = document.getElementById('hyFirstPassLogoutBtn');

    function showErr(msg) {
      errBox.textContent = msg;
      errBox.style.display = 'block';
    }

    logoutBtn.onclick = async () => {
      overlay.remove();
      await signOut(auth);
    };

    submitBtn.onclick = async () => {
      errBox.style.display = 'none';
      const newPass = document.getElementById('hyFirstNewPass')?.value || '';
      const confirmPass = document.getElementById('hyFirstConfirmPass')?.value || '';
      const currPass = document.getElementById('hyFirstCurrPass')?.value || '';

      if (newPass.length < 6) {
        return showErr('⚠️ አዲሱ ፓስወርድ ቢያንስ 6 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      }
      if (newPass === '123456') {
        return showErr('⚠️ እባክዎ ከ "123456" የተለየ ጠንካራ ፓስወርድ ይምረጡ።');
      }
      if (newPass !== confirmPass) {
        return showErr('⚠️ ያስገቧቸው ሁለቱ ፓስወርዶች አይመሳሰሉም።');
      }

      submitBtn.disabled = true;
      submitBtn.textContent = '⏳ በማስቀመጥ ላይ...';

      try {
        await updatePassword(user, newPass);
        await updateDoc(doc(db, 'users', user.uid), {
          isTempPassword: false,
          mustChangePassword: false,
          passwordChangedAt: serverTimestamp()
        });
        overlay.remove();
        showToast('✅ አዲሱ ፓስወርድ በተሳካ ሁኔታ ተቀይሯል!');
        resolve();
      } catch (err) {
        if (err.code === 'auth/requires-recent-login') {
          const wrap = document.getElementById('hyFirstCurrPassWrap');
          if (wrap) wrap.style.display = 'block';
          if (currPass && user.email) {
            try {
              const cred = EmailAuthProvider.credential(user.email, currPass);
              await reauthenticateWithCredential(user, cred);
              await updatePassword(user, newPass);
              await updateDoc(doc(db, 'users', user.uid), {
                isTempPassword: false,
                mustChangePassword: false,
                passwordChangedAt: serverTimestamp()
              });
              overlay.remove();
              showToast('✅ አዲሱ ፓስወርድ በተሳካ ሁኔታ ተቀይሯል!');
              resolve();
              return;
            } catch (reErr) {
              showErr('❌ የአሁኑ ጊዜያዊ ፓስወርድ ትክክል አይደለም: ' + reErr.message);
            }
          } else {
            showErr('⚠️ እባክዎ ከላይ የአሁኑን ጊዜያዊ ፓስወርድ ያስገቡና በድጋሚ ይጫኑ።');
          }
        } else {
          showErr('❌ ስህተት: ' + err.message);
        }
        submitBtn.disabled = false;
        submitBtn.textContent = '💾 ፓስወርድ ቀይርና ቀጥል';
      }
    };
  });
}

// ═══════════════════════════════════════════
// 🔐 AUTH (መግቢያ እና መውጫ)
// ═══════════════════════════════════════════
window.login = async function() {
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const errEl = document.getElementById('loginError');
  const btn = document.getElementById('loginBtn');
  
  errEl.classList.remove('show');
  if (!email || !password) {
    errEl.textContent = '⚠️ Email እና Password ያስፈልጋሉ';
    errEl.classList.add('show'); return;
  }
  
  btn.disabled = true; 
  btn.textContent = '⏳ በመግባት ላይ...';
  
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    let msg = '❌ Email ወይም Password ትክክል አይደለም';
    if (err.code === 'auth/too-many-requests') msg = '❌ ብዙ ሙከራ። ቆይተህ ሞክር።';
    errEl.textContent = msg; 
    errEl.classList.add('show');
    btn.disabled = false; 
    btn.textContent = '🔓 Sign In';
  }
};

window.logout = function() {
  cleanupExtraSettings();
  if (state.module?.cleanup) state.module.cleanup();
  signOut(auth);
};

window.forgotPassword = async function(e) {
  if (e) e.preventDefault();
  const email = document.getElementById('email').value.trim();
  if (!email) return alert('⚠️ እባክህ መጀመሪያ Email አስገባ');
  try {
    await addDoc(collection(db, 'passwordRequests'), { 
      email, requestedAt: serverTimestamp(), status: 'pending' 
    });
    alert(`✅ ጥያቄ ተልኳል!\n\n${email}`);
  } catch (err) { alert('❌ ስህተት: ' + err.message); }
};

// ═══════════════════════════════════════════
// 🚦 AUTH STATE & TENANT LOAD
// ═══════════════════════════════════════════
onAuthStateChanged(auth, async (user) => {
  if (user) {
    document.getElementById('loginScreen').classList.add('hidden');
    await loadUserAndTenant(user);
  } else {
    cleanupExtraSettings();
    document.getElementById('hyForcePassChangeOverlay')?.remove();
    const splash = document.getElementById('splashScreen');
    if (splash) {
      splash.style.display = 'none'; 
      splash.classList.add('fade-out');
    }
    
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('mainApp').classList.remove('show');
    document.getElementById('blockScreen').classList.add('hidden');
    
    const btn = document.getElementById('loginBtn');
    if (btn) { btn.disabled = false; btn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 8px;"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line></svg><span>Sign In</span>'; }
    document.getElementById('email').value = '';
    document.getElementById('password').value = '';
    
    state.user = null;
    state.tenantId = null;
    state.tenantData = null;
    state.branch = null;
    state.permissions = null;
    state.language = 'am';
  }
});

async function loadUserAndTenant(user) {
  state.user = user;
  try {
    // 1. የተጠቃሚውን መረጃ መጫን
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    if (!userDoc.exists()) {
      showToast('ተጠቃሚ መረጃ አልተገኘም', 'error');
      await signOut(auth); return;
    }
    const userData = userDoc.data();
    if ((userData.role || '').toLowerCase() === 'employee' && userData.active === false) {
      showToast('አካውንትዎ በአሰሪው ተቋርጧል', 'error');
      await signOut(auth);
      return;
    }

    // 1.5. Admin ወይም Owner የፈጠረው ተጠቃሚ ለመጀመሪያ ጊዜ ሲገባ Password እንዲቀይር ማስገደድ
    const requiresFirstLoginPasswordChange =
      userData.mustChangePassword === true ||
      userData.isTempPassword === true ||
      userData.forcePasswordChange === true ||
      userData.firstLogin === true;

    if (requiresFirstLoginPasswordChange) {
      await showForcePasswordChangeModal(user, userData);
      userData.isTempPassword = false;
      userData.mustChangePassword = false;
    }

    state.tenantId = userData.tenantId;
    state.role = (userData.role || 'employee').toLowerCase();
    state.branch = userData.branch || userData.branchName || null;
    state.permissions = Array.isArray(userData.permissions) ? userData.permissions : null;

    if (state.role !== 'owner' && state.branch) {
      try {
        localStorage.setItem('hy_selected_branch_v1', state.branch);
      } catch (_) {}
    }

    // 2. የንግዱን (Tenant) መረጃ መጫን
    const tenantDoc = await getDoc(doc(db, 'tenants', state.tenantId));
    if (!tenantDoc.exists()) {
      showToast('ንግድ አልተገኘም', 'error');
      await signOut(auth); return;
    }
    const tenant = tenantDoc.data();
    state.tenantData = tenant;
    state.plan = tenant.plan || 'basic';
    state.businessType = tenant.businessType || 'retail';
    state.lowStockThreshold = tenant.lowStockThreshold || 10;
    state.language = tenant.language || 'am';

    // 3. የአካውንት ማብቂያ እና መታገድ ማረጋገጫ
    if (tenant.isSuspended) {
      return showBlockScreen('suspended', '⏸️ አካውንት ተቋርጧል', 'ይህ አካውንት በአስተዳዳሪው ተቋርጧል። እባክህ አስተዳዳሪውን አግኝ።');
    }
    if (tenant.expiryDate) {
      const exp = new Date(tenant.expiryDate); exp.setHours(0,0,0,0);
      const today = new Date(); today.setHours(0,0,0,0);
      if (exp < today) {
        return showBlockScreen('expired', '⏰ የአገልግሎት ጊዜ አልቋል', `የአገልግሎት ጊዜዎ አልቋል (${tenant.expiryDate})። እባክህ አስተዳዳሪውን አግኝ።`);
      }
    }

    // 4. ለዘርፉ የሚሆን ኮድ (Module) መጫን
    const module = getModule(state.businessType);
    if (!module) {
      return showBlockScreen('error', '❌ ኮድ አልተገኘም', `የዚህ ዘርፍ (${state.businessType}) ሶፍትዌር አልተገኘም።`);
    }
    state.module = module;

    // 5. የራስጌ መረጃዎችን ማሳየት (ከስህተት ነፃ ለማድረግ የተስተካከለ)
    const bizNameEl = document.getElementById('hdrBusinessName');
    if (bizNameEl) bizNameEl.textContent = tenant.name || 'Business';
    
    const userEmailEl = document.getElementById('hdrUserEmail');
    if (userEmailEl) userEmailEl.textContent = user.email;
    
    const userInitialEl = document.getElementById('hdrUserInitial');
    if (userInitialEl) {
      if (!userInitialEl.querySelector('img')) {
        userInitialEl.textContent = (user.email || 'U').charAt(0).toUpperCase();
      }
    }
    
    const roleMap = { owner: '👑 Owner', manager: '🎯 Manager', employee: '👤 Employee' };
    const roleBadgeEl = document.getElementById('hdrRoleBadge');
    if (roleBadgeEl) roleBadgeEl.textContent = roleMap[state.role] || 'User';

    // 6. ገጽታ (Theme) ማስተካከል (ስህተት እንዳይፈጥር የተስተካከለ)
    const logoIconEl = document.getElementById('loginLogoIcon');
    if (logoIconEl && !logoIconEl.querySelector('img')) {
      logoIconEl.textContent = module.icon || '⚡';
    }
    
    const subTitleEl = document.getElementById('loginSubtitle');
    if (subTitleEl) subTitleEl.textContent = (module.name || 'BUSINESS').toUpperCase();
    
    document.body.setAttribute('data-module', state.businessType);
    
    if (tenant.darkMode) document.body.classList.add('dark-mode');
    if (typeof window.syncThemeToggleIcon === 'function') window.syncThemeToggleIcon();

    // 7. መተግበሪያውን ማሳየት እና ዘርፉን መጫን
    document.getElementById('mainApp').classList.add('show');
    document.getElementById('blockScreen').classList.add('hidden');
    await mountModule(module);
    
    const splash = document.getElementById('splashScreen');
    if (splash) splash.classList.add('fade-out');

  } catch (err) {
    console.error(err);
    showToast('ስህተት: ' + err.message, 'error');
  }
}

function showBlockScreen(type, title, message) {
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('show');
  document.getElementById('blockScreen').classList.remove('hidden');
  document.getElementById('blockIcon').textContent = type === 'suspended' ? '⏸️' : type === 'expired' ? '⏰' : '❌';
  document.getElementById('blockTitle').textContent = title;
  document.getElementById('blockMessage').textContent = message;
  const splash = document.getElementById('splashScreen');
  if (splash) splash.classList.add('fade-out');
}

// ═══════════════════════════════════════════
// 🧩 MODULE MOUNTING (የዘርፍ ኮድ መጫኛ)
// ═══════════════════════════════════════════
async function mountModule(module) {
  const allNav = module.navItems || [];
  const allowedNav = (state.role !== 'owner' && Array.isArray(state.permissions))
    ? allNav.filter(item => state.permissions.includes(item.id))
    : allNav;
  const visibleNav = allowedNav.length > 0 ? allowedNav : allNav;

  // 💻 በ Desktop Sidebar ላይ "More / Settings (panel8)" ሁልጊዜ መጨረሻ ላይ እንዲቀመጥ
  const isMoreItem = (item) =>
    item.id === 'panel8' ||
    /more|setting|ተጨማሪ|ቅንብር/i.test(item.label || '');
  const desktopNav = [
    ...visibleNav.filter(item => !isMoreItem(item)),
    ...visibleNav.filter(item => isMoreItem(item))
  ];

  // 1. የጎን ማውጫ (Sidebar) ማዘጋጀት
  const sidebar = document.getElementById('sidebarNav');
  sidebar.innerHTML = desktopNav.map(item => `
    <div class="menu-header ${item.default ? 'active' : ''}" 
         onclick="switchPage('${item.id}', this)" data-tab="${item.id}">
      <div class="m-left"><i>${item.icon}</i> <span>${esc(item.label)}</span></div>
    </div>
  `).join('');

  // 2. የሞባይል የታችኛው ማውጫ (Mobile Bottom Nav) - 5 ዋና ቁልፎች (በ Quick Actions ያሉትን ደግሞ ቀይሮ Settings/More ማካተት)
  const mobileNav = document.getElementById('mobileBottomNav');
  const defaultNav = visibleNav.find(i => i.default) || visibleNav[0];
  const settingsNav = visibleNav.find(i => isMoreItem(i)) || { id: 'panel8', label: 'Settings', icon: '⚙️' };
  const candidatePool = visibleNav.filter(i => i.id !== defaultNav?.id && i.id !== settingsNav?.id);

  // በ Quick Actions ውስጥ ያሉትን (በ Home panel ላይ የሚታዩትን) ለይቶ ለመቀየር
  const homePanelHtml = (module.panels || []).find(p => p.id === 'panelMobileHome')?.html || '';
  const isInQuickActions = (navItem) => {
    if (!navItem?.id) return false;
    return homePanelHtml.includes(`'${navItem.id}'`) || homePanelHtml.includes(`"${navItem.id}"`);
  };

  const nonQuickCandidates = candidatePool.filter(i => !isInQuickActions(i));
  const quickCandidates = candidatePool.filter(i => isInQuickActions(i));
  const orderedMiddle = [...nonQuickCandidates, ...quickCandidates].slice(0, 3);

  const mobileItems = [
    ...(defaultNav ? [defaultNav] : []),
    ...orderedMiddle,
    ...(settingsNav ? [settingsNav] : [])
  ].slice(0, 5);

  mobileNav.innerHTML = mobileItems.map(item => `
    <button class="mobile-nav-item ${item.default ? 'active' : ''}" 
            data-tab="${item.id}" 
            onclick="mobileNavClick('${item.id}', this)">
      <span class="nav-icon">${item.icon}</span><span>${esc(item.label)}</span>
    </button>
  `).join('');

  // 3. የዘርፉን ገጾች (Panels) መጫን
  const panelHost = document.getElementById('modulePanels');
  panelHost.innerHTML = (module.panels || []).map(p => `
    <div class="panel" id="${p.id}">${p.html || ''}</div>
  `).join('');

  // 4. ዘርፉ የራሱን ስራዎች (Data load, events) እንዲጀምር ማድረግ
  if (module.init) await module.init(state);

  // 5. የጋራ ተጨማሪ Settings መጫን
  mountExtraSettings(state);

  // 6. የመጀመሪያውን ገጽ ማሳየት
  const defaultItem = visibleNav.find(i => i.default) || visibleNav[0];
  if (defaultItem) switchPage(defaultItem.id, null);
  else applyFullPageLanguage(state.language);

  // 7. በ Desktop/Tablet ላይ በቀኝ በኩል የሚጨመሩ ዝርዝሮች በ Card Grid እንዲቀመጡ መከታተያ
  startDesktopCardObserver();
}

let desktopCardObserver = null;

export function applyDesktopTabCards() {
  if (window.innerWidth < 768) return;

  const activePanel = document.querySelector('#modulePanels .panel.active');
  if (!activePanel) return;

  activePanel.style.maxWidth = '100%';

  activePanel.querySelectorAll('.card').forEach((card) => {
    if (card.closest('#extraSettingsSectionsMount')) return;

    const containers = [card, ...card.querySelectorAll('div, tbody')];
    containers.forEach((box) => {
      if (
        box.classList.contains('dt-auto-card-grid') ||
        box.classList.contains('stats-grid') ||
        box.classList.contains('grid') ||
        box.classList.contains('filters')
      ) return;

      const children = Array.from(box.children).filter(
        (el) =>
          el.tagName === 'DIV' &&
          !el.classList.contains('card-title') &&
          !el.querySelector('input, select, textarea') &&
          el.textContent.trim().length > 0
      );

      if (children.length >= 2) {
        box.classList.add('dt-auto-card-grid');
      }
    });
  });
}
window.applyDesktopTabCards = applyDesktopTabCards;

function startDesktopCardObserver() {
  if (desktopCardObserver) desktopCardObserver.disconnect();
  const host = document.getElementById('modulePanels');
  if (!host) return;
  desktopCardObserver = new MutationObserver(() => {
    applyDesktopTabCards();
  });
  desktopCardObserver.observe(host, { childList: true, subtree: true });
  applyDesktopTabCards();
}

// ═══════════════════════════════════════════
// 🧭 NAVIGATION (ገጽ መቀየሪያ)
// ═══════════════════════════════════════════
export function switchPage(panelId, btnEl) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById(panelId);
  if (panel) panel.classList.add('active');
  
  document.querySelectorAll('.menu-header').forEach(m => m.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  else {
    const match = document.querySelector(`.menu-header[data-tab="${panelId}"]`);
    if (match) match.classList.add('active');
  }
  
  document.querySelectorAll('.mobile-nav-item').forEach(b => b.classList.remove('active'));
  const mb = document.querySelector(`.mobile-nav-item[data-tab="${panelId}"]`);
  if (mb) mb.classList.add('active');
  
  const titleEl = document.getElementById('currentMobileTabTitle');
  if (titleEl) {
    const item = state.module?.navItems?.find(i => i.id === panelId);
    titleEl.textContent = item?.label || 'Home';
  }

  if (panelId === 'panel8') refreshExtraSettings();
  
  if (state.module?.onPageChange) state.module.onPageChange(panelId);

  applyFullPageLanguage(state.language);
  if (typeof window.applyGymLanguage === 'function') window.applyGymLanguage(state.language);
  setTimeout(() => {
    applyDesktopTabCards();
    if (typeof window.applyGymLanguage === 'function') window.applyGymLanguage(state.language);
  }, 150);
}
window.switchPage = switchPage;

export function mobileNavClick(panelId, btnEl) {
  switchPage(panelId, null);
  if (btnEl) {
    document.querySelectorAll('.mobile-nav-item').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
}
window.mobileNavClick = mobileNavClick;

// ═══════════════════════════════════════════
// 🎨 EXTRA GLOBAL CONTROLS
// ═══════════════════════════════════════════
window.toggleModernMenu = function() {
  document.getElementById('modernMobileMenu').classList.toggle('open');
};

window.syncThemeToggleIcon = function() {
  const btn = document.getElementById('hdrThemeBtn');
  if (!btn) return;
  const isDark = document.body.classList.contains('dark-mode');
  btn.textContent = isDark ? '☀️' : '🌙';
  btn.title = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
};

window.toggleDarkModeBtn = async function() {
  const isDark = !document.body.classList.contains('dark-mode');
  if (isDark) document.body.classList.add('dark-mode');
  else document.body.classList.remove('dark-mode');
  window.syncThemeToggleIcon();
  
  if (state.tenantId) {
    try {
      await updateDoc(doc(db, 'tenants', state.tenantId), { darkMode: isDark });
    } catch (e) { console.error("Dark mode save failed", e); }
  }
};

// ═══════════════════════════════════════════
// 🏢 HAMBURGER (☰) -> BRANCH SWITCH BRIDGE
// ═══════════════════════════════════════════
window.handleHamburgerBranchSwitch = function(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (typeof window.openGymBranchPopover === 'function') {
    window.openGymBranchPopover();
    return;
  }
  if (typeof window.openBranchSwitchModal === 'function') {
    window.openBranchSwitchModal();
    return;
  }
  if (typeof window.toggleModernMenu === 'function') {
    window.toggleModernMenu();
  }
};


// ═══════════════════════════════════════════
// 🌐 FULL PAGE & DYNAMIC CONTENT LANGUAGE SYNC
// ═══════════════════════════════════════════
window.syncAllLanguage = function(lang) {
  const targetLang = lang || state.language || 'am';
  state.language = targetLang;
  applyFullPageLanguage(targetLang);
  if (typeof window.applyGymLanguage === 'function') {
    window.applyGymLanguage(targetLang);
  }
};

let langMutTimer = null;
const globalLangObserver = new MutationObserver(() => {
  clearTimeout(langMutTimer);
  langMutTimer = setTimeout(() => {
    if (typeof window.applyGymLanguage === 'function') {
      window.applyGymLanguage(state.language);
    }
  }, 80);
});
window.addEventListener('DOMContentLoaded', () => {
  const appEl = document.getElementById('mainApp');
  const modalEl = document.getElementById('globalModalContainer');
  if (appEl) globalLangObserver.observe(appEl, { childList: true, subtree: true });
  if (modalEl) globalLangObserver.observe(modalEl, { childList: true, subtree: true });
});
