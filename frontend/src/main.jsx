import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const emptyUser = { name: '', email: '', address: '', password: '', role: 'USER' };
const emptyStore = { name: '', email: '', address: '', ownerId: '' };
const userSortOptions = ['name', 'email', 'address', 'role', 'rating'];
const storeSortOptions = ['name', 'email', 'address', 'rating'];
const publicStoreSortOptions = ['name', 'address', 'rating'];

async function request(path, options = {}, token) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || 'null'));
  const [mode, setMode] = useState('login');
  const [notice, setNotice] = useState('');

  function saveSession(payload) {
    setToken(payload.token);
    setUser(payload.user);
    localStorage.setItem('token', payload.token);
    localStorage.setItem('user', JSON.stringify(payload.user));
  }

  function logout() {
    setToken('');
    setUser(null);
    localStorage.clear();
  }

  if (!user) {
    return <AuthScreen mode={mode} setMode={setMode} saveSession={saveSession} notice={notice} setNotice={setNotice} />;
  }

  return (
    <Shell user={user} logout={logout}>
      {user.role === 'ADMIN' && <AdminDashboard token={token} />}
      {user.role === 'USER' && <UserDashboard token={token} />}
      {user.role === 'OWNER' && <OwnerDashboard token={token} />}
    </Shell>
  );
}

function AuthScreen({ mode, setMode, saveSession, notice, setNotice }) {
  const [form, setForm] = useState(emptyUser);

  async function submit(event) {
    event.preventDefault();
    setNotice('');
    try {
      const payload = mode === 'login'
        ? await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password }) })
        : await request('/api/auth/signup', { method: 'POST', body: JSON.stringify(form) });
      saveSession(payload);
    } catch (error) {
      setNotice(error.message);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story" aria-hidden="true">
        <p>Live trust signals</p>
        <h2>Ratings, stores, and roles in one command center.</h2>
        <div className="story-grid">
          <span>4.8 Avg Score</span>
          <span>Role Security</span>
          <span>Live Store Intel</span>
        </div>
      </section>
      <section className="auth-panel">
        <div>
          <p className="eyebrow">Store Rating Platform</p>
          <h1>{mode === 'login' ? 'Sign in' : 'Create normal user account'}</h1>
        </div>
        <form onSubmit={submit} className="stack">
          {mode === 'signup' && <TextField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} minLength={20} maxLength={60} required />}
          <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} required />
          {mode === 'signup' && <TextField label="Address" value={form.address} onChange={(address) => setForm({ ...form, address })} maxLength={400} required />}
          <TextField label="Password" type="password" value={form.password} onChange={(password) => setForm({ ...form, password })} minLength={8} maxLength={16} required />
          {notice && <p className="notice">{notice}</p>}
          <button className="primary" type="submit">{mode === 'login' ? 'Log in' : 'Sign up'}</button>
        </form>
        <button className="link-button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'Create a normal user account' : 'Back to login'}
        </button>
      </section>
    </main>
  );
}

function Shell({ user, logout, children }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="brand-mark">SR</div>
          <p className="eyebrow">Signed in as</p>
          <h2>{user.name}</h2>
          <span className="badge">{user.role}</span>
        </div>
        <button onClick={logout}>Log out</button>
      </aside>
      <main className="workspace">{children}</main>
    </div>
  );
}

