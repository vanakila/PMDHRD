const API_URL = 'http://localhost:3000/api';

// --- Helper Functions ---
function getById(id) { return document.getElementById(id); }

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const opts = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date(dateStr).toLocaleDateString('id-ID', opts);
}

function showToast(msg, type = 'success') {
  const toast = getById('toast');
  if (!toast) return;
  toast.innerHTML = `<i class="fa-solid fa-circle-${type === 'success' ? 'check' : type === 'error' ? 'exclamation' : 'info'}"></i> ${msg}`;
  toast.className = `toast show ${type}`;
  setTimeout(() => { toast.classList.remove('show'); }, 3000);
}

function togglePassword(inputId, btn) {
  const input = getById(inputId);
  if (input.type === 'password') {
    input.type = 'text';
    btn.innerHTML = '<i class="fa-solid fa-eye-slash"></i>';
  } else {
    input.type = 'password';
    btn.innerHTML = '<i class="fa-solid fa-eye"></i>';
  }
}

// --- Auth Check & Logout ---
const currentUser = JSON.parse(localStorage.getItem('hrd_currentUser'));
const currentPage = window.location.pathname.split('/').pop();

if (currentPage === 'index.html' || currentPage === '') {
  if (currentUser) {
    window.location.href = currentUser.role === 'admin' ? 'admin.html' : 'karyawan.html';
  }
  
  // Login Logic
  const loginForm = getById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const u = getById('username').value;
      const p = getById('password').value;
      
      try {
        const res = await fetch(`${API_URL}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p })
        });
        
        if (res.ok) {
          const user = await res.json();
          localStorage.setItem('hrd_currentUser', JSON.stringify(user));
          window.location.href = user.role === 'admin' ? 'admin.html' : 'karyawan.html';
        } else {
          getById('loginError').style.display = 'flex';
        }
      } catch (err) {
        console.error(err);
        alert('Gagal terhubung ke server');
      }
    });
  }
} else {
  if (!currentUser) window.location.href = 'index.html';
  if (currentPage === 'admin.html' && currentUser.role !== 'admin') window.location.href = 'karyawan.html';
  if (currentPage === 'karyawan.html' && currentUser.role !== 'karyawan') window.location.href = 'admin.html';
}

window.doLogout = function() {
  localStorage.removeItem('hrd_currentUser');
  window.location.href = 'index.html';
};

// --- Page Logic Wrapper ---
document.addEventListener('DOMContentLoaded', () => {
  if (currentPage === 'admin.html') initAdmin();
  else if (currentPage === 'karyawan.html') initKaryawan();
});

// ==========================================
// ADMIN LOGIC
// ==========================================
let allEmployees = [];
let allUsers = [];

async function fetchEmployees() {
  const res = await fetch(`${API_URL}/employees`);
  allEmployees = await res.json();
}

async function fetchUsers() {
  const res = await fetch(`${API_URL}/users`);
  allUsers = await res.json();
}

async function initAdmin() {
  getById('sidebarAdminName').textContent = currentUser.displayName;
  getById('topbarAdminName').textContent = currentUser.displayName;

  await fetchEmployees();
  await fetchUsers();

  // Navigation
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('.section-page');
  
  window.switchSection = function(secId) {
    navLinks.forEach(l => l.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));
    
    const targetNav = document.querySelector(`.nav-link[data-section="${secId}"]`);
    if(targetNav) targetNav.classList.add('active');
    getById(`section-${secId}`).classList.add('active');
    
    const titles = {
      'dashboard': ['Dashboard', 'Ringkasan data SDM Yayasan'],
      'karyawan': ['Direktori Karyawan', 'Kelola seluruh data karyawan'],
      'user-mgmt': ['Manajemen User', 'Kelola akun admin dan karyawan'],
      'pengaturan': ['Pengaturan', 'Keamanan dan pengaturan sistem']
    };
    getById('pageTitle').textContent = titles[secId][0];
    getById('pageSubtitle').textContent = titles[secId][1];

    if (secId === 'dashboard') loadDashboard();
    if (secId === 'karyawan') loadEmployeeTable();
    if (secId === 'user-mgmt') loadUserTable();
  };

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      switchSection(e.currentTarget.dataset.section);
    });
  });

  loadDashboard();

  // Settings
  window.gantiPassword = async function(e) {
    e.preventDefault();
    const oldP = getById('oldPassword').value;
    const newP = getById('newPassword').value;
    const confP = getById('confirmPassword').value;
    
    if(newP !== confP) return showToast('Konfirmasi password tidak cocok!', 'error');
    
    try {
      const res = await fetch(`${API_URL}/change-password/${currentUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword: oldP, newPassword: newP })
      });
      if(res.ok) {
        getById('formGantiPassword').reset();
        showToast('Password berhasil diubah!');
      } else {
        const data = await res.json();
        showToast(data.error, 'error');
      }
    } catch(err) { showToast('Gagal update password', 'error'); }
  };

  window.resetAllData = async function() {
    if(confirm('BAHAYA: Seluruh data karyawan akan dihapus permanen. Lanjutkan?')) {
      await fetch(`${API_URL}/reset`, { method: 'POST' });
      await fetchEmployees();
      loadDashboard();
      showToast('Seluruh data berhasil direset.', 'info');
    }
  };

  // --- CRUD Employees ---
  window.openEmpModal = function(id = null) {
    getById('empForm').reset();
    getById('empId').value = '';
    getById('empModalTitle').textContent = 'Tambah Data Karyawan';
    
    if (id) {
      const emp = allEmployees.find(e => e.id === id);
      if (emp) {
        getById('empModalTitle').textContent = 'Edit Data Karyawan';
        getById('empId').value = emp.id;
        Object.keys(emp).forEach(key => {
          const el = getById(`f_${key}`);
          if (el) el.value = emp[key];
        });
      }
    }
    getById('empModal').classList.add('open');
  };

  window.closeEmpModal = () => getById('empModal').classList.remove('open');

  window.saveEmployee = async function(e) {
    e.preventDefault();
    const empId = getById('empId').value;
    
    const data = {
      nik: getById('f_nik').value,
      namaLengkap: getById('f_namaLengkap').value,
      tempatLahir: getById('f_tempatLahir').value,
      tanggalLahir: getById('f_tanggalLahir').value,
      jenisKelamin: getById('f_jenisKelamin').value,
      noHp: getById('f_noHp').value,
      alamat: getById('f_alamat').value,
      email: getById('f_email').value,
      statusPerkawinan: getById('f_statusPerkawinan').value,
      jumlahAnak: getById('f_jumlahAnak').value,
      npwp: getById('f_npwp').value,
      bpjs: getById('f_bpjs').value,
      statusKejamaahan: getById('f_statusKejamaahan').value,
      tanggalMulaiBekerja: getById('f_tanggalMulai').value,
      upt: getById('f_upt').value,
      fungsi: getById('f_fungsi').value,
      statusKaryawan: getById('f_statusKaryawan').value,
      totalJpMinggu: getById('f_totalJp').value,
      rincianTugas: getById('f_rincianTugas').value,
      pendidikanTerakhir: getById('f_pendidikan').value,
      namaSekolahPT: getById('f_namaSekolah').value,
      riwayatPelatihan: getById('f_riwayatPelatihan').value
    };

    try {
      if (empId) {
        await fetch(`${API_URL}/employees/${empId}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
        });
        showToast('Data berhasil diupdate!');
      } else {
        await fetch(`${API_URL}/employees`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
        });
        showToast('Data berhasil ditambahkan!');
      }
      
      await fetchEmployees();
      closeEmpModal();
      loadEmployeeTable();
      loadDashboard();
    } catch(err) {
      showToast('Gagal menyimpan data', 'error');
    }
  };

  window.deleteEmployee = async function(id) {
    if(confirm('Hapus karyawan ini?')) {
      await fetch(`${API_URL}/employees/${id}`, { method: 'DELETE' });
      await fetchEmployees();
      loadEmployeeTable();
      loadDashboard();
      showToast('Karyawan dihapus', 'info');
    }
  };

  window.viewEmployee = function(id) {
    const e = allEmployees.find(x => x.id === id);
    if(!e) return;
    
    let html = `
      <div style="display:flex;gap:1.5rem;margin-bottom:1.5rem;align-items:center;border-bottom:1px solid var(--border);padding-bottom:1.5rem;">
        <div style="width:80px;height:80px;border-radius:12px;background:var(--primary);display:flex;align-items:center;justify-content:center;font-size:2rem;"><i class="fa-solid fa-user-tie"></i></div>
        <div>
          <h3 style="font-size:1.5rem;">${e.namaLengkap}</h3>
          <p style="color:var(--text-muted);font-family:monospace;">${e.nik} &bull; ${e.fungsi}</p>
          <span class="badge badge-info" style="margin-top:0.5rem;">${e.statusKaryawan}</span>
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>UPT</label><div>${e.upt || '-'}</div></div>
        <div class="form-group"><label>Tanggal Lahir</label><div>${e.tempatLahir}, ${formatDate(e.tanggalLahir)}</div></div>
        <div class="form-group"><label>No HP</label><div>${e.noHp || '-'}</div></div>
        <div class="form-group"><label>Status Kejamaahan</label><div>${e.statusKejamaahan || '-'}</div></div>
        <div class="form-group full"><label>Rincian Tugas</label><div>${e.rincianTugas || '-'}</div></div>
      </div>
    `;
    getById('viewModalBody').innerHTML = html;
    getById('viewModal').classList.add('open');
  };
  window.closeViewModal = () => getById('viewModal').classList.remove('open');

  // --- CRUD Users ---
  window.toggleNikField = function(role) {
    getById('nikFieldWrapper').style.display = role === 'karyawan' ? 'block' : 'none';
  };

  window.openUserModal = function(id = null) {
    getById('userForm').reset();
    getById('u_id').value = '';
    getById('userModalTitle').textContent = 'Tambah Akun User';
    
    const sel = getById('u_linkedNik');
    sel.innerHTML = '<option value="">-- Pilih Karyawan --</option>';
    allEmployees.forEach(e => {
      sel.innerHTML += `<option value="${e.nik}">${e.namaLengkap} (${e.nik})</option>`;
    });

    if(id) {
      const u = allUsers.find(x => x.id === id);
      if(u) {
        getById('userModalTitle').textContent = 'Edit Akun User';
        getById('u_id').value = u.id;
        getById('u_username').value = u.username;
        getById('u_displayName').value = u.displayName;
        getById('u_role').value = u.role;
        getById('u_active').value = u.active;
        toggleNikField(u.role);
        if(u.role === 'karyawan') getById('u_linkedNik').value = u.linkedNik || '';
        getById('u_password').removeAttribute('required');
      }
    } else {
      getById('u_password').setAttribute('required', 'true');
      toggleNikField('');
    }
    
    getById('userModal').classList.add('open');
  };
  window.closeUserModal = () => getById('userModal').classList.remove('open');

  window.saveUser = async function(e) {
    e.preventDefault();
    const id = getById('u_id').value;
    const role = getById('u_role').value;
    const pass = getById('u_password').value;
    
    const data = {
      username: getById('u_username').value,
      displayName: getById('u_displayName').value,
      role: role,
      linkedNik: role === 'karyawan' ? getById('u_linkedNik').value : null,
      active: getById('u_active').value
    };

    if(allUsers.some(x => x.username === data.username && x.id != id)) {
      return showToast('Username sudah dipakai!', 'error');
    }

    if(pass) data.password = pass;

    try {
      if(id) {
        await fetch(`${API_URL}/users/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        showToast('User diupdate');
      } else {
        await fetch(`${API_URL}/users`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        showToast('User ditambahkan');
      }
      await fetchUsers();
      closeUserModal();
      loadUserTable();
    } catch(err) {
      showToast('Gagal menyimpan user', 'error');
    }
  };

  window.deleteUser = async function(id) {
    if(id === currentUser.id) return showToast('Tidak bisa menghapus diri sendiri!', 'error');
    if(confirm('Hapus akun ini?')) {
      await fetch(`${API_URL}/users/${id}`, { method: 'DELETE' });
      await fetchUsers();
      loadUserTable();
      showToast('Akun dihapus', 'info');
    }
  };
}

function getBadge(status) {
  if (['PTY', 'GTY'].includes(status)) return 'badge-success';
  if (['PTT', 'GTT'].includes(status)) return 'badge-warning';
  return 'badge-info';
}

function loadDashboard() {
  const emps = allEmployees;
  
  getById('statTotal').textContent = emps.length;
  getById('statTetap').textContent = emps.filter(e => ['PTY','GTY'].includes(e.statusKaryawan)).length;
  getById('statTidakTetap').textContent = emps.filter(e => ['PTT','GTT'].includes(e.statusKaryawan)).length;
  
  let upts = {};
  emps.forEach(e => {
    const u = e.upt || 'Tidak Diketahui';
    upts[u] = (upts[u] || 0) + 1;
  });
  getById('statUPT').textContent = Object.keys(upts).length;

  const tbody = document.querySelector('#dashRecentTable tbody');
  tbody.innerHTML = '';
  const recent = [...emps].slice(0,5); // already sorted desc from API
  if(recent.length === 0) tbody.innerHTML = `<tr><td colspan="3" class="empty-text">Belum ada data</td></tr>`;
  recent.forEach(e => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${e.namaLengkap}</strong></td>
        <td>${e.upt || '-'}</td>
        <td><span class="badge ${getBadge(e.statusKaryawan)}">${e.statusKaryawan || '-'}</span></td>
      </tr>
    `;
  });

  const uptDiv = getById('uptDistribution');
  uptDiv.innerHTML = '';
  if(Object.keys(upts).length === 0) uptDiv.innerHTML = `<p class="empty-text">Belum ada data</p>`;
  else {
    let wrap = '<div class="progress-bar-wrap">';
    for(let [u, count] of Object.entries(upts)) {
      let pct = Math.round((count/emps.length)*100);
      wrap += `
        <div>
          <div class="progress-label"><span>${u}</span><span style="color:var(--primary-light);">${count} (${pct}%)</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }
    wrap += '</div>';
    uptDiv.innerHTML = wrap;
  }
}

