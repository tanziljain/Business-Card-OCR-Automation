// Toast notification system
function showToast(message, type = 'info') {
  // Create toast container if it doesn't exist
  let toastContainer = document.getElementById('toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    toastContainer.style.position = 'fixed';
    toastContainer.style.top = '20px';
    toastContainer.style.right = '20px';
    toastContainer.style.zIndex = '1100';
    document.body.appendChild(toastContainer);
  }

  // Create toast element
  const toast = document.createElement('div');
  toast.className = `toast show align-items-center text-white bg-${type} border-0`;
  toast.role = 'alert';
  toast.setAttribute('aria-live', 'assertive');
  toast.setAttribute('aria-atomic', 'true');
  
  // Add close button
  toast.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'} me-2"></i>
        ${message}
      </div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
  `;
  
  // Add to container
  toastContainer.appendChild(toast);
  
  // Auto-remove after delay
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 5000);
  
  // Make close button work
  const closeBtn = toast.querySelector('.btn-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    });
  }
}

/* Storage helpers */
function getUser() { try { return JSON.parse(localStorage.getItem('vi_user') || 'null'); } catch { return null; } }
function setUser(user) { localStorage.setItem('vi_user', JSON.stringify(user)); }
function clearUser() { localStorage.removeItem('vi_user'); localStorage.removeItem('vi_token'); }

// Logout helper available to UI
export async function logout() {
  const token = getAuthToken && typeof getAuthToken === 'function' ? getAuthToken() : localStorage.getItem('vi_token');
  try {
    if (token) {
      await fetch(getApiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    }
  } catch (_) {
    // ignore network errors on logout
  } finally {
    clearUser();
    window.location.href = 'login.html';
  }
}

// Make available for inline onclick="logout()" usage
// Safe no-op override if bundlers minify module scope
if (typeof window !== 'undefined') {
  // eslint-disable-next-line no-undef
  window.logout = logout;
}
function getCards() { try { return JSON.parse(localStorage.getItem('vi_cards') || '[]'); } catch { return []; } }
export function getSettings() { try { return JSON.parse(localStorage.getItem('vi_settings') || '{}'); } catch { return {}; } }
function setCards(cards) { localStorage.setItem('vi_cards', JSON.stringify(cards)); }
export function getAuthToken() { return localStorage.getItem('vi_token'); }

// API base helper: if page is on a different local port, use Flask default 8080; else same-origin
function getApiUrl(path) {
  if (typeof window === 'undefined' || !/^https?:\/\//i.test(window.location.origin || '')) {
    return 'http://127.0.0.1:8080' + path;
  }
  const loc = window.location;
  const isLocalhost = /^(localhost|127\.0\.0\.1)$/i.test(loc.hostname);
  const port = (loc.port || '').toString();
  const base = (isLocalhost && port && port !== '8080')
    ? 'http://127.0.0.1:8080'
    : loc.origin;
  return base.replace(/\/$/, '') + path;
}

function updateThemeToggle(toggle) {
  const isDark = document.documentElement.classList.contains('theme-dark');
  const icon = toggle?.querySelector('i');
  const text = toggle?.querySelector('span');

  if (isDark) {
    icon?.classList.remove('fa-moon');
    icon?.classList.add('fa-sun');
    if (text) text.textContent = text.getAttribute('data-light-text') || 'Light';
  } else {
    icon?.classList.remove('fa-sun');
    icon?.classList.add('fa-moon');
    if (text) text.textContent = text.getAttribute('data-dark-text') || 'Dark';
  }
}

export function setTheme(theme) {
  localStorage.setItem('vi_theme', theme);
  if (theme === 'dark') {
    document.documentElement.classList.add('theme-dark');
  } else {
    document.documentElement.classList.remove('theme-dark');
  }
  updateThemeToggle(document.getElementById('themeToggle'));
  
  // Dispatch event for any components that need to update on theme change
  document.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme } }));
}

let translations = {};

function translatePage(data) {
  translations = data;
  // For text content
  document.querySelectorAll('[data-translate]').forEach(el => {
    const key = el.getAttribute('data-translate');
    if (translations[key]) {
      el.textContent = translations[key];
    }
  });
  // For placeholder attributes
  document.querySelectorAll('[data-translate-placeholder]').forEach(el => {
    const key = el.getAttribute('data-translate-placeholder');
    if (translations[key]) {
      el.placeholder = translations[key];
    }
  });
}

export async function setLanguage(lang) {
  try {
    // Fetch base language file (e.g., en.json)
    const baseResponse = await fetch(`./static/lang/${lang}.json`);
    const baseData = baseResponse.ok ? await baseResponse.json() : {};
    if (!baseResponse.ok) {
        console.error(`Could not load base language file: ${lang}.json`);
    }

    let mergedData = { ...baseData };

    // Determine current page and fetch page-specific language file
    const currentPage = window.location.pathname.split('/').pop().replace('.html', '');
    if (currentPage && currentPage !== 'index') {
        const pageLangFile = `./static/lang/${currentPage}_${lang}.json`;
        try {
            const pageResponse = await fetch(pageLangFile);
            if (pageResponse.ok) {
                const pageData = await pageResponse.json();
                mergedData = { ...mergedData, ...pageData }; // Page-specific overrides base
            }
        } catch (pageError) {
            // It's okay if page-specific file doesn't exist
        }
    }

    translatePage(mergedData);
    localStorage.setItem('vi_language', lang);
  } catch (error) {
    console.error('Error setting language:', error);
  }
}

/* Navbar wiring */
export function initNavbar() {
  console.log('initNavbar called');
  const navUser = document.getElementById('navUser');
  const logoutLink = document.getElementById('logoutLink');
  const user = getUser();
  if (navUser) {
    if (user) {
      navUser.textContent = user.name || user.email;
      navUser.href = 'account.html';
      navUser.classList.remove('hidden');
    } else {
      navUser.textContent = '';
      navUser.removeAttribute('href');
      navUser.classList.add('hidden');
    }
  }
  
  // Initialize theme
  const savedTheme = localStorage.getItem('vi_theme') || 'light';
  setTheme(savedTheme);
  
  // Initialize language
  const savedLang = localStorage.getItem('vi_language') || 'en';
  setLanguage(savedLang);
  
  // Set up theme toggle
  const toggle = document.getElementById('themeToggle');
  if (toggle) {
    console.log('Theme toggle element found');
    // Set initial state
    updateThemeToggle(toggle);
    
    // Add click handler
    toggle.addEventListener('click', () => {
      console.log('Theme toggle clicked');
      const isDark = document.documentElement.classList.contains('theme-dark');
      const newTheme = isDark ? 'light' : 'dark';
      setTheme(newTheme);
    });
  }
  
  // Set up language selector
  const langOptions = document.querySelectorAll('.language-option');
  langOptions.forEach(option => {
    option.addEventListener('click', (e) => {
      e.preventDefault();
      const lang = option.getAttribute('data-lang');
      setLanguage(lang);
    });
  });
  
  // Highlight current language
  const currentLang = localStorage.getItem('vi_language') || 'en';
  langOptions.forEach(option => {
    if (option.getAttribute('data-lang') === currentLang) {
      option.classList.add('active');
    } else {
      option.classList.remove('active');
    }
  });


  if (logoutLink) {
    logoutLink.classList.toggle('hidden', !user);
    logoutLink.addEventListener('click', async (e) => { e.preventDefault(); await logout(); });
  }
}

/* Auth */
export function initLogin() {
  const form = document.getElementById('formLogin');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorBox = document.getElementById('loginError');
    if (errorBox) { errorBox.classList.add('d-none'); errorBox.textContent = ''; }

    try {
      const url = getApiUrl('/api/auth/login');
      console.log('[Login] POST', url);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error || data?.message || `Login failed (HTTP ${res.status})`;
        if (errorBox) { errorBox.textContent = msg; errorBox.classList.remove('d-none'); }
        return;
      }
      const { access_token, user } = data || {};
      if (access_token) localStorage.setItem('vi_token', access_token);
      if (user) setUser(user);
      const next = (user && user.department) ? 'dashboard.html' : 'departments.html';
      window.location.href = next;
    } catch (err) {
      if (errorBox) { errorBox.textContent = 'Network error. Please try again.'; errorBox.classList.remove('d-none'); }
      console.error('Login error:', err);
    }
  });
}

export function initSignup() {
  const form = document.getElementById('formSignup');
  if (!form) return;
  const pwd = document.getElementById('signupPassword');
  const confirm = document.getElementById('signupConfirm');
  const policy = document.getElementById('passwordPolicy');

  function validatePassword(value) {
    // Relaxed: accept any password (no complexity rules)
    if (policy) {
      // Optionally gray out or mark rules as satisfied; here we hide the policy UI
      policy.style.display = 'none';
    }
    return true;
  }

  pwd?.addEventListener('input', () => validatePassword(pwd.value));
  confirm?.addEventListener('input', () => {
    confirm.setCustomValidity(confirm.value === pwd.value ? '' : 'Passwords do not match');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('signupEmail').value.trim();
    const name = document.getElementById('signupName').value.trim();
    if (!validatePassword(pwd.value)) { alert('Please meet all password requirements.'); return; }
    if (confirm.value !== pwd.value) { alert('Passwords do not match.'); return; }

    try {
      // Register
      const regRes = await fetch(getApiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password: pwd.value })
      });
      const regData = await regRes.json().catch(() => ({}));
      if (!regRes.ok) {
        alert(regData?.error || regData?.message || `Signup failed (HTTP ${regRes.status})`);
        return;
      }
      // Auto-login
      const loginRes = await fetch(getApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pwd.value })
      });
      const loginData = await loginRes.json().catch(() => ({}));
      if (!loginRes.ok) {
        alert(loginData?.error || loginData?.message || 'Account created, but auto-login failed. Please sign in.');
        window.location.href = 'login.html';
        return;
      }
      const { access_token, user } = loginData || {};
      if (access_token) localStorage.setItem('vi_token', access_token);
      if (user) setUser(user);
      window.location.href = 'departments.html';
    } catch (err) {
      console.error('Signup error:', err);
      alert('Network error. Please try again.');
    }
  });
}

/* Departments */
export function initDepartments() {
  const form = document.getElementById('formDepartment');
  if (!form) return;
  const user = getUser();
  if (!user) { window.location.href = 'login.html'; return; }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    user.department = document.getElementById('departmentSelect').value;
    user.departmentNotes = document.getElementById('departmentNotes').value;
    setUser(user);
    window.location.href = 'dashboard.html';
  });
}

/* Dashboard / Upload + OCR */
export function initDashboard() {
  console.log('initDashboard called');
  const formUpload = document.getElementById('formUpload');
  if (!formUpload) {
    console.error('formUpload element not found');
    return;
  }
  const user = getUser();
  if (!user) { window.location.href = 'login.html'; return; }

  const dz = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const browseBtn = document.getElementById('browseBtn');
  const preview = document.getElementById('preview');
  const spinner = document.getElementById('spinner');
  const previewContainer = document.getElementById('previewContainer');
  const dropzoneContent = dz?.querySelector('.dropzone-content');
  const removeImage = document.getElementById('removeImage');
  const processBtn = document.getElementById('processBtn');
  // Enable camera capture where supported
  if (fileInput) fileInput.setAttribute('capture', 'environment');
  const rotateLeft = document.getElementById('rotateLeft');
  const rotateRight = document.getElementById('rotateRight');
  let currentImageBlob = null;
  const qrScannerModal = document.getElementById('qrScannerModal');
  let html5QrCode = null;

  function showPreview(file) {
    const reader = new FileReader();
    reader.onload = e => {
      preview.src = e.target.result;
      preview.classList.remove('d-none');
      previewContainer?.classList.remove('d-none');
      dropzoneContent?.classList.add('d-none');
      if (processBtn) processBtn.disabled = false;
    };
    reader.readAsDataURL(file);
    currentImageBlob = file;
  }

  browseBtn.addEventListener('click', () => fileInput.click());
  dz?.addEventListener('click', (e) => {
    if (!(e.target.closest('#browseBtn') || e.target.closest('#scanQrBtn') || e.target.closest('#removeImage'))) {
      fileInput.click();
    }
  });
  ['dragenter','dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); dz.classList.add('dragover'); }));
  ['dragleave','drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); dz.classList.remove('dragover'); }));
  dz.addEventListener('drop', e => { 
    console.log('File dropped');
    const file = e.dataTransfer.files[0]; 
    if (file) { 
      fileInput.files = e.dataTransfer.files; 
      showPreview(file);
    }
  });
  fileInput.addEventListener('change', e => { 
    console.log('File selected via input');
    const file = e.target.files[0]; 
    if (file) showPreview(file); 
  });

  removeImage?.addEventListener('click', () => {
    currentImageBlob = null;
    if (fileInput) fileInput.value = '';
    preview.src = '';
    previewContainer?.classList.add('d-none');
    dropzoneContent?.classList.remove('d-none');
    if (processBtn) processBtn.disabled = true;
  });

  async function rotatePreview(direction) {
    if (!currentImageBlob) return;
    const angle = direction === 'left' ? -90 : 90;
    currentImageBlob = await rotateBlob(currentImageBlob, (angle + 360) % 360);
    const url = URL.createObjectURL(currentImageBlob);
    preview.src = url;
  }
  rotateLeft?.addEventListener('click', () => rotatePreview('left'));
  rotateRight?.addEventListener('click', () => rotatePreview('right'));

  formUpload.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = currentImageBlob || fileInput.files[0];
    if (!file) return alert('Please select an image');
    if (!(file.type || '').match(/image\/(png|jpeg)/)) return alert('Only PNG or JPG allowed');
    if ((file.size || 0) > 10 * 1024 * 1024) return alert('Max file size is 10 MB');

    console.log('Starting OCR process...', { fileSize: file.size, fileType: file.type });
    spinner?.classList.add('show');
    
    try {
      console.log('Preprocessing image...');
      const prepared = await preprocessImage(file);
      console.log('Image preprocessed, starting OCR...');
      
      const text = await recognizeWithFallback(prepared);
      console.log('OCR completed, extracted text:', text);
      
      const extracted = parseText(text || '');
      console.log('Parsed data:', extracted);
      
      fillDetailsForm(extracted, user);
      // Auto-save even if some fields are missing
      autoSaveExtracted(extracted, user);
      
      if (text && text.trim().length > 0) {
        alert('OCR completed successfully! Check the extracted details below.');
      } else {
        alert('OCR completed but no text was extracted. Please try a clearer image.');
      }
    } catch (err) {
      console.error('OCR Error:', err);
      alert('Failed to extract text. Please try a clearer image. Check console for details.');
    } finally {
      spinner?.classList.remove('show');
    }
  });

  document.getElementById('formDetails').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    
    // Normalize payload keys expected by backend
    const payload = {
      full_name: data.full_name || data.name || '',
      designation: data.designation || '',
      company: data.company || '',
      department: data.department || '',
      email: data.email || '',
      phone: data.phone || '',
      website: data.website || '',
      address: data.address || '',
    };

    const token = getAuthToken && typeof getAuthToken === 'function' ? getAuthToken() : localStorage.getItem('vi_token');
    if (!token) {
      alert('You are not logged in. Please login again.');
      window.location.href = 'login.html';
      return;
    }

    // POST to backend
    (async () => {
      try {
        const res = await fetch(getApiUrl('/api/vendors'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = body?.error || body?.message || `Save failed (HTTP ${res.status})`;
          showToast(msg, 'danger');
          return;
        }
        showToast('Vendor saved to server.', 'success');
        // Optionally clear local draft or navigate
        // form.reset();
      } catch (err) {
        console.error('Save vendor error:', err);
        showToast('Network error. Could not save vendor.', 'danger');
      }
    })();
    if (user && user.department) form.querySelector('[name="department"]').value = user.department;
    updateVendorsCount();
  });

  document.getElementById('clearBtn').addEventListener('click', () => {
    const form = document.getElementById('formDetails');
    form.reset();
    if (user && user.department) form.querySelector('[name="department"]').value = user.department;
  });

  document.getElementById('exportBtn')?.addEventListener('click', () => exportExcel());

  // Prefill department
  const dept = document.querySelector('#formDetails [name="department"]');
  if (dept && user && user.department) dept.value = user.department;

  updateVendorsCount();

  if (qrScannerModal) {
    qrScannerModal.addEventListener('shown.bs.modal', () => {
      if (!html5QrCode) {
        html5QrCode = new Html5Qrcode("qr-reader");
      }
      const qrCodeSuccessCallback = (decodedText, decodedResult) => {
          console.log(`Scan result: ${decodedText}`, decodedResult);
          try {
            let parsedData = {};
            if (decodedText.startsWith('BEGIN:VCARD')) {
              parsedData = parseVCard(decodedText);
            } else {
              // Fallback for plain text QR codes
              const lines = decodedText.split('\n');
              parsedData.full_name = lines[0] || '';
              parsedData.company = lines[1] || '';
              parsedData.email = lines[2] || '';
              parsedData.phone = lines[3] || '';
            }
            fillDetailsForm(parsedData, user);
            autoSaveExtracted(parsedData, user);
            alert('QR Code scanned and details populated!');
            const modal = bootstrap.Modal.getInstance(qrScannerModal);
            modal.hide();
          } catch (e) {
            console.error("Failed to parse QR code data:", e);
            alert("Could not parse QR code data. Please try a different QR code.");
          }
      };
      const config = { fps: 10, qrbox: { width: 250, height: 250 } };
      html5QrCode.start({ facingMode: "environment" }, config, qrCodeSuccessCallback)
        .catch(err => console.error("Unable to start scanning.", err));
    });

    qrScannerModal.addEventListener('hidden.bs.modal', () => {
      if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().catch(err => console.error("Failed to stop QR scanner.", err));
      }
    });
  }

  function saveOrMerge(record) {
    const normalized = { status: 'applied', ...record };
    const cards = getCards();
    const idx = cards.findIndex(c => (c.email && normalized.email && c.email.toLowerCase() === normalized.email.toLowerCase()) || (c.phone && normalized.phone && c.phone === normalized.phone));
    if (idx >= 0) {
      cards[idx] = { ...cards[idx], ...normalized };
    } else {
      cards.push(normalized);
    }
    setCards(cards);
  }

  function fillDetailsForm(extracted, user) {
    if (!extracted) return;
    
    const form = document.getElementById('formDetails');
    if (!form) return;
    
    // Fill in the extracted data
    Object.keys(extracted).forEach(key => {
      const input = form.querySelector(`[name="${key}"]`);
      if (input && extracted[key]) {
        input.value = extracted[key];
      }
    });
    
    // Auto-fill department if not present
    if (!extracted.department && user && user.department) {
      const deptInput = form.querySelector('[name="department"]');
      if (deptInput) deptInput.value = user.department;
    }
  }

  function autoSaveExtracted(extracted, user) {
    const minimal = { ...extracted };
    if (!minimal.department && user && user.department) minimal.department = user.department;
    if (!minimal.timestamp) minimal.timestamp = new Date().toISOString();
    saveOrMerge(minimal);
    updateVendorsCount();
  }
}

/* Vendors list */
export function initVendors() {
  const tbody = document.getElementById('vendorsBody');
  if (!tbody) return;
  const rows = getCards();
  tbody.innerHTML = rows.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${r.full_name || ''}</td>
      <td>${r.company || ''}</td>
      <td>${r.email || ''}</td>
      <td>${r.phone || ''}</td>
      <td>${r.department || ''}</td>
      <td class="text-nowrap">${(r.timestamp || '').replace('T',' ').replace('Z','')}</td>
      <td class="text-end">
        <button class="btn btn-sm btn-outline-secondary me-2" data-action="vcard" data-index="${i}">vCard</button>
        <button class="btn btn-sm btn-outline-secondary me-2" data-action="qr" data-index="${i}">QR</button>
        <button class="btn btn-sm btn-outline-danger" data-action="delete" data-index="${i}">Delete</button>
      </td>
    </tr>
  `).join('');

  tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const index = Number(btn.getAttribute('data-index'));
    const rows = getCards();
    const row = rows[index];
    if (!row) return;
    if (action === 'delete') {
      if (confirm('Delete this vendor?')) { rows.splice(index, 1); setCards(rows); location.reload(); }
    }
    if (action === 'vcard') {
      const v = `BEGIN:VCARD\nVERSION:3.0\nN:${row.full_name || ''};;;;\nEMAIL:${row.email || ''}\nTEL:${row.phone || ''}\nORG:${row.company || ''}\nTITLE:${row.designation || ''}\nADR:;;${(row.address||'').replace(/\n/g,' ')};;;;\nURL:${row.website || ''}\nEND:VCARD`;
      const blob = new Blob([v], { type: 'text/vcard;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${(row.full_name||'contact').replace(/\s+/g,'_')}.vcf`; a.click();
    }
    if (action === 'qr') {
      const payload = `${row.full_name || ''}\n${row.company || ''}\n${row.email || ''}\n${row.phone || ''}`;
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(payload)}`;
      const img = new Image(); img.src = url; const w = window.open('about:blank'); w.document.write(`<img src="${url}" alt="QR" />`);
    }
  });
}

export function initVendorsGrid() {
  const grid = document.getElementById('vendorsGrid');
  if (!grid) return;
  const search = document.getElementById('vendorSearch');
  const cat = document.getElementById('filterCategory');
  const stat = document.getElementById('filterStatus');

  function render() {
    const q = (search?.value || '').toLowerCase();
    const c = cat?.value || '';
    const s = stat?.value || '';
    const rows = getCards();
    const filtered = rows.filter(r => {
      const hay = `${r.full_name||''} ${r.company||''} ${r.email||''} ${r.phone||''} ${r.address||''}`.toLowerCase();
      const okQ = !q || hay.includes(q);
      const okC = !c || (r.department === c);
      const okS = !s || (r.status === s) || (s === 'gstin-missing' && !r.gstin);
      return okQ && okC && okS;
    });
    grid.innerHTML = filtered.map((r, i) => `
      <div class="col-md-6 col-lg-4">
        <div class="vendor-card p-3 h-100">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <div class="vendor-title">${r.company || '—'}</div>
              <div class="small text-muted">${r.address || ''}</div>
            </div>
            <span class="badge badge-status ${badgeClass(r.status)}">${label(r.status)}</span>
          </div>
          <div class="small mt-2"><a class="vendor-link" href="${formatLink(r.website)}" target="_blank">${r.website || ''}</a></div>
          <div class="small text-muted mt-2">${r.full_name || ''}${r.designation ? ', ' + r.designation : ''}</div>
          <div class="d-flex justify-content-between align-items-center mt-3 vendor-actions">
            <div class="small text-muted">${(r.timestamp || '').replace('T',' ').replace('Z','')}</div>
            <div>
              <button class="btn btn-sm btn-outline-secondary me-2" data-action="vcard" data-index="${i}">vCard</button>
              <button class="btn btn-sm btn-outline-secondary me-2" data-action="qr" data-index="${i}">QR</button>
              <button class="btn btn-sm btn-outline-danger" data-action="delete" data-index="${i}">Delete</button>
            </div>
          </div>
        </div>
      </div>
    `).join('');
  }

  function label(s) { return s ? (s[0].toUpperCase()+s.slice(1)) : ''; }
  function badgeClass(s) {
    switch (s) {
      case 'accepted': return 'badge-accepted';
      case 'applied': return 'badge-applied';
      case 'reviewing': return 'badge-reviewing';
      case 'blocked': return 'badge-blocked';
      default: return 'badge-applied';
    }
  }
  function formatLink(url) { if (!url) return '#'; return url.startsWith('http') ? url : `https://${url}`; }

  search?.addEventListener('input', render);
  cat?.addEventListener('change', render);
  stat?.addEventListener('change', render);

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const index = Number(btn.getAttribute('data-index'));
    const rows = getCards();
    const row = rows[index];
    if (!row) return;
    if (action === 'delete') {
      if (confirm('Delete this vendor?')) { rows.splice(index, 1); setCards(rows); render(); }
    }
    if (action === 'vcard') {
      const v = `BEGIN:VCARD\nVERSION:3.0\nN:${row.full_name || ''};;;;\nEMAIL:${row.email || ''}\nTEL:${row.phone || ''}\nORG:${row.company || ''}\nTITLE:${row.designation || ''}\nADR:;;${(row.address||'').replace(/\n/g,' ')};;;;\nURL:${row.website || ''}\nEND:VCARD`;
      const blob = new Blob([v], { type: 'text/vcard;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${(row.full_name||'contact').replace(/\s+/g,'_')}.vcf`; a.click();
    }
    if (action === 'qr') {
      const payload = `${row.full_name || ''}\n${row.company || ''}\n${row.email || ''}\n${row.phone || ''}`;
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(payload)}`;
      const img = new Image(); img.src = url; const w = window.open('about:blank'); w.document.write(`<img src="${url}" alt="QR" />`);
    }
  });

  render();
}

async function recognizeWithFallback(blob) {
  console.log('Starting OCR with enhanced fallback...');

  // Build multiple preprocessing variants
  let variants = [];
  try {
    variants = await preprocessImageVariants(blob);
  } catch (e) {
    console.warn('Variant preprocessing failed, falling back to single blob.', e);
    variants = [blob];
  }
  if (!variants || variants.length === 0) variants = [blob];

  // Rotations to try per variant
  const rotations = [0, 90, 180, 270];

  let bestText = ''; let bestScore = 0;
  for (let v = 0; v < variants.length; v++) {
    const base = variants[v];
    for (let r = 0; r < rotations.length; r++) {
      let attempt = base;
      const angle = rotations[r];
      if (angle !== 0) attempt = await rotateBlob(base, angle);
      try {
        console.log(`Trying OCR variant ${v+1}/${variants.length} at rotation ${angle}°...`);
        const result = await Tesseract.recognize(attempt, 'eng', {
          logger: m => console.log('Tesseract:', m),
          tessedit_pageseg_mode: '6', // Assume a single uniform block of text
          preserve_interword_spaces: '1'
        });
        const text = (result?.data?.text || '').toString();
        const words = result?.data?.words || [];
        const conf = words.length ? (words.reduce((s, w) => s + (w.confidence || 0), 0) / words.length) : (result?.data?.confidence || 0);
        const score = text.trim().length + conf * 5; // weighted heuristic
        console.log(`Score: ${score.toFixed(2)} (len=${text.trim().length}, conf=${conf.toFixed(1)})`);
        if (score > bestScore) { bestScore = score; bestText = text; }
      } catch (e) {
        console.warn(`Tesseract error at variant ${v+1}, rotation ${angle}°:`, e);
      }
    }
  }

  console.log('Best local OCR score:', bestScore);

  if ((bestText.trim().length || 0) < 12) {
    console.log('Local OCR insufficient. Trying cloud OCR on original...');
    try {
      const cloud = await recognizeWithCloud(blob);
      if ((cloud || '').length > bestText.length) bestText = cloud;
    } catch (e) {
      console.warn('Cloud OCR error:', e);
    }
  }

  console.log('Final OCR result length:', bestText.length);
  return bestText;
}

async function recognizeWithCloud(blob) {
  console.log('Starting cloud OCR...');
  
  // Default company OCR.space API key (serverless use). You can rotate this later.
  const DEFAULT_KEY = 'K87929893288957';
  const apiKey = localStorage.getItem('vi_ocr_key') || DEFAULT_KEY;
  if (apiKey === DEFAULT_KEY) {
    console.warn('Using default OCR.space API key. For higher reliability, get a free key at https://ocr.space/ocrapi and save it in settings.');
  }
  
  console.log('Using API key:', apiKey);
  
  const form = new FormData();
  form.append('language', 'eng');
  form.append('isOverlayRequired', 'false');
  form.append('scale', 'true');
  form.append('OCREngine', '2');
  form.append('file', blob, 'image.png');
  
  console.log('Sending request to OCR.space...');
  
  try {
    const res = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: { apikey: apiKey },
      body: form,
    });
    
    console.log('Cloud OCR response status:', res.status);
    
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }
    
    const data = await res.json();
    console.log('Cloud OCR response data:', data);
    
    if (!data || !data.ParsedResults || !data.ParsedResults.length) {
      throw new Error('No cloud OCR result');
    }
    
    const result = (data.ParsedResults[0].ParsedText || '').toString();
    console.log('Cloud OCR extracted text:', result);
    return result;
  } catch (error) {
    console.error('Cloud OCR request failed:', error);
    throw error;
  }
}

// Image preprocessing function
async function preprocessImage(file) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const img = new Image();

    img.onload = () => {
      // Rescale for performance and consistency (higher width improves OCR on blurry images)
      const MAX_WIDTH = 1600;
      const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // 1. Grayscale
      let imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
        data[i] = data[i + 1] = data[i + 2] = avg;
      }
      ctx.putImageData(imageData, 0, 0);

      // 2. Sharpen (Unsharp Masking)
      const sharpenedData = unsharpMask(imageData, 1.5);
      ctx.putImageData(sharpenedData, 0, 0);

      // 3. Binarization (Otsu's Method for thresholding)
      imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      data = imageData.data;
      const threshold = otsu(imageData);
      for (let i = 0; i < data.length; i += 4) {
        const v = data[i] > threshold ? 255 : 0;
        data[i] = data[i + 1] = data[i + 2] = v;
      }
      ctx.putImageData(imageData, 0, 0);

      canvas.toBlob(resolve, 'image/png');
    };

    img.src = URL.createObjectURL(file);
  });
}

// Build multiple preprocessing variants to improve OCR on low-quality images
async function preprocessImageVariants(file) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const img = new Image();

    img.onload = () => {
      const MAX_WIDTH = 1600;
      const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const base = ctx.getImageData(0, 0, canvas.width, canvas.height);

      const makeBlob = (idata) => {
        const tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = canvas.width; tmpCanvas.height = canvas.height;
        tmpCanvas.getContext('2d').putImageData(idata, 0, 0);
        return new Promise(res => tmpCanvas.toBlob(res, 'image/png'));
      };

      // Variant A: grayscale + unsharp(1.5) + Otsu
      let vA = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
      vA = toGray(vA); vA = unsharpMask(vA, 1.5); vA = binarizeOtsu(vA);

      // Variant B: stronger sharpen + Otsu
      let vB = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
      vB = toGray(vB); vB = unsharpMask(vB, 2.0); vB = binarizeOtsu(vB);

      // Variant C: contrast stretch + mild sharpen + Otsu
      let vC = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
      vC = toGray(vC); vC = contrastStretch(vC, 1, 99); vC = unsharpMask(vC, 1.2); vC = binarizeOtsu(vC);

      Promise.all([makeBlob(vA), makeBlob(vB), makeBlob(vC)]).then(res => resolve(res));
    };
    img.src = URL.createObjectURL(file);
  });
}

function toGray(imageData) {
  const { data } = imageData;
  for (let i = 0; i < data.length; i += 4) {
    const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
    data[i] = data[i + 1] = data[i + 2] = avg;
  }
  return imageData;
}

function binarizeOtsu(imageData) {
  const data = imageData.data;
  const threshold = otsu(imageData);
  for (let i = 0; i < data.length; i += 4) {
    const v = data[i] > threshold ? 255 : 0;
    data[i] = data[i + 1] = data[i + 2] = v;
  }
  return imageData;
}

function contrastStretch(imageData, lowPercent = 2, highPercent = 98) {
  const data = imageData.data;
  // build histogram
  const hist = new Array(256).fill(0);
  for (let i = 0; i < data.length; i += 4) hist[data[i]]++;
  const total = imageData.width * imageData.height;
  const lowCount = (lowPercent / 100) * total;
  const highCount = (highPercent / 100) * total;
  let cumulative = 0, low = 0, high = 255;
  for (let i = 0; i < 256; i++) { cumulative += hist[i]; if (cumulative >= lowCount) { low = i; break; } }
  cumulative = 0;
  for (let i = 255; i >= 0; i--) { cumulative += hist[i]; if (cumulative >= (total - highCount)) { high = i; break; } }
  const range = Math.max(1, high - low);
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((data[i] - low) * 255) / range));
    data[i] = data[i + 1] = data[i + 2] = v;
  }
  return imageData;
}

// Helper for sharpening
function unsharpMask(imageData, amount) {
  const { width, height, data } = imageData;
  const blurred = new Uint8ClampedArray(data.length);
  // Simple box blur
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, count = 0;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const nx = x + i, ny = y + j;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const idx = (ny * width + nx) * 4;
            r += data[idx]; g += data[idx + 1]; b += data[idx + 2];
            count++;
          }
        }
      }
      const idx = (y * width + x) * 4;
      blurred[idx] = r / count;
      blurred[idx + 1] = g / count;
      blurred[idx + 2] = b / count;
      blurred[idx + 3] = data[idx + 3];
    }
  }
  // Subtract blurred from original to get high-pass, then add back
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.min(255, Math.max(0, data[i] + amount * (data[i] - blurred[i])));
    data[i+1] = Math.min(255, Math.max(0, data[i+1] + amount * (data[i+1] - blurred[i+1])));
    data[i+2] = Math.min(255, Math.max(0, data[i+2] + amount * (data[i+2] - blurred[i+2])));
  }
  return imageData;
}

// Helper for Otsu's method
function otsu(imageData) {
  const data = imageData.data;
  const hist = new Array(256).fill(0);
  for (let i = 0; i < data.length; i += 4) hist[data[i]]++;
  const total = imageData.width * imageData.height;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, wF = 0, max = 0, threshold = 0;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (wB === 0) continue;
    wF = total - wB; if (wF === 0) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > max) { max = between; threshold = i; }
  }
  return threshold;
}

// Image rotation function
async function rotateBlob(blob, angle) {
  const img = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (angle % 180 === 0) { canvas.width = img.width; canvas.height = img.height; }
  else { canvas.width = img.height; canvas.height = img.width; }
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angle * Math.PI / 180);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  return await (await fetch(canvas.toDataURL('image/png'))).blob();
}

/* Shared helpers */
export function exportExcel() {
  const rows = getCards();
  if (!rows.length) { alert('No records to export. Save some cards first.'); return; }
  const headerMap = {
    full_name: 'Full Name', designation: 'Designation', company: 'Company', department: 'Department',
    email: 'Email', phone: 'Phone', website: 'Website', address: 'Address', timestamp: 'Captured At',
  };
  const exportRows = rows.map(r => Object.fromEntries(Object.entries(headerMap).map(([k, h]) => [h, r[k] || ''])));
  const ws = XLSX.utils.json_to_sheet(exportRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Vendors');
  XLSX.writeFile(wb, `vendors_${new Date().toISOString().slice(0,10)}.xlsx`);
}

export function exportCSV() {
  const rows = getCards();
  if (!rows.length) { alert('No records to export. Save some cards first.'); return; }
  const headers = ['Full Name','Designation','Company','Department','Email','Phone','Website','Address','Captured At'];
  const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => {
    const key = h.toLowerCase().replace(/ /g,'_');
    const val = (r[key] || '').toString().replace(/"/g,'""');
    return `"${val}"`;
  }).join(','))).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `vendors_${new Date().toISOString().slice(0,10)}.csv`; a.click();
}

// Import vendors to backend from Excel/CSV
export async function importVendors(fileInputId = 'importInput') {
  const token = getAuthToken();
  if (!token) { alert('Please login to import.'); window.location.href = 'login.html'; return; }
  let input = document.getElementById(fileInputId);
  if (!input) {
    input = document.createElement('input');
    input.type = 'file';
    input.id = fileInputId;
    input.accept = '.xlsx,.csv';
    input.classList.add('d-none');
    document.body.appendChild(input);
  }
  return new Promise((resolve) => {
    input.onchange = async () => {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) { resolve(false); return; }
      const form = new FormData();
      form.append('file', file, file.name);
      showToast(`Uploading ${file.name}...`, 'info');
      try {
        const res = await fetch(getApiUrl('/api/vendors/import'), {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: form,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast(data?.error || data?.message || `Import failed (HTTP ${res.status})`, 'danger');
          resolve(false);
          return;
        }
        showToast(`Import done. Created: ${data.created || 0}, Skipped: ${data.skipped || 0}`, 'success');
        resolve(true);
      } catch (e) {
        console.error('Import error:', e);
        showToast('Network error during import.', 'danger');
        resolve(false);
      }
    };
    input.click();
  });
}

export function initAccount() {
  const form = document.getElementById('formAccount');
  if (!form) return;
  const user = getUser();
  if (!user) { window.location.href = 'login.html'; return; }
  // Prefill
  form.querySelector('[name="name"]').value = user.name || '';
  form.querySelector('[name="email"]').value = user.email || '';
  form.querySelector('[name="department"]').value = user.department || '';
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    setUser({ ...user, ...data });
    alert('Account updated');
  });
  // Backup/restore
  document.getElementById('backupBtn')?.addEventListener('click', () => {
    const dump = { user: getUser(), cards: getCards() };
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `backup_${new Date().toISOString().slice(0,10)}.json`; a.click();
  });
  document.getElementById('restoreInput')?.addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { try { const obj = JSON.parse(reader.result); if (obj.user) setUser(obj.user); if (obj.cards) setCards(obj.cards); alert('Backup restored'); } catch { alert('Invalid backup file'); } };
    reader.readAsText(file);
  });
}

export function parseVCard(vcard) {
  const data = {};
  const lines = vcard.split('\n');
  lines.forEach(line => {
    if (line.startsWith('N:')) data.full_name = line.substring(2).split(';').join(' ').trim();
    if (line.startsWith('FN:')) data.full_name = line.substring(3).trim();
    if (line.startsWith('ORG:')) data.company = line.substring(4).trim();
    if (line.startsWith('TITLE:')) data.designation = line.substring(6).trim();
    if (line.startsWith('EMAIL:')) data.email = line.substring(6).trim();
    if (line.startsWith('TEL:')) data.phone = line.substring(4).trim();
    if (line.startsWith('ADR:')) data.address = line.substring(4).split(';').join(', ').trim();
    if (line.startsWith('URL:')) data.website = line.substring(4).trim();
  });
  return data;
}

function updateVendorsCount() {
  const countEl = document.getElementById('vendorsCount');
  if (countEl) countEl.textContent = getCards().length;
}

/* Advanced parsing heuristics */
export function parseText(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const fullText = lines.join(' ');
  const norm = fullText.replace(/[“”]/g, '"').replace(/[‘’]/g, '\'').replace(/[–—]/g, '-');

  const extracted = {};

  // 1. Email (reliable)
  const emailMatch = norm.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  extracted.email = emailMatch ? emailMatch[0] : '';

  // 2. Phone (reliable)
  const phoneRegex = /(?:tel|phone|ph|m|mobile)?:?\s*(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}/i;
  const phoneMatch = (norm.match(phoneRegex) || [''])[0].toString().replace(/^(tel|phone|ph|m|mobile)\s*:?\s*/i, '');
  extracted.phone = phoneMatch;

  // 3. Website (reliable)
  const webRegex = /(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\.[a-zA-Z]{2,})?)(?:\/\S*)?/i;
  const webMatch = norm.match(webRegex);
  if (webMatch) {
      extracted.website = webMatch[0];
  }

  // Remove matched lines to avoid re-matching them as name/company
  const remainingLines = lines.filter(line => 
      (!extracted.email || !line.includes(extracted.email)) &&
      (!extracted.phone || !line.includes(extracted.phone)) &&
      (!extracted.website || !line.includes(extracted.website.replace(/https?:\/\//, '')))
  );

  // 4. Name and Company (heuristic)
  if (remainingLines.length > 0) {
    if (remainingLines.length === 1) {
        extracted.full_name = remainingLines[0];
    } else {
        // Simple heuristic: shortest line is often the name, longest is company
        // This is naive and can be improved.
        let shortest = remainingLines[0], longest = remainingLines[0];
        remainingLines.forEach(line => {
            if (line.length < shortest.length) shortest = line;
            if (line.length > longest.length) longest = line;
        });

        // A slightly better heuristic: name is usually 2-3 words. Company can be more.
        const nameCandidate = remainingLines.find(line => {
            const words = line.split(/\s+/).length;
            return words >= 2 && words <= 4 && /[a-zA-Z]/.test(line);
        });

        const companyCandidate = remainingLines.find(line => line !== nameCandidate);

        extracted.full_name = nameCandidate || remainingLines[0];
        extracted.company = companyCandidate || (remainingLines.length > 1 ? remainingLines[1] : '');
    }
  }

  // Heuristic: improve phone extraction for India (10 continuous digits, optionally prefixed by +91)
  if (!extracted.phone || extracted.phone.replace(/\D/g, '').length < 10) {
    const phoneAlt = norm.match(/(?:\+?91[-\s]?)?[6-9]\d{9}\b/);
    if (phoneAlt) extracted.phone = phoneAlt[0];
  }

  // Heuristic: extract address when a PIN code (6 digits) is present
  if (!extracted.address) {
    const pinMatch = norm.match(/\b\d{6}\b/);
    const emailLike = (s) => /@/.test(s);
    const phoneLike = (s) => /\d{3,}[-\s]?\d{3,}/.test(s) || /(?:\+?91[-\s]?)?[6-9]\d{9}\b/.test(s);
    const noisyLine = (s) => emailLike(s) || phoneLike(s);
    const clean = (s) => s.replace(/\s{2,}/g, ' ').replace(/^[-,:;\s]+|[-,:;\s]+$/g, '').trim();

    let addr = '';
    if (pinMatch) {
      // Find the line containing the PIN and grab surrounding lines
      const idx = lines.findIndex(l => /\b\d{6}\b/.test(l));
      const start = Math.max(0, idx - 2);
      const end = Math.min(lines.length, idx + 3);
      const windowLines = lines.slice(start, end).filter(l => !noisyLine(l));
      addr = clean(windowLines.join(', '));
    }

    // If still empty, look for address keywords and join following lines
    if (!addr) {
      const kw = /\b(address|addr\.?|office|registered office|corporate office|location)\b/i;
      const kdx = lines.findIndex(l => kw.test(l));
      if (kdx >= 0) {
        const windowLines = lines.slice(kdx, Math.min(lines.length, kdx + 4)).filter(l => !noisyLine(l));
        addr = clean(windowLines.join(', '));
      }
    }

    if (addr) {
      // Normalize: collapse spaces and ensure commas spacing
      addr = addr.replace(/\s*,\s*/g, ', ').replace(/\s{2,}/g, ' ').trim();
      extracted.address = addr;
    }
  }

  // Strict-rule overlay per business requirements:
  // - 10-digit numbers → Phone
  // - 6-digit numbers → Pincode (address = line above)
  // - 15-digit alphanumeric → GST
  // - Strings with @ → Email
  // - Strings with www or http → Website
  try {
    // Re-scan using the original lines to preserve structure
    const emailFromAt = norm.match(/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/);
    if (emailFromAt) extracted.email = emailFromAt[0];

    const siteFromTokens = norm.match(/(?:https?:\/\/\S+|www\.[^\s]+)/i);
    if (siteFromTokens) extracted.website = siteFromTokens[0];

    // GST: 15-char alphanumeric
    const gstMatch = norm.toUpperCase().match(/\b[A-Z0-9]{15}\b/);
    if (gstMatch) {
      extracted.gst = gstMatch[0];
      extracted.gstin = extracted.gstin || gstMatch[0];
    }

    // Pincode and Address line above
    let pin = '';
    let addrAbove = '';
    const pinLineIndex = lines.findIndex(l => /\b\d{6}\b/.test(l));
    if (pinLineIndex !== -1) {
      const pinLine = lines[pinLineIndex];
      const pinFound = pinLine.match(/\b\d{6}\b/);
      if (pinFound) pin = pinFound[0];
      // Pick the nearest non-empty line above as address
      for (let i = pinLineIndex - 1; i >= 0; i--) {
        const candidate = (lines[i] || '').trim();
        if (candidate) { addrAbove = candidate; break; }
      }
      if (addrAbove && !extracted.address) extracted.address = addrAbove;
      extracted.pincode = pin || extracted.pincode;
    }

    // Phone: first plain 10-digit token
    const tenDigit = norm.match(/\b\d{10}\b/);
    if (tenDigit) {
      extracted.phone = tenDigit[0];
    }

    // Determine Name and Company from remaining lines (top-down), excluding noisy lines
    if (!extracted.full_name || !extracted.company) {
      const isNoisy = (s) => /@/.test(s) || /\b\d{6}\b/.test(s) || /\b\d{10}\b/.test(s) || /(?:https?:\/\/|www\.)/i.test(s) || /\b[A-Z0-9]{15}\b/.test(s.toUpperCase());
      const cleanLines = lines.filter(l => l && !isNoisy(l));
      if (cleanLines.length) {
        if (!extracted.full_name) {
          extracted.full_name = cleanLines[0];
        }
        if (!extracted.company) {
          extracted.company = cleanLines.find(l => l !== extracted.full_name) || cleanLines[1] || '';
        }
      }
    }

    // Also attach Title-Case keys for external JSON consumption without breaking existing callers
    extracted.Name = extracted.full_name || '';
    extracted.Company = extracted.company || '';
    extracted.Phone = extracted.phone || '';
    extracted.Email = extracted.email || '';
    extracted.Website = extracted.website || '';
    extracted.Address = extracted.address || '';
    extracted.Pincode = extracted.pincode || '';
    extracted.GST = extracted.gst || extracted.gstin || '';
  } catch (e) {
    console.warn('Strict extraction overlay failed:', e);
  }

  return extracted;
}

/* Gatekeeping */
export function requireAuth() {
  if (!getUser()) {
    window.location.href = 'login.html';
    return false;
  }
  return true;
}

/* Initialize authentication check for protected pages */
export function initAuthCheck() {
  const protectedPages = [
    'dashboard.html', 'vendors.html', 'analytics.html', 
    'settings.html', 'account.html', 'departments.html'
  ];
  
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  
  if (protectedPages.includes(currentPage)) {
    if (!requireAuth()) return;
  }
}

/* Enhanced navbar initialization with auth checks */
export function initNavbarAuth() {
  const navUser = document.getElementById('navUser');
  const logoutLink = document.getElementById('logoutLink');
  const user = getUser();
  
  // Update user display
  if (navUser) {
    if (user) {
      navUser.textContent = user.name || user.email;
      navUser.href = 'account.html';
      navUser.classList.remove('hidden');
    } else {
      navUser.textContent = '';
      navUser.removeAttribute('href');
      navUser.classList.add('hidden');
    }
  }

  // Update navbar links based on auth status
  const protectedLinks = document.querySelectorAll('a[href="dashboard.html"], a[href="vendors.html"], a[href="analytics.html"], a[href="settings.html"], a[href="account.html"]');
  protectedLinks.forEach(link => {
    if (!user) {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        window.location.href = 'login.html';
      });
    }
  });

  // Logout functionality
  if (logoutLink) {
    logoutLink.classList.toggle('hidden', !user);
    logoutLink.addEventListener('click', async (e) => { e.preventDefault(); await logout(); });
  }

  // Also handle generic logout triggers
  document.querySelectorAll('[data-action="logout"], a, button').forEach(el => {
    const text = (el.textContent || '').trim().toLowerCase();
    const isLogout = el.getAttribute('data-action') === 'logout' || text === 'logout';
    if (isLogout) {
      el.addEventListener('click', async (e) => { e.preventDefault(); await logout(); });
    }
  });
}


