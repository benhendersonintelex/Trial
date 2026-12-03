import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { Notice } from '../components/ui.jsx';

export default function Login() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const { error: err } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    if (err) setError(err.message);
    else setSent(true);
  };

  return (
    <div className="login">
      <h1>Trial Tracker</h1>
      {sent ? (
        <Notice kind="info">Check your email for a sign-in link. You can close this tab after you click it.</Notice>
      ) : (
        <form onSubmit={submit} className="stack">
          <label>
            Work email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button type="submit">Send sign-in link</button>
        </form>
      )}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
