require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { run, get, all } = require('./database');
const { verifyToken, isAdmin, optionalAuth, JWT_SECRET } = require('./middleware/auth');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// --- AUTH ROUTES ---
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const user = await get('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// --- USER MANAGEMENT ROUTES (Admin only) ---
app.get('/api/users', verifyToken, isAdmin, async (req, res) => {
  try {
    const users = await all('SELECT id, username, role FROM users');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.post('/api/users', verifyToken, isAdmin, async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Missing fields' });
  
  try {
    const hashedPw = await bcrypt.hash(password, 10);
    const result = await run('INSERT INTO users (username, password, role) VALUES (?, ?, ?)', [username, hashedPw, role || 'user']);
    res.status(201).json({ id: result.id, username, role: role || 'user' });
  } catch (err) {
    res.status(400).json({ error: 'Username may already exist' });
  }
});

app.delete('/api/users/:id', verifyToken, isAdmin, async (req, res) => {
  if (parseInt(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete yourself' });
  }
  try {
    await run('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// --- ENDPOINT MANAGEMENT ROUTES (CRUD for Panel) ---
app.get('/api/endpoints', verifyToken, async (req, res) => {
  try {
    let endpoints;
    if (req.user.role === 'admin') {
       endpoints = await all('SELECT id, path, is_public, user_id FROM endpoints');
    } else {
       endpoints = await all('SELECT id, path, is_public FROM endpoints WHERE user_id = ?', [req.user.id]);
    }
    res.json(endpoints);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch endpoints' });
  }
});

app.post('/api/endpoints', verifyToken, async (req, res) => {
  const { path, data, is_public } = req.body;
  if (!path) return res.status(400).json({ error: 'Path is required' });
  
  // Enforce JSON
  let jsonDataStr = '{}';
  if (data) {
    try {
      jsonDataStr = typeof data === 'string' ? JSON.stringify(JSON.parse(data)) : JSON.stringify(data);
    } catch (e) {
      return res.status(400).json({ error: 'Invalid JSON data' });
    }
  }

  try {
    const isPublicInt = is_public ? 1 : 0;
    const result = await run('INSERT INTO endpoints (path, data, is_public, user_id) VALUES (?, ?, ?, ?)', 
      [path, jsonDataStr, isPublicInt, req.user.id]);
    res.status(201).json({ id: result.id, path, is_public: isPublicInt });
  } catch (err) {
    res.status(400).json({ error: 'Path may already exist' });
  }
});

app.delete('/api/endpoints/:id', verifyToken, async (req, res) => {
  try {
    // Determine condition for deletion (Admin can delete anything, user only theirs)
    let condition = 'id = ?';
    let params = [req.params.id];
    
    if (req.user.role !== 'admin') {
       condition += ' AND user_id = ?';
       params.push(req.user.id);
    }

    const { changes } = await run(`DELETE FROM endpoints WHERE ${condition}`, params);
    if (changes > 0) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Endpoint not found or unauthorized' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete endpoint' });
  }
});

// --- DYNAMIC ENDPOINTS API ---

// GET dynamic data
app.get('/e/:path', optionalAuth, async (req, res) => {
  try {
    const endpoint = await get('SELECT * FROM endpoints WHERE path = ?', [req.params.path]);
    
    if (!endpoint) {
      return res.status(404).json({ error: 'Not found' });
    }

    if (!endpoint.is_public) {
      // Must be authenticated, and either admin or owner
      if (!req.user || (req.user.role !== 'admin' && req.user.id !== endpoint.user_id)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }
    }

    res.json(JSON.parse(endpoint.data || '{}'));
  } catch (err) {
    res.status(500).json({ error: 'Server error retrieving data' });
  }
});

// POST dynamic data - updates/replaces JSON
app.post('/e/:path', verifyToken, async (req, res) => {
  try {
    const endpoint = await get('SELECT * FROM endpoints WHERE path = ?', [req.params.path]);
    if (!endpoint) {
      return res.status(404).json({ error: 'Not found' });
    }

    if (req.user.role !== 'admin' && req.user.id !== endpoint.user_id) {
      return res.status(403).json({ error: 'Unauthorized to update this endpoint' });
    }

    // Expecting req.body to be a JSON object due to express.json() middleware
    const newDataStr = JSON.stringify(req.body);
    
    await run('UPDATE endpoints SET data = ? WHERE path = ?', [newDataStr, req.params.path]);
    res.json({ success: true, updatedData: req.body });
  } catch (err) {
    res.status(500).json({ error: 'Server error updating data' });
  }
});

// UPDATE dynamic endpoint fully
app.put('/api/endpoints/:id', verifyToken, async (req, res) => {
  const { path, data, is_public } = req.body;
  try {
    const endpoint = await get('SELECT * FROM endpoints WHERE id = ?', [req.params.id]);
    if (!endpoint) {
      return res.status(404).json({ error: 'Not found' });
    }

    if (req.user.role !== 'admin' && req.user.id !== endpoint.user_id) {
       return res.status(403).json({error: 'Unauthorized'});
    }

    let jsonDataStr = endpoint.data;
    if (data !== undefined) {
      try {
        jsonDataStr = typeof data === 'string' ? JSON.stringify(JSON.parse(data)) : JSON.stringify(data);
      } catch (e) {
        return res.status(400).json({ error: 'Invalid JSON data' });
      }
    }
    
    const isPublicInt = (is_public !== undefined) ? (is_public ? 1 : 0) : endpoint.is_public;
    const finalPath = path || endpoint.path;

    await run('UPDATE endpoints SET path = ?, data = ?, is_public = ? WHERE id = ?', 
      [finalPath, jsonDataStr, isPublicInt, req.params.id]);
      
    res.json({ success: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: 'Server error updating endpoint metadata' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

