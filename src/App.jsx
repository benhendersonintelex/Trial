import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { supabase, isConfigured } from './lib/supabase.js';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import TrialList from './pages/TrialList.jsx';
import TrialForm from './pages/TrialForm.jsx';
import TrialDetail from './pages/TrialDetail.jsx';
import { Notice } from './components/ui.jsx';

export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    if (!isConfigured) {
      setReady(true);
      return undefined;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      return;
    }
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        if (error) setProfileError(`No profile found for this account (${error.message}). Check the signup trigger in the database.`);
        else setProfile(data);
      });
  }, [session]);

  if (!isConfigured) {
    return (
      <div className="page">
        <Notice>
          Supabase is not configured. Copy .env.example to .env.local, set both values, then restart the dev server.
        </Notice>
      </div>
    );
  }
  if (!ready) return <div className="page">Loading…</div>;
  if (!session) return <Login />;
  if (profileError) return <div className="page"><Notice>{profileError}</Notice></div>;
  if (!profile) return <div className="page">Loading your profile…</div>;

  const canEdit = ['admin', 'manager', 'psc'].includes(profile.role);

  return (
    <div className="shell">
      <header className="topbar">
        <strong>Trial Tracker</strong>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/trials">Trials</NavLink>
          {canEdit && <NavLink to="/trials/new">New trial</NavLink>}
        </nav>
        <div className="who">
          <span>{profile.full_name || profile.email} · {profile.role}</span>
          <button type="button" className="secondary" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/trials" element={<TrialList profile={profile} />} />
          <Route path="/trials/new" element={canEdit ? <TrialForm profile={profile} /> : <Navigate to="/trials" replace />} />
          <Route path="/trials/:id/edit" element={canEdit ? <TrialForm profile={profile} /> : <Navigate to="/trials" replace />} />
          <Route path="/trials/:id" element={<TrialDetail profile={profile} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