function AdminDashboard({ token }) {
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [stores, setStores] = useState([]);
  const [userForm, setUserForm] = useState(emptyUser);
  const [storeForm, setStoreForm] = useState(emptyStore);
  const [filters, setFilters] = useState({ name: '', email: '', address: '', role: '', sortBy: 'name', sortDir: 'asc' });
  const [storeFilters, setStoreFilters] = useState({ name: '', email: '', address: '', sortBy: 'name', sortDir: 'asc' });
  const [notice, setNotice] = useState('');

  const load = async () => {
    const queryUsers = new URLSearchParams(filters).toString();
    const queryStores = new URLSearchParams(storeFilters).toString();
    const [statsData, usersData, storesData] = await Promise.all([
      request('/api/admin/dashboard', {}, token),
      request(`/api/admin/users?${queryUsers}`, {}, token),
      request(`/api/stores?${queryStores}`, {}, token)
    ]);
    setStats(statsData);
    setUsers(usersData);
    setStores(storesData);
  };

  useEffect(() => { load().catch((e) => setNotice(e.message)); }, [token, filters, storeFilters]);

  async function createUser(event) {
    event.preventDefault();
    try {
      await request('/api/admin/users', { method: 'POST', body: JSON.stringify(userForm) }, token);
      setUserForm(emptyUser);
      await load();
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function createStore(event) {
    event.preventDefault();
    try {
      await request('/api/admin/stores', { method: 'POST', body: JSON.stringify(storeForm) }, token);
      setStoreForm(emptyStore);
      await load();
    } catch (error) {
      setNotice(error.message);
    }
  }

  return (
    <div className="flow">
      <Header title="Admin Dashboard" subtitle="Manage platform users, stores, and submitted ratings." />
      <div className="stats">
        <Metric label="Users" value={stats.totalUsers ?? 0} />
        <Metric label="Stores" value={stats.totalStores ?? 0} />
        <Metric label="Ratings" value={stats.totalRatings ?? 0} />
      </div>
      {notice && <p className="notice">{notice}</p>}
      <section className="grid two">
        <AdminUserForm form={userForm} setForm={setUserForm} onSubmit={createUser} />
        <AdminStoreForm form={storeForm} setForm={setStoreForm} owners={users.filter((u) => u.role === 'OWNER')} onSubmit={createStore} />
      </section>
      <section className="flow">
        <h2>Users</h2>
        <Filters value={filters} setValue={setFilters} includeRole sortOptions={userSortOptions} />
        <DataTable columns={['name', 'email', 'address', 'role', 'rating']} rows={users} sort={filters} setSort={setFilters} />
      </section>
      <section className="flow">
        <h2>Stores</h2>
        <Filters value={storeFilters} setValue={setStoreFilters} sortOptions={storeSortOptions} />
        <DataTable columns={['name', 'email', 'address', 'rating']} rows={stores} sort={storeFilters} setSort={setStoreFilters} />
      </section>
    </div>
  );
}

function UserDashboard({ token }) {
  const [stores, setStores] = useState([]);
  const [filters, setFilters] = useState({ name: '', address: '', sortBy: 'name', sortDir: 'asc' });
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setStores(await request(`/api/stores?${new URLSearchParams(filters)}`, {}, token));
  };

  useEffect(() => { load().catch((e) => setNotice(e.message)); }, [token, filters]);

  async function rate(storeId, rating) {
    await request(`/api/stores/${storeId}/rating`, { method: 'POST', body: JSON.stringify({ rating: Number(rating) }) }, token);
    await load();
  }

  async function changePassword(event) {
    event.preventDefault();
    try {
      await request('/api/me/password', { method: 'PATCH', body: JSON.stringify({ password }) }, token);
      setPassword('');
      setNotice('Password updated.');
    } catch (error) {
      setNotice(error.message);
    }
  }

  return (
    <div className="flow">
      <Header title="Stores" subtitle="Search registered stores and submit or update your ratings." />
      {notice && <p className="notice">{notice}</p>}
      <PasswordForm password={password} setPassword={setPassword} onSubmit={changePassword} />
      <Filters value={filters} setValue={setFilters} sortOptions={publicStoreSortOptions} />
      <div className="store-list">
        {stores.map((store) => <StoreRatingCard key={store.id} store={store} onRate={rate} />)}
      </div>
    </div>
  );
}

function OwnerDashboard({ token }) {
  const [data, setData] = useState({ ratings: [] });
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [sort, setSort] = useState({ sortBy: 'name', sortDir: 'asc' });

  useEffect(() => {
    request('/api/owner/dashboard', {}, token).then(setData).catch((e) => setNotice(e.message));
  }, [token]);

  const sortedRatings = useMemo(() => {
    const dir = sort.sortDir === 'desc' ? -1 : 1;
    return [...(data.ratings || [])].sort((a, b) => String(a[sort.sortBy] ?? '').localeCompare(String(b[sort.sortBy] ?? '')) * dir);
  }, [data.ratings, sort]);

  async function changePassword(event) {
    event.preventDefault();
    try {
      await request('/api/me/password', { method: 'PATCH', body: JSON.stringify({ password }) }, token);
      setPassword('');
      setNotice('Password updated.');
    } catch (error) {
      setNotice(error.message);
    }
  }

  return (
    <div className="flow">
      <Header title="Owner Dashboard" subtitle={data.store ? data.store.name : 'No store assigned yet.'} />
      {notice && <p className="notice">{notice}</p>}
      <div className="stats">
        <Metric label="Average Rating" value={data.averageRating ?? 0} />
        <Metric label="Submitted Ratings" value={data.ratings?.length ?? 0} />
      </div>
      <PasswordForm password={password} setPassword={setPassword} onSubmit={changePassword} />
      <DataTable columns={['name', 'email', 'address', 'rating']} rows={sortedRatings} sort={sort} setSort={setSort} />
    </div>
  );
}

function AdminUserForm({ form, setForm, onSubmit }) {
  return (
    <form className="panel stack" onSubmit={onSubmit}>
      <h2>Add User</h2>
      <TextField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} minLength={20} maxLength={60} required />
      <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} required />
      <TextField label="Address" value={form.address} onChange={(address) => setForm({ ...form, address })} maxLength={400} required />
      <TextField label="Password" type="password" value={form.password} onChange={(password) => setForm({ ...form, password })} minLength={8} maxLength={16} required />
      <label>Role<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option>USER</option><option>ADMIN</option><option>OWNER</option></select></label>
      <button className="primary">Add user</button>
    </form>
  );
}

