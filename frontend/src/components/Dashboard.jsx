import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Link, Trash2, Edit3, Settings, ShieldAlert, ShieldCheck } from 'lucide-react';

const API_BASE = '/api';
const HOST_BASE = window.location.origin;

function Dashboard() {
  const [endpoints, setEndpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  
  // Form State
  const [path, setPath] = useState('');
  const [data, setData] = useState('{\n  "message": "Hello World!"\n}');
  const [isPublic, setIsPublic] = useState(true);
  const [error, setError] = useState('');

  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    fetchEndpoints();
  }, []);

  const fetchEndpoints = async () => {
    try {
      const res = await fetch(`${API_BASE}/endpoints`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (res.ok) setEndpoints(json);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    
    // Quick JSON Validation
    try {
      JSON.parse(data);
    } catch(e) {
      return setError('Invalid JSON formatting.');
    }

    const payload = { path, data, is_public: isPublic };
    const method = editId ? 'PUT' : 'POST';
    const url = editId ? `${API_BASE}/endpoints/${editId}` : `${API_BASE}/endpoints`;

    try {
      const res = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to save endpoint');
      } else {
        setShowModal(false);
        fetchEndpoints();
      }
    } catch (err) {
      setError('Network error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this endpoint?')) return;
    
    try {
      await fetch(`${API_BASE}/endpoints/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchEndpoints();
    } catch (err) {
      console.error(err);
    }
  };

  const openCreateModal = () => {
    setEditId(null);
    setPath('my-new-api');
    setData('{\n  "hello": "world"\n}');
    setIsPublic(true);
    setError('');
    setShowModal(true);
  };

  const openEditModal = (ep) => {
    setEditId(ep.id);
    setPath(ep.path);
    setIsPublic(ep.is_public === 1);
    setError('');
    
    // Fetch individual endpoint data because list doesn't include full data payload
    // Actually, full data was requested, oops list doesn't have it by default or does it?
    // Let's fetch it from the real endpoint using the API or /e/path
    fetch(`${HOST_BASE}/e/${ep.path}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(d => {
        setData(JSON.stringify(d, null, 2));
        setShowModal(true);
      }).catch(e => {
        setError('Failed to load JSON data.');
        setShowModal(true);
      });
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2>Your JSON Endpoints</h2>
          <p style={{ color: 'var(--text-main)', opacity: 0.8 }}>Manage your active dynamic routes.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={18} /> New Endpoint
        </button>
      </div>

      {loading ? (
        <p>Loading endpoints...</p>
      ) : endpoints.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <Settings size={48} color="var(--accent)" style={{ opacity: 0.5, marginBottom: '1rem' }} />
          <h3>No endpoints found</h3>
          <p>Create your first dynamic JSON route today.</p>
        </div>
      ) : (
        <div className="grid">
          {endpoints.map(ep => (
            <div key={ep.id} className="card glass-panel" style={{ padding: '1.5rem' }}>
              <div className="card-header">
                <span className="card-title">/{ep.path}</span>
                <span className={`badge ${ep.is_public ? 'badge-public' : 'badge-private'}`}>
                  {ep.is_public ? <ShieldCheck size={12} style={{marginRight: 4, verticalAlign: 'middle'}}/> : <ShieldAlert size={12} style={{marginRight: 4, verticalAlign: 'middle'}}/>}
                  {ep.is_public ? 'Public' : 'Private'}
                </span>
              </div>
              
              <div className="card-actions" style={{ marginTop: '1rem', borderTop: '1px solid var(--panel-border)', paddingTop: '1rem' }}>
                <a href={`${HOST_BASE}/e/${ep.path}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-small" title="Open in browser">
                  <Link size={14} />
                </a>
                <button className="btn btn-secondary btn-small" onClick={() => openEditModal(ep)} title="Edit data">
                  <Edit3 size={14} />
                </button>
                <div style={{ flexGrow: 1 }}></div>
                <button className="btn btn-danger btn-small" onClick={() => handleDelete(ep.id)} title="Delete">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && createPortal(
        <div className="modal-backdrop">
          <div className="modal-content glass-panel animate-fade-in">
            <h2 style={{ marginBottom: '1.5rem' }}>{editId ? 'Edit Endpoint' : 'Create New Endpoint'}</h2>
            
            {error && <div className="error-msg" style={{ marginBottom: '1rem' }}>{error}</div>}
            
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label>Endpoint Path</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: 'var(--text-main)' }}>/e/</span>
                  <input 
                    type="text" 
                    value={path} 
                    onChange={e => setPath(e.target.value.replace(/[^a-zA-Z0-9-_]/g, ''))}
                    placeholder="my-custom-path"
                    required 
                  />
                </div>
              </div>
              
              <div className="form-group">
                <label>Access Type</label>
                <select value={isPublic ? 'public' : 'private'} onChange={e => setIsPublic(e.target.value === 'public')}>
                  <option value="public">Public (Anyone can read, Token to write)</option>
                  <option value="private">Private (Token required for read & write)</option>
                </select>
              </div>

              <div className="form-group">
                <label>JSON Data</label>
                <textarea 
                  value={data}
                  onChange={e => setData(e.target.value)}
                  style={{ fontFamily: 'monospace', minHeight: '200px' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '2rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Endpoint</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default Dashboard;
