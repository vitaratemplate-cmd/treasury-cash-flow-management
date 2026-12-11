import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, BarChart3, Landmark, LayoutDashboard, LogOut, Search, Send, TrendingUp, Users, Waves } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useT } from '../lib/i18n';
import LanguageSwitcher from './LanguageSwitcher';

const NAV = [
  { to: '/admin', label: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/accounts', label: 'nav.accounts', icon: Landmark },
  { to: '/admin/transactions', label: 'nav.transactions', icon: ArrowLeftRight },
  { to: '/admin/forecast', label: 'nav.forecast', icon: TrendingUp },
  { to: '/admin/payments', label: 'nav.payments', icon: Send },
  { to: '/admin/reports', label: 'nav.reports', icon: BarChart3 },
  { to: '/admin/users', label: 'nav.users', icon: Users, roles: ['admin'] },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { t } = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const items = NAV.filter((n) => !n.roles || n.roles.includes(user?.role));

  useEffect(() => setMenu(false), [location.pathname]);
  useEffect(() => {
    const close = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/admin/transactions${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <div className="min-h-screen bg-paper">
      {/* Slim icon rail (desktop) */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[76px] flex-col items-center border-e border-line bg-primary py-5 md:flex">
        <NavLink to="/admin" className="mb-6 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[#7BE0B5]" title="Reservoir">
          <Waves className="h-6 w-6" />
        </NavLink>
        <nav className="flex flex-1 flex-col items-center gap-1.5">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                clsx('group relative flex h-11 w-11 items-center justify-center rounded-2xl transition', isActive ? 'bg-white text-primary shadow-lg' : 'text-white/60 hover:bg-white/10 hover:text-white')
              }
            >
              <n.icon className="h-5 w-5" />
              <span className="pointer-events-none absolute start-14 z-40 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-lg transition group-hover:opacity-100">
                {t(n.label)}
              </span>
            </NavLink>
          ))}
        </nav>
        <button onClick={() => { logout(); navigate('/admin/login'); }} className="group relative flex h-11 w-11 items-center justify-center rounded-2xl text-white/60 hover:bg-white/10 hover:text-white" title={t('nav.signOut')}>
          <LogOut className="h-5 w-5" />
        </button>
      </aside>

      <div className="md:ps-[76px]">
        {/* Top command bar */}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-paper/85 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-[#7BE0B5]"><Waves className="h-5 w-5" /></div>
          </div>
          <form onSubmit={submit} className="relative max-w-xl flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('nav.searchPlaceholder')} className="input !rounded-full !bg-white/80 !py-2 ps-10" aria-label={t('nav.searchAria')} />
          </form>
          <div className="ms-auto flex items-center gap-2">
          <LanguageSwitcher />
          <div className="relative" ref={menuRef}>
            <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2.5 rounded-full border border-line bg-white py-1.5 ps-1.5 pe-3.5 text-start">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                {(user?.name || '?').split(' ').map((s: string) => s[0]).slice(0, 2).join('')}
              </span>
              <span className="hidden leading-tight sm:block">
                <span className="block text-sm font-semibold">{user?.name}</span>
                <span className="block text-[11px] font-medium uppercase tracking-wider text-ink-mute">{t(`nav.roles.${user?.role}`)}</span>
              </span>
            </button>
            {menu && (
              <div className="card absolute end-0 mt-2 w-56 p-2">
                <p className="truncate px-3 py-2 text-xs text-ink-mute">{user?.email}</p>
                <button onClick={() => { logout(); navigate('/admin/login'); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-coral hover:bg-coral-soft">
                  <LogOut className="h-4 w-4" /> {t('nav.signOut')}
                </button>
              </div>
            )}
          </div>
          </div>
        </header>

        <main className="px-4 pb-28 pt-6 md:px-8 md:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Bottom nav (mobile) */}
      <nav className="fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-2xl bg-primary p-1.5 shadow-2xl md:hidden">
        {items.slice(0, 6).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} aria-label={t(n.label)} className={({ isActive }) => clsx('flex h-11 w-11 items-center justify-center rounded-xl', isActive ? 'bg-white text-primary' : 'text-white/65')}>
            <n.icon className="h-5 w-5" />
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