function AdminStoreForm({ form, setForm, owners, onSubmit }) {
  return (
    <form className="panel stack" onSubmit={onSubmit}>
      <h2>Add Store</h2>
      <TextField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} minLength={20} maxLength={60} required />
      <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} required />
      <TextField label="Address" value={form.address} onChange={(address) => setForm({ ...form, address })} maxLength={400} required />
      <label>Owner<select value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}><option value="">Unassigned</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      <button className="primary">Add store</button>
    </form>
  );
}

function PasswordForm({ password, setPassword, onSubmit }) {
  return (
    <form className="inline-panel" onSubmit={onSubmit}>
      <TextField label="New Password" type="password" value={password} onChange={setPassword} minLength={8} maxLength={16} required />
      <button>Update password</button>
    </form>
  );
}

function StoreRatingCard({ store, onRate }) {
  const [rating, setRating] = useState(store.user_rating || 5);
  useEffect(() => setRating(store.user_rating || 5), [store.user_rating]);
  return (
    <article className="store-card">
      <div>
        <h3>{store.name}</h3>
        <p>{store.address}</p>
      </div>
      <div className="rating-row">
        <span>Overall {store.rating || 0}</span>
        <span>Your rating {store.user_rating || 'None'}</span>
      </div>
      <div className="rating-row">
        <select value={rating} onChange={(e) => setRating(e.target.value)}>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <button onClick={() => onRate(store.id, rating)}>{store.user_rating ? 'Modify' : 'Submit'}</button>
      </div>
    </article>
  );
}

function Filters({ value, setValue, includeRole = false, sortOptions = storeSortOptions }) {
  return (
    <div className="filters">
      <TextField label="Name" value={value.name || ''} onChange={(name) => setValue({ ...value, name })} />
      {'email' in value && <TextField label="Email" value={value.email || ''} onChange={(email) => setValue({ ...value, email })} />}
      <TextField label="Address" value={value.address || ''} onChange={(address) => setValue({ ...value, address })} />
      {includeRole && <label>Role<select value={value.role} onChange={(e) => setValue({ ...value, role: e.target.value })}><option value="">All</option><option>ADMIN</option><option>USER</option><option>OWNER</option></select></label>}
      {'sortBy' in value && <label>Sort by<select value={value.sortBy} onChange={(e) => setValue({ ...value, sortBy: e.target.value })}>{sortOptions.map((option) => <option key={option} value={option}>{option.replace('_', ' ')}</option>)}</select></label>}
      {'sortDir' in value && <label>Direction<select value={value.sortDir} onChange={(e) => setValue({ ...value, sortDir: e.target.value })}><option value="asc">Ascending</option><option value="desc">Descending</option></select></label>}
    </div>
  );
}

function DataTable({ columns, rows, sort, setSort }) {
  const canSort = Boolean(sort && setSort);
  function nextSort(column) {
    if (!canSort) return;
    setSort({ ...sort, sortBy: column, sortDir: sort.sortBy === column && sort.sortDir === 'asc' ? 'desc' : 'asc' });
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>
                <button type="button" className="sort-button" onClick={() => nextSort(column)} disabled={!canSort}>
                  {column.replace('_', ' ')}
                  {sort?.sortBy === column ? ` ${sort.sortDir.toUpperCase()}` : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{rows.map((row) => <tr key={row.id}>{columns.map((column) => <td key={column}>{row[column] ?? '-'}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Header({ title, subtitle }) {
  return <header className="page-header"><p className="eyebrow">Role workspace</p><h1>{title}</h1><p className="muted">{subtitle}</p></header>;
}

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}

function TextField({ label, value, onChange, type = 'text', ...inputProps }) {
  const id = useMemo(() => label.toLowerCase().replace(/\s+/g, '-'), [label]);
  return <label htmlFor={id}>{label}<input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} {...inputProps} /></label>;
}

createRoot(document.getElementById('root')).render(<App />);
