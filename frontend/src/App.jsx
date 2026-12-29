import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
const EMPTY_BOOKING = {
  first_name: '', last_name: '', email: '', phone: '',
  appointment_type: 'Prenatal Check-up', appointment_date: '',
  time_slot: 'Morning (8:00 AM - 12:00 PM)', notes: '',
};

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('rhu_access_token');
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || data.message || 'Something went wrong. Please try again.');
  return data;
}

const CMS_FIELDS = {
  resources: [
    ['title', 'Title', 'text'], ['description', 'Summary', 'textarea'], ['content', 'Content', 'textarea'],
    ['category', 'Category', 'text'], ['is_published', 'Published', 'checkbox'],
  ],
  tips: [['title', 'Title', 'text'], ['content', 'Tip content', 'textarea'], ['is_active', 'Active', 'checkbox']],
  immunizations: [
    ['vaccine', 'Vaccine', 'text'], ['recommended_week', 'Recommended time', 'text'],
    ['purpose', 'Purpose', 'textarea'], ['is_active', 'Active', 'checkbox'],
  ],
  faqs: [
    ['question', 'Question', 'text'], ['answer', 'Answer', 'textarea'],
    ['is_published', 'Published', 'checkbox'], ['sort_order', 'Sort order', 'number'],
  ],
};

function CmsManager({ kind, rows, onRefresh, onNotice }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const fields = CMS_FIELDS[kind];
  const begin = (row = null) => {
    setEditing(row?.id ?? 'new');
    setForm(row ? Object.fromEntries(fields.map(([key]) => [key, row[key]])) : Object.fromEntries(fields.map(([key, , type]) => [key, type === 'checkbox' ? true : type === 'number' ? 0 : ''])));
  };
  async function save(event) {
    event.preventDefault();
    try {
      const method = editing === 'new' ? 'POST' : 'PUT';
      await apiRequest(`/admin/${kind}${editing === 'new' ? '' : `/${editing}`}`, { method, body: JSON.stringify(form) });
      setEditing(null);
      onNotice('Saved changes.');
      onRefresh();
    } catch (error) { onNotice(error.message, 'error'); }
  }
  async function remove(id) {
    if (!window.confirm('Delete this CMS item?')) return;
    try { await apiRequest(`/admin/${kind}/${id}`, { method: 'DELETE' }); onNotice('Item deleted.'); onRefresh(); }
    catch (error) { onNotice(error.message, 'error'); }
  }
  return <section className="admin-list"><div className="admin-list-heading"><span className="eyebrow">{kind.toUpperCase()}</span><button className="button button-dark" onClick={() => begin()}>Add {kind.slice(0, -1)}</button></div>
    {editing !== null && <form className="admin-editor" onSubmit={save}><h3>{editing === 'new' ? 'Add' : 'Edit'} {kind.slice(0, -1)}</h3><div className="editor-fields">{fields.map(([key, label, type]) => <label className={type === 'textarea' ? 'editor-wide' : ''} key={key}>{label}{type === 'checkbox' ? <input type="checkbox" checked={Boolean(form[key])} onChange={(event) => setForm((value) => ({ ...value, [key]: event.target.checked }))} /> : type === 'textarea' ? <textarea required value={form[key] ?? ''} onChange={(event) => setForm((value) => ({ ...value, [key]: event.target.value }))} /> : <input required={type !== 'number'} type={type} value={form[key] ?? ''} onChange={(event) => setForm((value) => ({ ...value, [key]: type === 'number' ? Number(event.target.value) : event.target.value }))} />}</label>)}</div><div className="editor-actions"><button className="button button-dark">Save</button><button type="button" className="button button-outline" onClick={() => setEditing(null)}>Cancel</button></div></form>}
    <div className="admin-records">{rows.map((row) => <article key={row.id}><div><strong>{row.title || row.vaccine || row.question}</strong><p>{row.description || row.purpose || row.answer || row.content}</p></div><span className="status-pill">{row.is_published === false || row.is_active === false ? 'Hidden' : 'Live'}</span><button className="button button-quiet" onClick={() => begin(row)}>Edit</button><button className="button button-quiet danger-text" onClick={() => remove(row.id)}>Delete</button></article>)}{rows.length === 0 && <p className="empty-state">No items yet.</p>}</div>
  </section>;
}