function loadEmployeeTable() {
  const tbody = document.querySelector('#employeeTable tbody');
  const search = getById('searchKaryawan').value.toLowerCase();
  const filter = getById('filterStatus').value;
  
  let filtered = allEmployees.filter(e => {
    const matchS = !search || e.namaLengkap.toLowerCase().includes(search) || e.nik.toLowerCase().includes(search) || (e.upt||'').toLowerCase().includes(search);
    const matchF = !filter || e.statusKaryawan === filter;
    return matchS && matchF;
  });

  tbody.innerHTML = '';
  if(filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-text"><i class="fa-solid fa-folder-open" style="font-size:2rem;display:block;margin-bottom:1rem;opacity:0.5;"></i> Data tidak ditemukan</td></tr>`;
    return;
  }

  filtered.forEach(e => {
    tbody.innerHTML += `
      <tr>
        <td style="font-family:monospace;color:var(--text-muted);">${e.nik || '-'}</td>
        <td style="font-weight:600;">${e.namaLengkap}</td>
        <td>${e.upt || '-'}</td>
        <td>${e.fungsi || '-'}</td>
        <td><span class="badge ${getBadge(e.statusKaryawan)}">${e.statusKaryawan || '-'}</span></td>
        <td>${e.totalJpMinggu || '-'}</td>
        <td style="text-align:center;">
          <button class="btn-icon" style="display:inline-flex;" onclick="viewEmployee(${e.id})" title="Lihat"><i class="fa-solid fa-eye"></i></button>
          <button class="btn-icon" style="display:inline-flex;color:var(--primary-light);" onclick="openEmpModal(${e.id})" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-icon" style="display:inline-flex;color:var(--danger);" onclick="deleteEmployee(${e.id})" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>
    `;
  });
}

