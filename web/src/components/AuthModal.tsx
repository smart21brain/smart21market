import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react';
import { Modal, Spinner } from './ui';
import { useApp } from '@/state/AppState';
import { errMsg } from '@/lib/api';

export default function AuthModal({ open, onClose, initial = 'login' }: { open: boolean; onClose: () => void; initial?: 'login' | 'register' }) {
  const { login, register, toast } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>(initial);
  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const u = mode === 'login' ? await login(f.email, f.password) : await register({ full_name: f.full_name, email: f.email, password: f.password, phone: f.phone || undefined });
      toast(mode === 'login' ? `Welcome back, ${u.full_name.split(' ')[0]}` : 'Account created. Welcome to SMART21MARKET!');
      onClose();
      if (u.role === 'admin' && mode === 'login') nav('/admin'); else if (u.role === 'seller' && mode === 'login') nav('/seller');
    } catch (e2) { setErr(errMsg(e2)); }
    setBusy(false);
  };

  const field = (icon: React.ReactNode, el: React.ReactNode) => <div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40">{icon}</span>{el}</div>;

  return (
    <Modal open={open} onClose={onClose} title={mode === 'login' ? 'Welcome back' : 'Create your account'}>
      <form onSubmit={submit} className="space-y-3" noValidate={false}>
        {mode === 'register' && field(<UserRound size={16} />, <input className="input !pl-10" placeholder="Full name" autoComplete="name" required minLength={2} value={f.full_name} onChange={set('full_name')} />)}
        {field(<Mail size={16} />, <input className="input !pl-10" type="email" placeholder="Email address" autoComplete="email" required value={f.email} onChange={set('email')} />)}
        {mode === 'register' && field(<Phone size={16} />, <input className="input !pl-10" type="tel" placeholder="Phone (optional) e.g. +255 7XX XXX XXX" autoComplete="tel" value={f.phone} onChange={set('phone')} />)}
        {field(<Lock size={16} />, <>
          <input className="input !pl-10 !pr-11" type={show ? 'text' : 'password'} placeholder="Password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : 1} value={f.password} onChange={set('password')} />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></>)}
        {mode === 'register' && <p className="text-xs text-white/45">At least 8 characters, with a letter and a number.</p>}
        {err && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
        <button disabled={busy} className="btn-teal w-full !py-3">{busy ? <Spinner /> : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="text-center text-sm text-white/55">
          {mode === 'login' ? <>New here? <button type="button" onClick={() => { setMode('register'); setErr(''); }} className="font-semibold text-teal-300 hover:underline">Create an account</button></>
            : <>Already have an account? <button type="button" onClick={() => { setMode('login'); setErr(''); }} className="font-semibold text-teal-300 hover:underline">Sign in</button></>}
        </p>
        <p className="text-center text-xs text-white/40">Want to sell? <a href="/sell" onClick={(e) => { e.preventDefault(); onClose(); nav('/sell'); }} className="text-teal-300 hover:underline">Open a seller store</a></p>
      </form>
    </Modal>
  );
}
