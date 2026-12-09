import { useState } from 'react';
import api from './api/axios';
import { auth } from './api/auth';
import { toast } from './toast';

const EMPTY_FORM = { name: '', email: '', password: '', otp: '', new_password: '' };

export default function AuthView({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');

  const updateField = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  function changeMode(next) {
    setMode(next);
    setInfo('');
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setInfo('');
    try {
      if (mode === 'login') {
        const res = await api.post('auth/login', {
          email: form.email,
          password: form.password,
        });
        auth.save(res.data.data);
        onLogin(res.data.data);
        return;
      }

      if (mode === 'register') {
        await api.post('auth/register', {
          name: form.name,
          email: form.email,
          password: form.password,
        });
        setInfo(
          'Kode OTP sudah dibuat. Ambil dari Redis atau log server, lalu masukkan di bawah.',
        );
        setMode('verify');
        return;
      }

      if (mode === 'verify') {
        await api.post('auth/register/verify', {
          email: form.email,
          otp: form.otp,
        });
        const res = await api.post('auth/login', {
          email: form.email,
          password: form.password,
        });
        auth.save(res.data.data);
        onLogin(res.data.data);
        return;
      }

      if (mode === 'forgot') {
        await api.post('auth/forget-password', { email: form.email });
        setInfo('Kode OTP untuk reset sudah dibuat. Masukkan OTP dan password baru.');
        setMode('reset');
        return;
      }

      if (mode === 'reset') {
        await api.post('auth/reset-password', {
          email: form.email,
          otp: form.otp,
          new_password: form.new_password,
        });
        setInfo('Password berhasil diganti. Silakan masuk.');
        setForm((prev) => ({ ...prev, password: '', otp: '', new_password: '' }));
        setMode('login');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  const title = {
    login: 'Masuk',
    register: 'Daftar',
    verify: 'Verifikasi OTP',
    forgot: 'Lupa password',
    reset: 'Reset password',
  }[mode];

  return (
    <div className="app">
      <header className="top">
        <h1>Fantasia</h1>
        <span className="hint">roleplay chat</span>
      </header>

      <div className="auth-wrap">
        <h2>{title}</h2>
        {info ? <p className="hint">{info}</p> : null}

        <form className="form" onSubmit={submit}>
          {mode === 'register' ? (
            <label className="field">
              <span>Nama tampilan</span>
              <input value={form.name} onChange={updateField('name')} autoComplete="nickname" />
            </label>
          ) : null}

          {['login', 'register', 'forgot'].includes(mode) ? (
            <label className="field">
              <span>Email</span>
              <input value={form.email} onChange={updateField('email')} type="email" autoComplete="email" />
            </label>
          ) : null}

          {['login', 'register'].includes(mode) ? (
            <label className="field">
              <span>Password <small>min 8 karakter, ada angka</small></span>
              <input
                value={form.password}
                onChange={updateField('password')}
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </label>
          ) : null}

          {['verify', 'reset'].includes(mode) ? (
            <label className="field">
              <span>Kode OTP <small>6 angka</small></span>
              <input value={form.otp} onChange={updateField('otp')} inputMode="numeric" maxLength={6} />
            </label>
          ) : null}

          {mode === 'reset' ? (
            <label className="field">
              <span>Password baru <small>min 8 karakter, ada angka</small></span>
              <input
                value={form.new_password}
                onChange={updateField('new_password')}
                type="password"
                autoComplete="new-password"
              />
            </label>
          ) : null}

          <button className="send" type="submit" disabled={busy}>
            {busy ? 'Memproses…' : title}
          </button>
        </form>

        <div className="auth-switch">
          {mode === 'login' ? (
            <>
              <button className="ghost" type="button" onClick={() => changeMode('register')}>
                Belum punya akun? Daftar
              </button>
              <button className="ghost" type="button" onClick={() => changeMode('forgot')}>
                Lupa password
              </button>
            </>
          ) : (
            <button className="ghost" type="button" onClick={() => changeMode('login')}>
              Sudah punya akun? Masuk
            </button>
          )}
          {['verify'].includes(mode) ? (
            <button className="ghost" type="button" onClick={() => changeMode('register')}>
              Kirim ulang / ganti email
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}