function SlotNurseManager({ rows, nurses, onRefresh, onNotice }) {
  const [slot, setSlot] = useState({ slot_date: '', morning_slots: 5, afternoon_slots: 5, schedule_status: 'Open', assigned_nurse: '' });
  const [nurseName, setNurseName] = useState('');
  const [editingNurse, setEditingNurse] = useState(null);
  async function saveSlot(event) {
    event.preventDefault();
    try { await apiRequest('/admin/slots', { method: 'PUT', body: JSON.stringify({ ...slot, morning_slots: Number(slot.morning_slots), afternoon_slots: Number(slot.afternoon_slots) }) }); onNotice('Clinic availability saved.'); onRefresh(); }
    catch (error) { onNotice(error.message, 'error'); }
  }
  async function saveNurse(event) {
    event.preventDefault();
    try {
      await apiRequest(editingNurse ? `/admin/nurses/${editingNurse.id}` : '/admin/nurses', { method: editingNurse ? 'PUT' : 'POST', body: JSON.stringify({ nurse_name: nurseName, is_active: true }) });
      setNurseName(''); setEditingNurse(null); onNotice('Nurse list updated.'); onRefresh();
    } catch (error) { onNotice(error.message, 'error'); }
  }
  async function deactivate(id) {
    try { await apiRequest(`/admin/nurses/${id}`, { method: 'DELETE' }); onNotice('Nurse deactivated.'); onRefresh(); }
    catch (error) { onNotice(error.message, 'error'); }
  }
  return <><section className="admin-list"><div className="admin-list-heading"><span className="eyebrow">CLINIC AVAILABILITY</span><span>{rows.length} scheduled dates</span></div><form className="slot-editor" onSubmit={saveSlot}><label>Date<input required type="date" value={slot.slot_date} onChange={(event) => setSlot({ ...slot, slot_date: event.target.value })} /></label><label>Morning capacity<input required type="number" min="0" max="500" value={slot.morning_slots} onChange={(event) => setSlot({ ...slot, morning_slots: event.target.value })} /></label><label>Afternoon capacity<input required type="number" min="0" max="500" value={slot.afternoon_slots} onChange={(event) => setSlot({ ...slot, afternoon_slots: event.target.value })} /></label><label>Status<select value={slot.schedule_status} onChange={(event) => setSlot({ ...slot, schedule_status: event.target.value })}><option>Open</option><option>Full</option><option>Closed</option></select></label><label>Nurse<select value={slot.assigned_nurse} onChange={(event) => setSlot({ ...slot, assigned_nurse: event.target.value })}><option value="">Unassigned</option>{nurses.filter((nurse) => nurse.is_active).map((nurse) => <option key={nurse.id} value={nurse.nurse_name}>{nurse.nurse_name}</option>)}</select></label><button className="button button-dark">Save availability</button></form><div className="admin-records">{rows.slice(0, 80).map((row) => <button className="slot-row" key={String(row.slot_date)} onClick={() => setSlot({ slot_date: String(row.slot_date).slice(0, 10), morning_slots: row.morning_capacity, afternoon_slots: row.afternoon_capacity, schedule_status: row.schedule_status, assigned_nurse: row.assigned_nurse || '' })}><strong>{String(row.slot_date).slice(0, 10)}</strong><span>{row.morning_capacity} AM · {row.afternoon_capacity} PM</span><span>{row.schedule_status}</span><span>{row.assigned_nurse || 'Unassigned'}</span></button>)}</div></section>
    <section className="admin-list"><div className="admin-list-heading"><span className="eyebrow">NURSE DIRECTORY</span><span>{nurses.filter((nurse) => nurse.is_active).length} active</span></div><form className="nurse-editor" onSubmit={saveNurse}><label>Nurse name and specialty<input required value={nurseName} onChange={(event) => setNurseName(event.target.value)} placeholder="Name, credentials, and specialty" /></label><button className="button button-dark">{editingNurse ? 'Update nurse' : 'Add nurse'}</button>{editingNurse && <button type="button" className="button button-outline" onClick={() => { setEditingNurse(null); setNurseName(''); }}>Cancel</button>}</form><div className="admin-records">{nurses.map((nurse) => <article key={nurse.id}><div><strong>{nurse.nurse_name}</strong><p>{nurse.is_active ? 'Active provider' : 'Inactive provider'}</p></div><button className="button button-quiet" onClick={() => { setEditingNurse(nurse); setNurseName(nurse.nurse_name); }}>Edit</button>{nurse.is_active && <button className="button button-quiet danger-text" onClick={() => deactivate(nurse.id)}>Deactivate</button>}</article>)}</div></section></>;
}

