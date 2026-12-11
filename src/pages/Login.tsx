import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, ShieldCheck, Sparkles, Waves } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { authService, STAFF_ROLES } from '../services/authService';
import { errorMessage } from '../lib/format';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useT } from '../lib/i18n';

export default function Login() {
  const { t } = useT();
  const { user, login, accept } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as any;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [demo, setDemo] = useState<any[]>([]);

  useEffect(() => {
    authService.demoCredentials().then(setDemo).catch(() => setDemo([]));
  }, []);

  if (user && STAFF_ROLES.includes(user.role)) return <Navigate to="/admin" replace />;

  const submit = async (e?: React.FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    const em = creds?.email ?? email;
    const pw = creds?.password ?? password;
    setBusy(true);
    setError('');
    try {
      const { token, user: u } = await login(em, pw);
      if (!STAFF_ROLES.includes(u.role)) {
        authService.clear();
        setError(t('auth.login.notAllowed'));
        return;
      }
      accept(token, u);
      toast.success(t('auth.login.welcome', { name: u.name.split(' ')[0] }));
      navigate(location.state?.from?.startsWith('/admin') ? location.state.from : '/admin', { replace: true });
    } catch (err) {
      setError(errorMessage(err, t('auth.login.failed')));
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#7BE0B5]/70 focus:bg-white/10 focus:ring-4 focus:ring-[#7BE0B5]/15';
  const roleDot: Record<string, string> = { admin: 'bg-[#7BE0B5]', treasurer: 'bg-[#F6C36B]', viewer: 'bg-[#8FB8FF]' };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#06201F] px-4 py-16 text-white">
      {/* Aurora background */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -start-40 -top-40 h-[560px] w-[560px] animate-drift rounded-full bg-[#1F9D6B]/35 blur-[110px]" />
        <div className="absolute -bottom-52 -end-32 h-[600px] w-[600px] animate-drift rounded-full bg-[#175B58]/70 blur-[120px] [animation-delay:-6s]" />
        <div className="absolute start-1/2 top-1/3 h-[380px] w-[380px] animate-drift rounded-full bg-[#D98A12]/20 blur-[110px] [animation-delay:-11s]" />
        <div className="absolute inset-0 opacity-[0.18] [background-image:radial-gradient(rgba(255,255,255,.55)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      {/* Top bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-5 md:px-10">
        <Link to="/" className="flex items-center gap-2.5 text-base font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#7BE0B5] ring-1 ring-white/15"><Waves className="h-5 w-5" /></span> Reservoir
        </Link>
        <LanguageSwitcher align="end" dark />
      </div>

      {/* Floating product widgets (large screens) */}
      <div aria-hidden className="pointer-events-none hidden xl:block">
        <div className="absolute start-[8%] top-[24%] w-60 animate-float rounded-2xl border border-white/10 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-md">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{t('landing.preview.totalCash')}</p>
          <p className="num mt-1 text-2xl font-semibold" dir="ltr">₹33,74,480</p>
          <svg viewBox="0 0 200 50" className="mt-2 w-full"><path d="M0 38 C 25 30, 40 42, 65 28 S 105 10, 130 22 S 170 8, 200 12" stroke="#7BE0B5" strokeWidth="2.5" fill="none" strokeLinecap="round" /></svg>
        </div>
        <div className="absolute bottom-[20%] end-[7%] w-64 animate-float-slow rounded-2xl border border-[#F6C36B]/25 bg-[#F6C36B]/10 p-4 shadow-2xl backdrop-blur-md">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F6C36B]"><Sparkles className="h-3.5 w-3.5" /> {t('common.ai')}</p>
          <p className="mt-1.5 text-sm font-medium leading-snug text-white/90">{t('landing.preview.alert')}</p>
        </div>
        <div className="absolute end-[10%] top-[20%] flex animate-float-slow items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.07] py-2 pe-4 ps-2 shadow-xl backdrop-blur-md [animation-delay:-3s]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1F9D6B]/30 text-[#7BE0B5]"><ShieldCheck className="h-4 w-4" /></span>
          <span className="text-xs font-semibold text-white/80">{t('landing.features.approvals.title')}</span>
        </div>
      </div>

      {/* Sign-in card */}
      <div className="relative z-10 w-full max-w-[420px] animate-rise">
        <div className="rounded-[28px] border border-white/12 bg-white/[0.06] p-7 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] ring-1 ring-inset ring-white/5 backdrop-blur-xl sm:p-9">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[#F6C36B]/10 px-3 py-1 text-xs font-semibold text-[#F6C36B]"><Sparkles className="h-3.5 w-3.5" /> {t('auth.login.aiBadge')}</p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">{t('auth.login.title')}</h1>
          <p className="mt-1.5 text-sm text-white/60">{t('auth.login.subtitle')}</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/55">{t('auth.login.email')}</span>
              <input className={field} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.login.emailPlaceholder')} /></label>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/55">{t('auth.login.password')}</span>
              <input className={field} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></label>
            {error && <p role="alert" className="rounded-xl border border-coral/30 bg-coral/15 px-3.5 py-2.5 text-sm font-medium text-[#FFB4A6]">{error}</p>}
            <button disabled={busy} className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7BE0B5] to-[#3FB68B] px-4 py-3 text-sm font-bold text-[#06201F] shadow-lg shadow-[#1F9D6B]/30 transition hover:brightness-110 disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{t('auth.login.submit')} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" /></>}
            </button>
          </form>

          {demo.length > 0 && (
            <div className="mt-7">
              <div className="mb-3 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-white/40"><span className="h-px flex-1 bg-white/10" />{t('auth.login.demo')}<span className="h-px flex-1 bg-white/10" /></div>
              <div className="space-y-2">
                {demo.map((d) => (
                  <button key={d.role} type="button" disabled={busy} onClick={() => { setEmail(d.email); setPassword(d.password); submit(undefined, { email: d.email, password: d.password }); }}
                    className="group flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-start transition hover:border-[#7BE0B5]/50 hover:bg-white/10 disabled:opacity-60">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${roleDot[d.role] || 'bg-white/50'}`} />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold capitalize">{d.role}</span><span className="block truncate text-xs text-white/50">{d.description}</span></span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-white/30 transition group-hover:text-[#7BE0B5] rtl:-scale-x-100" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
