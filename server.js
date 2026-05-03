const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Initialize SQLite database
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('Database connection error:', err);
  else console.log('Connected to SQLite database');
});

// Create tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    displayName TEXT NOT NULL,
    linkedNik TEXT,
    active TEXT DEFAULT 'aktif'
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nik TEXT UNIQUE NOT NULL,
    namaLengkap TEXT NOT NULL,
    tempatLahir TEXT,
    tanggalLahir TEXT,
    jenisKelamin TEXT,
    noHp TEXT,
    alamat TEXT,
    email TEXT,
    statusPerkawinan TEXT,
    jumlahAnak INTEGER DEFAULT 0,
    npwp TEXT,
    bpjs TEXT,
    statusKejamaahan TEXT,
    tanggalMulaiBekerja TEXT,
    upt TEXT,
    fungsi TEXT,
    statusKaryawan TEXT,
    totalJpMinggu INTEGER,
    rincianTugas TEXT,
    pendidikanTerakhir TEXT,
    namaSekolahPT TEXT,
    riwayatPelatihan TEXT
  )`);

  // Insert default admin if not exists
  db.get("SELECT id FROM users WHERE username = 'admin'", (err, row) => {
    if (!row) {
      db.run(`INSERT INTO users (username, password, role, displayName, active) VALUES ('admin', 'admin123', 'admin', 'Admin HRD', 'aktif')`);
      db.run(`INSERT INTO users (username, password, role, displayName, linkedNik, active) VALUES ('1234567890', 'user123', 'karyawan', 'Ahmad Abdullah', '1234567890', 'aktif')`);
    }
  });

  // Insert default employee if not exists
  db.get("SELECT id FROM employees WHERE nik = '1234567890'", (err, row) => {
    if (!row) {
      db.run(`INSERT INTO employees (nik, namaLengkap, tempatLahir, tanggalLahir, jenisKelamin, noHp, alamat, email, statusPerkawinan, jumlahAnak, npwp, bpjs, statusKejamaahan, tanggalMulaiBekerja, upt, fungsi, statusKaryawan, totalJpMinggu, rincianTugas, pendidikanTerakhir, namaSekolahPT, riwayatPelatihan) 
      VALUES ('1234567890', 'Ahmad Abdullah', 'Jakarta', '1990-05-15', 'Laki-laki', '081234567890', 'Jl. Merdeka No. 10', 'ahmad@email.com', 'Menikah', 2, '12.345.678.9', '0001234567890', 'Aktif', '2015-08-01', 'SD IT', 'Guru Kelas', 'GTY', 24, 'Mengajar kelas 4', 'S1', 'Universitas Negeri Jakarta', 'Sertifikasi Guru')`);
    }
  });
});

// --- API ROUTES ---

// Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get("SELECT id, username, role, displayName, linkedNik, active FROM users WHERE username = ? AND password = ? AND active = 'aktif'", [username, password], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(401).json({ error: 'Username atau password salah!' });
    res.json(row);
  });
});

// Change Password
app.put('/api/change-password/:id', (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const id = req.params.id;
  
  db.get("SELECT password FROM users WHERE id = ?", [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row || row.password !== oldPassword) return res.status(400).json({ error: 'Password lama salah!' });
    
    db.run("UPDATE users SET password = ? WHERE id = ?", [newPassword, id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Password berhasil diubah!' });
    });
  });
});

// --- EMPLOYEES CRUD ---
app.get('/api/employees', (req, res) => {
  db.all("SELECT * FROM employees ORDER BY id DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/employees', (req, res) => {
  const data = req.body;
  const keys = Object.keys(data);
  const values = Object.values(data);
  const placeholders = keys.map(() => '?').join(',');
  
  const sql = `INSERT INTO employees (${keys.join(',')}) VALUES (${placeholders})`;
  db.run(sql, values, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, ...data });
  });
});

app.put('/api/employees/:id', (req, res) => {
  const data = req.body;
  const id = req.params.id;
  const keys = Object.keys(data);
  const values = Object.values(data);
  
  const setString = keys.map(k => `${k} = ?`).join(',');
  values.push(id);
  
  const sql = `UPDATE employees SET ${setString} WHERE id = ?`;
  db.run(sql, values, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id, ...data });
  });
});

app.delete('/api/employees/:id', (req, res) => {
  db.run("DELETE FROM employees WHERE id = ?", req.params.id, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Karyawan dihapus', changes: this.changes });
  });
});

// --- USERS CRUD ---
app.get('/api/users', (req, res) => {
  db.all("SELECT id, username, role, displayName, linkedNik, active FROM users ORDER BY id DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/users', (req, res) => {
  const data = req.body;
  db.run(`INSERT INTO users (username, password, role, displayName, linkedNik, active) VALUES (?, ?, ?, ?, ?, ?)`, 
    [data.username, data.password, data.role, data.displayName, data.linkedNik, data.active], 
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, ...data });
  });
});

app.put('/api/users/:id', (req, res) => {
  const data = req.body;
  const id = req.params.id;
  
  let sql, params;
  if (data.password) {
    sql = `UPDATE users SET username=?, password=?, role=?, displayName=?, linkedNik=?, active=? WHERE id=?`;
    params = [data.username, data.password, data.role, data.displayName, data.linkedNik, data.active, id];
  } else {
    sql = `UPDATE users SET username=?, role=?, displayName=?, linkedNik=?, active=? WHERE id=?`;
    params = [data.username, data.role, data.displayName, data.linkedNik, data.active, id];
  }

  db.run(sql, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id, ...data });
  });
});

app.delete('/api/users/:id', (req, res) => {
  db.run("DELETE FROM users WHERE id = ?", req.params.id, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'User dihapus', changes: this.changes });
  });
});

// --- RESET DB ---
app.post('/api/reset', (req, res) => {
  db.run("DELETE FROM employees", (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Semua data karyawan direset.' });
  });
});

// Serve frontend for root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