function ClinicSettingsManager({ initial, onRefresh, onNotice }) {
  const [values, setValues] = useState({ hotline: '', emergency: '', email: '', address: '', hours: '', ...initial });
  useEffect(() => setValues({ hotline: '', emergency: '', email: '', address: '', hours: '', ...initial }), [initial]);
  async function save(event) {
    event.preventDefault();
    try { await apiRequest('/admin/clinic-settings', { method: 'PUT', body: JSON.stringify(values) }); onNotice('Clinic contact details saved.'); onRefresh(); }
    catch (error) { onNotice(error.message, 'error'); }
  }
  return <section className="admin-list"><span className="eyebrow">CLINIC CONTACT INFORMATION</span><form className="editor-fields settings-editor" onSubmit={save}>{[['hotline', 'Hotline'], ['emergency', 'Emergency contact'], ['email', 'Email'], ['address', 'Address'], ['hours', 'Office hours']].map(([key, label]) => <label key={key}>{label}<input required type={key === 'email' ? 'email' : 'text'} value={values[key] || ''} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} /></label>)}<button className="button button-dark">Save clinic information</button></form></section>;
}

function AdminDashboard({ admin, onSignOut, onNotice }) {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((value) => value + 1);

  useEffect(() => {
    apiRequest('/admin/overview')
      .then(setOverview)
      .catch((requestError) => setError(requestError.message));
  }, [refreshKey]);

  async function setBookingStatus(id, nextStatus) {
    try { await apiRequest(`/admin/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }); onNotice(`Booking updated to ${nextStatus}.`); refresh(); }
    catch (requestError) { onNotice(requestError.message, 'error'); }
  }
  async function setInquiryStatus(id, nextStatus) {
    try { await apiRequest(`/admin/inquiries/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }); onNotice(`Inquiry updated to ${nextStatus}.`); refresh(); }
    catch (requestError) { onNotice(requestError.message, 'error'); }
  }
  async function removeInquiry(id) {
    if (!window.confirm('Delete this inquiry?')) return;
    try { await apiRequest(`/admin/inquiries/${id}`, { method: 'DELETE' }); onNotice('Inquiry deleted.'); refresh(); }
    catch (requestError) { onNotice(requestError.message, 'error'); }
  }
  async function downloadBackup() {
    try {
      const backup = await apiRequest('/admin/backup');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      link.download = `rhu-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click(); URL.revokeObjectURL(link.href); onNotice('Database backup downloaded.');
    } catch (requestError) { onNotice(requestError.message, 'error'); }
  }
  async function restoreBackup(event) {
    event.preventDefault();
    const file = event.currentTarget.elements.backupFile.files[0];
    if (!file || !window.confirm('This will replace the current clinic database content. Continue only if you have confirmed the selected backup.')) return;
    try {
      const backup = JSON.parse(await file.text());
      await apiRequest('/admin/restore', { method: 'POST', body: JSON.stringify({ confirm_replace: true, backup }) });
      onNotice('Database restored.'); refresh();
    } catch (requestError) { onNotice(requestError.message || 'Invalid backup file.', 'error'); }
  }

  const stats = overview?.stats;
  return (
    <main className="admin-page section-wrap">
      <div className="admin-heading"><div><span className="eyebrow">RHU SAN ISIDRO · STAFF</span><h1>Good day, {admin.full_name || admin.username}.</h1><p>Here is your clinic overview.</p></div><button className="button button-outline" onClick={onSignOut}>Sign out</button></div>
      {error && <div className="notice notice-error">{error}</div>}
      {!overview && !error && <p className="admin-loading">Loading clinic information…</p>}
      <nav className="admin-tabs">{[['overview', 'Overview'], ['bookings', 'Bookings'], ['inquiries', 'Inquiries'], ['resources', 'Guides'], ['tips', 'Health tips'], ['immunizations', 'Immunizations'], ['faqs', 'FAQs'], ['slots', 'Slots & nurses'], ['clinic', 'Clinic info'], ['backup', 'Backup / restore']].map(([id, label]) => <button className={tab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}>{label}</button>)}</nav>
      {stats && tab === 'overview' && <><div className="admin-stats">{[['Bookings today', stats.bookings_today], ['Awaiting approval', stats.pending_approvals], ['Patients', stats.patients], ['Unread inquiries', stats.unread_inquiries]].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div><section className="admin-list"><div className="admin-list-heading"><span className="eyebrow">LATEST REQUESTS</span><button className="button button-quiet" onClick={() => setTab('bookings')}>View bookings →</button></div><div className="table-scroll"><table><thead><tr><th>Patient</th><th>Visit</th><th>Date &amp; time</th><th>Status</th></tr></thead><tbody>{overview.appointments.slice(0, 8).map((appointment) => <tr key={appointment.id}><td>{appointment.first_name} {appointment.last_name}<small>{appointment.email || 'No email'}</small></td><td>{appointment.appointment_type}</td><td>{String(appointment.appointment_date).slice(0, 10)}<small>{appointment.time_slot}</small></td><td><span className={`status-pill status-${appointment.status.toLowerCase()}`}>{appointment.status}</span></td></tr>)}</tbody></table></div></section></>}
      {overview && tab === 'bookings' && <section className="admin-list"><div className="admin-list-heading"><span className="eyebrow">APPOINTMENT APPROVALS</span><span>{overview.appointments.length} requests</span></div><div className="table-scroll"><table><thead><tr><th>Patient</th><th>Visit</th><th>Date &amp; time</th><th>Status / actions</th></tr></thead><tbody>{overview.appointments.map((appointment) => <tr key={appointment.id}><td>{appointment.first_name} {appointment.last_name}<small>{appointment.email || 'No email'} · {appointment.phone || 'No phone'}</small></td><td>{appointment.appointment_type}<small>{appointment.notes}</small></td><td>{String(appointment.appointment_date).slice(0, 10)}<small>{appointment.time_slot}</small></td><td><span className={`status-pill status-${appointment.status.toLowerCase()}`}>{appointment.status}</span><div className="row-actions">{appointment.status === 'Pending' && <button onClick={() => setBookingStatus(appointment.id, 'Confirmed')}>Approve</button>}{appointment.status === 'Confirmed' && <button onClick={() => setBookingStatus(appointment.id, 'Completed')}>Complete</button>}{['Pending', 'Confirmed'].includes(appointment.status) && <button className="danger-text" onClick={() => setBookingStatus(appointment.id, 'Cancelled')}>Cancel</button>}</div></td></tr>)}</tbody></table></div></section>}
      {overview && tab === 'inquiries' && <section className="admin-list"><div className="admin-list-heading"><span className="eyebrow">PATIENT INQUIRIES</span><span>{overview.messages.length} messages</span></div><div className="table-scroll"><table><thead><tr><th>From</th><th>Subject / message</th><th>Status / actions</th></tr></thead><tbody>{overview.messages.map((message) => <tr key={message.id}><td>{message.full_name}<small>{message.email} · {message.phone}</small></td><td>{message.subject}<small className="message-cell">{message.message}</small></td><td><span className={`status-pill status-${message.status.toLowerCase()}`}>{message.status}</span><div className="row-actions"><button onClick={() => setInquiryStatus(message.id, message.status === 'Unread' ? 'Resolved' : 'Unread')}>{message.status === 'Unread' ? 'Mark resolved' : 'Reopen'}</button><button className="danger-text" onClick={() => removeInquiry(message.id)}>Delete</button></div></td></tr>)}</tbody></table></div></section>}
      {overview && CMS_FIELDS[tab] && <CmsManager kind={tab} rows={overview[tab] || []} onRefresh={refresh} onNotice={onNotice} />}
      {overview && tab === 'slots' && <SlotNurseManager rows={overview.slots || []} nurses={overview.nurses || []} onRefresh={refresh} onNotice={onNotice} />}
      {overview && tab === 'clinic' && <ClinicSettingsManager initial={overview.settings || {}} onRefresh={refresh} onNotice={onNotice} />}
      {tab === 'backup' && <section className="admin-list"><span className="eyebrow">DATABASE BACKUP &amp; RESTORE</span><h2>Protect clinic records</h2><p className="admin-copy">Backups contain personal and health-related data. Keep downloaded files private. Restoring replaces current database records.</p><button className="button button-dark" onClick={downloadBackup}>Download full JSON backup</button><form className="restore-form" onSubmit={restoreBackup}><label>Select backup file<input name="backupFile" type="file" accept="application/json,.json" required /></label><label className="confirm-restore"><input type="checkbox" required />I understand that restore replaces current database records.</label><button className="button button-outline">Restore selected backup</button></form></section>}
    </main>
  );
}

function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rhu_user') || 'null'); }
    catch { return null; }
  });
  const [authMode, setAuthMode] = useState('login');
  const [auth, setAuth] = useState({ first_name: '', last_name: '', email: '', password: '' });
  const [booking, setBooking] = useState(EMPTY_BOOKING);
  const [contact, setContact] = useState({ full_name: '', email: '', phone: '', subject: '', message: '' });
  const [resources, setResources] = useState([]);
  const [tips, setTips] = useState([]);
  const [immunizations, setImmunizations] = useState([]);
  const [dateSchedule, setDateSchedule] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [adminData, setAdminData] = useState(null);

  useEffect(() => {
    apiRequest('/resources')
      .then((data) => {
        setResources(data.resources || []);
        setTips(data.tips || []);
        setImmunizations(data.immunizations || []);
      })
      .catch((error) => setNotice({ type: 'error', text: error.message }));
  }, []);

  useEffect(() => {
    if (!booking.appointment_date) {
      setDateSchedule(null);
      return undefined;
    }
    const [year, month] = booking.appointment_date.split('-').map(Number);
    let ignore = false;
    apiRequest(`/slots?month=${month}&year=${year}`)
      .then(({ slots = [] }) => {
        if (!ignore) {
          setDateSchedule(slots.find((slot) => String(slot.slot_date).slice(0, 10) === booking.appointment_date) || null);
        }
      })
      .catch(() => { if (!ignore) setDateSchedule(null); });
    return () => { ignore = true; };
  }, [booking.appointment_date]);

  function update(setter, key) {
    return (event) => setter((current) => ({ ...current, [key]: event.target.value }));
  }

  async function submitAuth(event) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const path = authMode === 'signup' ? '/auth/signup' : authMode === 'admin' ? '/auth/admin-login' : '/auth/login';
      const payload = authMode === 'signup'
        ? auth
        : authMode === 'admin'
          ? { username: auth.email, password: auth.password }
          : { email: auth.email, password: auth.password };
      const data = await apiRequest(path, { method: 'POST', body: JSON.stringify(payload) });
      localStorage.setItem('rhu_access_token', data.access_token);
      localStorage.setItem('rhu_user', JSON.stringify(data.user));
      setUser(data.user);
      setAuth({ first_name: '', last_name: '', email: '', password: '' });
      if (!data.user.role) {
        setBooking((current) => ({
          ...current,
          first_name: data.user.first_name || '',
          last_name: data.user.last_name || '',
          email: data.user.email || '',
        }));
      }
      setNotice({ type: 'success', text: `Welcome${data.user.first_name ? `, ${data.user.first_name}` : data.user.full_name ? `, ${data.user.full_name}` : ''}! You are signed in.` });
      if (data.user.role === 'Administrator' || data.user.role) setAdminData(data.user);
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    localStorage.removeItem('rhu_access_token');
    localStorage.removeItem('rhu_user');
    setUser(null);
    setAdminData(null);
    setNotice({ type: 'success', text: 'You have signed out.' });
  }

  async function submitBooking(event) {
    event.preventDefault();
    if (!user || user.role) {
      setNotice({ type: 'error', text: 'Please sign in with a patient account before requesting an appointment.' });
      window.location.hash = 'account';
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const result = await apiRequest('/bookings', { method: 'POST', body: JSON.stringify(booking) });
      setNotice({ type: 'success', text: `${result.message} Your reference number is BK-${booking.appointment_date.slice(0, 4)}-${String(result.booking_id).padStart(3, '0')}.` });
      setBooking({ ...EMPTY_BOOKING, email: user?.email || '' });
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function submitContact(event) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const result = await apiRequest('/contact', { method: 'POST', body: JSON.stringify(contact) });
      setNotice({ type: 'success', text: result.message });
      setContact({ full_name: '', email: '', phone: '', subject: '', message: '' });
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  }

  if (user?.role) {
    return <><header className="topbar"><a className="brand" href="#admin-home"><span className="brand-mark">✿</span><span><strong>San Isidro</strong><small>CLINIC STAFF</small></span></a><span className="welcome">{user.full_name || user.username}</span></header>{notice && <div className={`notice notice-${notice.type}`} role="status"><span>{notice.text}</span><button aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button></div>}<AdminDashboard admin={adminData || user} onSignOut={signOut} onNotice={(text, type = 'success') => setNotice({ type, text })} /><footer><a className="brand" href="#admin-home"><span className="brand-mark">✿</span><span><strong>San Isidro</strong><small>RURAL HEALTH UNIT</small></span></a><span>Clinic staff dashboard</span></footer></>;
  }

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#home" aria-label="RHU San Isidro home">
          <span className="brand-mark">✿</span>
          <span><strong>San Isidro</strong><small>RURAL HEALTH UNIT</small></span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#care">Our care</a><a href="#resources">Resources</a><a href="#contact">Contact</a>
        </nav>
        <div className="account">
          {user ? <><span className="welcome">Hi, {user.first_name || user.full_name || user.username}</span><button className="button button-quiet" onClick={signOut}>Sign out</button></>
            : <a className="button button-quiet" href="#account">Sign in</a>}
          <a className="button button-dark nav-book" href="#book">Book a visit <span aria-hidden="true">↗</span></a>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> CARING FOR YOU, EVERY STEP</span>
            <h1>Care for the<br /><em>life growing</em> within.</h1>
            <p className="hero-lede">Gentle, trusted maternal care for every mother and every new beginning in our community.</p>
            <div className="hero-actions"><a className="button button-dark" href="#book">Schedule a prenatal visit <span aria-hidden="true">↗</span></a><a className="text-link" href="#care">Explore our care <span aria-hidden="true">↓</span></a></div>
            <div className="hero-note"><span className="note-icon">✳</span><span><strong>Here for every chapter.</strong><br />Your neighborhood maternal care team.</span></div>
          </div>
          <div className="hero-art" aria-label="Illustration of a mother holding her baby" role="img">
            <div className="art-sun" /><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="art-figure"><div className="figure-hair" /><div className="figure-face" /><div className="figure-body" /><div className="figure-arm" /><div className="figure-baby" /></div>
            <span className="art-spark spark-a">✳</span><span className="art-spark spark-b">✦</span><span className="art-label">Motherhood,<br />held with care</span>
          </div>
        </section>

        {notice && <div className={`notice notice-${notice.type}`} role="status"><span>{notice.text}</span><button aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button></div>}

        <section className="care-section section-wrap" id="care">
          <div className="section-heading"><div><span className="eyebrow">CARE THAT MEETS YOU HERE</span><h2>Your health. Your baby.<br /><em>Our whole-hearted care.</em></h2></div><p>From your first check-up to the day you meet your little one, we're right here beside you.</p></div>
          <div className="care-grid">
            <article className="care-card care-card-blush"><span className="card-number">01</span><span className="care-icon">♡</span><h3>Prenatal check-ups</h3><p>Regular, reassuring visits to support your health and your baby's growth.</p><a href="#book" aria-label="Book prenatal check-up">↗</a></article>
            <article className="care-card care-card-sage"><span className="card-number">02</span><span className="care-icon">✳</span><h3>Maternal guidance</h3><p>Kind answers and practical guidance for every question along the way.</p><a href="#resources" aria-label="Explore maternal guidance">↗</a></article>
            <article className="care-card care-card-yellow"><span className="card-number">03</span><span className="care-icon">⌂</span><h3>Immunization care</h3><p>Recommended vaccines and clear information to help keep you protected.</p><a href="#resources" aria-label="Explore immunization care">↗</a></article>
          </div>
        </section>

        <section className="booking-section" id="book">
          <div className="booking-intro"><span className="eyebrow">A LITTLE TIME FOR YOU</span><h2>Let's make your<br /><em>next visit easy.</em></h2><p>Choose a date and a time that works for you. Our team will take it from there.</p><div className="booking-aside"><span className="aside-icon">♡</span><span>Need help booking?<br /><strong>We're happy to help.</strong></span></div></div>
          <form className="form-card" onSubmit={submitBooking}>
            <div className="form-heading"><div><span className="eyebrow">PRENATAL APPOINTMENT</span><h3>Request a visit</h3></div><span className="form-step">01 <i>/ 01</i></span></div>
            <div className="form-grid">
              <label>First name<input required value={booking.first_name} onChange={update(setBooking, 'first_name')} placeholder="Your first name" /></label>
              <label>Last name<input required value={booking.last_name} onChange={update(setBooking, 'last_name')} placeholder="Your last name" /></label>
              <label>Email address<input required type="email" value={booking.email} onChange={update(setBooking, 'email')} placeholder="you@example.com" /></label>
              <label>Phone number<input required type="tel" value={booking.phone} onChange={update(setBooking, 'phone')} placeholder="09XX XXX XXXX" /></label>
              <label>Type of visit<select value={booking.appointment_type} onChange={update(setBooking, 'appointment_type')}><option>Prenatal Check-up</option><option>Maternal Consultation</option><option>Immunization</option><option>Family Planning</option><option>Other</option></select></label>
              <label>Preferred date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={booking.appointment_date} onChange={update(setBooking, 'appointment_date')} /></label>
              <label className="field-wide">Preferred time<select value={booking.time_slot} onChange={update(setBooking, 'time_slot')}>
                <option value="Morning (8:00 AM - 12:00 PM)" disabled={Boolean(dateSchedule && (dateSchedule.schedule_status !== 'Open' || dateSchedule.morning_slots < 1))}>Morning (8:00 AM - 12:00 PM){dateSchedule ? ` · ${dateSchedule.morning_slots} available` : ''}</option>
                <option value="Afternoon (1:00 PM - 4:00 PM)" disabled={Boolean(dateSchedule && (dateSchedule.schedule_status !== 'Open' || dateSchedule.afternoon_slots < 1))}>Afternoon (1:00 PM - 4:00 PM){dateSchedule ? ` · ${dateSchedule.afternoon_slots} available` : ''}</option>
              </select></label>
              <label className="field-wide">Anything you'd like us to know? <span className="optional">OPTIONAL</span><textarea rows="3" value={booking.notes} onChange={update(setBooking, 'notes')} placeholder="Share a note with our care team" /></label>
            </div>
            <button className="button button-dark submit-button" disabled={busy}>{busy ? 'Sending request…' : 'Request appointment'} <span aria-hidden="true">↗</span></button>
            <p className="form-footnote">Your appointment is pending until confirmed by the clinic.</p>
          </form>
        </section>

        <section className="resources-section section-wrap" id="resources">
          <div className="section-heading"><div><span className="eyebrow">A LITTLE KNOWLEDGE, A LOT OF COMFORT</span><h2>Guidance for your<br /><em>journey ahead.</em></h2></div><p>Helpful, thoughtful information to support you through pregnancy and beyond.</p></div>
          <div className="resource-grid">{resources.length ? resources.map((resource, index) => <article className="resource-card" key={resource.id}><span className="resource-category">{resource.category || 'WELLNESS'} · 0{index + 1}</span><h3>{resource.title}</h3><p>{resource.description}</p><details><summary>Read more <span>↗</span></summary><p>{resource.content}</p></details></article>) : <p className="empty-state">Health guides will appear here soon.</p>}</div>
          {(tips.length > 0 || immunizations.length > 0) && <div className="extra-resources"><div>{tips.length > 0 && <><span className="eyebrow">SMALL STEPS, EVERY DAY</span><h3>Gentle reminders</h3><ul>{tips.map((tip) => <li key={tip.id}><strong>{tip.title}</strong><span>{tip.content}</span></li>)}</ul></>}</div><div>{immunizations.length > 0 && <><span className="eyebrow">STAYING PROTECTED</span><h3>Immunization guide</h3><ul>{immunizations.map((item) => <li key={item.id}><strong>{item.vaccine} <small>{item.recommended_week}</small></strong><span>{item.purpose}</span></li>)}</ul></>}</div></div>}
        </section>

        <section className="account-contact section-wrap">
          <div className="account-panel" id="account"><span className="eyebrow">YOUR CARE, ALL IN ONE PLACE</span><h2>{user ? `Welcome back, ${user.first_name}.` : 'A familiar face makes care feel closer.'}</h2><p>{user ? 'You are signed in and can submit appointment requests.' : 'Create an account to make it easier to request care and stay connected with our clinic.'}</p>
            {!user && <form onSubmit={submitAuth} className="auth-form"><div className="auth-toggle"><button type="button" className={authMode === 'login' ? 'selected' : ''} onClick={() => setAuthMode('login')}>Sign in</button><button type="button" className={authMode === 'signup' ? 'selected' : ''} onClick={() => setAuthMode('signup')}>Create account</button><button type="button" className={authMode === 'admin' ? 'selected' : ''} onClick={() => setAuthMode('admin')}>Clinic staff</button></div>
              {authMode === 'signup' && <div className="form-grid auth-names"><label>First name<input required value={auth.first_name} onChange={update(setAuth, 'first_name')} /></label><label>Last name<input required value={auth.last_name} onChange={update(setAuth, 'last_name')} /></label></div>}
              <label>{authMode === 'admin' ? 'Administrator username' : 'Email address'}<input required type={authMode === 'admin' ? 'text' : 'email'} value={auth.email} onChange={update(setAuth, 'email')} placeholder={authMode === 'admin' ? 'Your clinic username' : 'you@example.com'} /></label><label>Password<input required type="password" minLength="8" value={auth.password} onChange={update(setAuth, 'password')} placeholder="At least 8 characters" /></label><button className="button button-dark" disabled={busy}>{busy ? 'Please wait…' : authMode === 'signup' ? 'Create my account' : authMode === 'admin' ? 'Staff sign in' : 'Sign in'} <span aria-hidden="true">↗</span></button>
            </form>}
          </div>
          <div className="contact-panel" id="contact"><span className="eyebrow">WE'RE HERE TO LISTEN</span><h2>Questions? Let's talk.</h2><p>Send us a message and our clinic team will be in touch.</p><form className="contact-form" onSubmit={submitContact}><label>Your name<input required value={contact.full_name} onChange={update(setContact, 'full_name')} /></label><label>Email address<input required type="email" value={contact.email} onChange={update(setContact, 'email')} /></label><label>Subject<input required value={contact.subject} onChange={update(setContact, 'subject')} /></label><label>Your message<textarea required minLength="10" rows="3" value={contact.message} onChange={update(setContact, 'message')} /></label><button className="button button-outline" disabled={busy}>{busy ? 'Sending…' : 'Send a message'} <span aria-hidden="true">↗</span></button></form></div>
        </section>

        <section className="closing-quote"><span>✳</span><p>Every mother deserves to feel seen, supported, and cared for.</p><small>WITH YOU, EVERY STEP OF THE WAY</small></section>
      </main>
      <footer><a className="brand" href="#home"><span className="brand-mark">✿</span><span><strong>San Isidro</strong><small>RURAL HEALTH UNIT</small></span></a><span>Maternal care, close to home.</span><a href="#home">Back to top ↑</a></footer>
    </>
  );
}

export default App;