function loadUserTable() {
  const tbody = document.querySelector('#userTable tbody');
  tbody.innerHTML = '';
  allUsers.forEach(u => {
    const roleBadge = u.role === 'admin' ? '<span class="badge badge-success">Admin</span>' : '<span class="badge badge-info">Karyawan</span>';
    const activeBadge = u.active === 'aktif' ? '<span class="badge badge-success">Aktif</span>' : '<span class="badge badge-danger">Non-aktif</span>';
    
    tbody.innerHTML += `
      <tr>
        <td style="font-weight:600;">${u.username}</td>
        <td>${u.displayName}</td>
        <td>${roleBadge}</td>
        <td style="font-family:monospace;">${u.linkedNik || '-'}</td>
        <td>${activeBadge}</td>
        <td style="text-align:center;">
          <button class="btn-icon" style="display:inline-flex;color:var(--primary-light);" onclick="openUserModal(${u.id})"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-icon" style="display:inline-flex;color:var(--danger);" onclick="deleteUser(${u.id})"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>
    `;
  });
}

// ==========================================
// KARYAWAN LOGIC
// ==========================================
async function initKaryawan() {
  getById('sidebarEmpName').textContent = currentUser.displayName;
  getById('topbarEmpName').textContent = currentUser.displayName;

  try {
    const res = await fetch(`${API_URL}/employees`);
    const emps = await res.json();
    const emp = emps.find(e => e.nik === currentUser.linkedNik);

    if (!emp) {
      getById('errorMsg').style.display = 'block';
      return;
    }

    getById('profileContent').style.display = 'block';
    
    // Hero
    getById('dispNama').textContent = emp.namaLengkap;
    getById('dispNik').textContent = emp.nik;
    getById('dispFungsi').textContent = emp.fungsi || '-';
    getById('dispUptHero').textContent = emp.upt || '-';
    
    const bStatus = getById('dispStatusBadge');
    bStatus.textContent = emp.statusKaryawan || '-';
    bStatus.className = `badge ${getBadge(emp.statusKaryawan)}`;
    
    getById('dispJpBadge').textContent = (emp.totalJpMinggu || '0') + ' JP/Minggu';

    // Section 1
    getById('disp_ttl').textContent = `${emp.tempatLahir || '-'}, ${formatDate(emp.tanggalLahir)}`;
    getById('disp_jk').textContent = emp.jenisKelamin || '-';
    getById('disp_statusKawin').textContent = emp.statusPerkawinan || '-';
    getById('disp_anak').textContent = emp.jumlahAnak || '0';
    getById('disp_hp').textContent = emp.noHp || '-';
    getById('disp_email').textContent = emp.email || '-';
    getById('disp_alamat').textContent = emp.alamat || '-';
    getById('disp_npwp').textContent = emp.npwp || '-';
    getById('disp_bpjs').textContent = emp.bpjs || '-';
    getById('disp_jamaah').textContent = emp.statusKejamaahan || '-';

    // Section 2
    getById('disp_mulai').textContent = formatDate(emp.tanggalMulaiBekerja);
    getById('disp_upt').textContent = emp.upt || '-';
    getById('disp_fungsiJob').textContent = emp.fungsi || '-';
    getById('disp_statusKerja').textContent = emp.statusKaryawan || '-';
    getById('disp_jp').textContent = (emp.totalJpMinggu || '0') + ' Jam';
    getById('disp_tugas').textContent = emp.rincianTugas || '-';

    // Section 3
    getById('disp_pendidikan').textContent = emp.pendidikanTerakhir || '-';
    getById('disp_sekolah').textContent = emp.namaSekolahPT || '-';
    getById('disp_pelatihan').textContent = emp.riwayatPelatihan || '-';

  } catch(err) {
    alert('Gagal memuat data dari server');
  }
}
