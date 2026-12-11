import LanguageSwitcher from '../components/LanguageSwitcher';
import { Link } from 'react-router-dom';
import { useT } from '../lib/i18n';
import { BarChart3, BellRing, Landmark, LayoutDashboard, Send, TrendingUp, UserCog, ArrowLeftRight, Check, CalendarClock, LineChart, ScanSearch, ShieldCheck, Sparkles, Tags, Waves, LogIn } from 'lucide-react';

const moduleIcons = [LayoutDashboard, Landmark, ArrowLeftRight, TrendingUp, Send, BarChart3, UserCog];
const features = [
  { icon: Tags, key: 'categorise' },
  { icon: LineChart, key: 'forecast' },
  { icon: BellRing, key: 'alerts' },
  { icon: ScanSearch, key: 'unusual' },
  { icon: ShieldCheck, key: 'approvals' },
  { icon: CalendarClock, key: 'workspace' },
];

export default function Landing() {
  const { t, tl } = useT();
  return (
    <div className="min-h-screen bg-paper">
      <div className="sticky top-0 z-30 border-b border-line/60 bg-paper/80 backdrop-blur"><header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2.5 text-lg font-bold"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-[#7BE0B5]"><Waves className="h-5 w-5" /></span>Reservoir</div>
        <div className="flex items-center gap-4"><a href="#features" className="text-sm font-semibold text-ink-soft hover:text-ink">{t('landing.nav.features')}</a><LanguageSwitcher /><Link to="/admin/login" className="btn-primary !px-4 !py-2"><LogIn className="h-4 w-4 rtl:-scale-x-100" />{t('landing.nav.login')}</Link></div>
      </header></div>

      <div className="relative overflow-hidden"><div aria-hidden className="pointer-events-none absolute -top-32 end-0 h-[420px] w-[420px] rounded-full bg-mint/15 blur-3xl" /><div aria-hidden className="pointer-events-none absolute top-40 -start-24 h-72 w-72 rounded-full bg-amber/10 blur-3xl" />
      <section className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-14 lg:grid-cols-[1.1fr_1fr]">
        <div className="animate-rise">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber"><Sparkles className="h-3.5 w-3.5" /> {t('landing.badge')}</p>
          <h1 className="mt-5 text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl">{t('landing.title1')}<br /><span className="text-primary-light">{t('landing.title2')}</span></h1>
          <p className="mt-5 max-w-lg text-lg text-ink-soft">{t('landing.lead')}</p>
          <p className="mt-8 text-sm text-ink-mute">{t('landing.invite')}</p>
        </div>
        <div className="relative">
          <div className="card overflow-hidden p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-mute">{t('landing.preview.totalCash')}</p>
                <p className="num mt-1 text-3xl font-semibold" dir="ltr">₹33,74,480</p>
              </div>
              <span className="chip bg-mint-soft text-mint" dir="ltr">+₹8.5L <span className="font-medium">{t('landing.preview.up')}</span></span>
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-mute">{t('landing.preview.outlook')}</p>
            <svg viewBox="0 0 400 170" className="mt-1 w-full" aria-hidden>
              <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1F9D6B" stopOpacity=".35" /><stop offset="1" stopColor="#1F9D6B" stopOpacity="0" /></linearGradient></defs>
              <path d="M0 105 C 50 80, 80 125, 130 90 S 210 45, 260 75 S 340 35, 400 48 V170 H0Z" fill="url(#g)" />
              <path d="M0 105 C 50 80, 80 125, 130 90 S 210 45, 260 75 S 340 35, 400 48" stroke="#0E3B3A" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M260 75 S 330 105, 400 132" stroke="#E0553F" strokeWidth="3" strokeDasharray="6 6" fill="none" strokeLinecap="round" />
              <line x1="0" x2="400" y1="124" y2="124" stroke="#D98A12" strokeDasharray="3 5" />
              <circle cx="330" cy="118" r="5" fill="#E0553F" />
            </svg>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {[['inflow', '₹7.56L', 'text-mint'], ['outflow', '₹7.70L', 'text-coral'], ['lowest', '₹10.9L', 'text-ink']].map(([k, v, c]) => (
                <div key={k} className="rounded-xl bg-paper p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">{t(`landing.preview.${k}`)}</p><p className={`num mt-1 text-sm font-semibold ${c}`} dir="ltr">{v}</p></div>
              ))}
            </div>
          </div>
          <div className="absolute -bottom-5 -start-4 flex items-center gap-2 rounded-2xl bg-amber px-4 py-2.5 text-sm font-semibold text-white shadow-xl"><BellRing className="h-4 w-4" /> {t('landing.flag')}</div>
        </div>
      </section></div>

      <section id="features" className="mx-auto max-w-6xl px-6 pb-24">
        <h2 className="text-3xl font-bold tracking-tight">{t('landing.featuresTitle')}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.key} className="card p-6 transition hover:-translate-y-0.5">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary"><f.icon className="h-5 w-5" /></div>
              <h3 className="font-bold">{t(`landing.features.${f.key}.title`)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{t(`landing.features.${f.key}.text`)}</p>
            </div>
          ))}
        </div>
      </section>


      <section className="border-y border-line bg-white/60">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="text-3xl font-bold tracking-tight">{t('landing.modules.title')}</h2>
          <p className="mt-2 max-w-2xl text-ink-soft">{t('landing.modules.lead')}</p>
          <div className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {tl('landing.modules.items').map((m: any, i: number) => {
              const Icon = moduleIcons[i] || LayoutDashboard;
              return (
                <div key={i} className="flex gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-[#7BE0B5]"><Icon className="h-5 w-5" /></span>
                  <div><h3 className="font-bold">{m.title}</h3><p className="mt-1 text-sm leading-relaxed text-ink-soft">{m.text}</p></div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="text-3xl font-bold tracking-tight">{t('landing.uses.title')}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {tl('landing.uses.items').map((u: any, i: number) => (
            <div key={i} className="flex gap-4 rounded-2xl border border-line bg-white p-6 shadow-card">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mint-soft text-mint"><Check className="h-4 w-4" /></span>
              <div><h3 className="font-bold">{u.title}</h3><p className="mt-1 text-sm leading-relaxed text-ink-soft">{u.text}</p></div>
            </div>
          ))}
        </div>
        <h3 className="mt-14 text-xl font-bold tracking-tight">{t('landing.roles.title')}</h3>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {tl('landing.roles.items').map((r: any, i: number) => (
            <div key={i} className="rounded-2xl bg-primary p-6 text-white">
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${['bg-[#7BE0B5]', 'bg-[#F6C36B]', 'bg-[#8FB8FF]'][i]}`} />
              <p className="mt-3 font-bold">{r.name}</p><p className="mt-1 text-sm leading-relaxed text-white/70">{r.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-white/60">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-6 py-10 md:grid-cols-4">
          {['weeks', 'early', 'learn', 'roles'].map((k) => (
            <div key={k}><p className="text-2xl font-bold tracking-tight text-primary md:text-3xl">{t(`landing.stats.${k}.value`)}</p><p className="mt-1 text-sm text-ink-soft">{t(`landing.stats.${k}.label`)}</p></div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight">{t('landing.how.title')}</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {tl('landing.how.steps').map((st: any, i: number) => (
            <li key={i} className="relative rounded-2xl border border-line bg-white p-6 shadow-card">
              <span className="num flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{i + 1}</span>
              <h3 className="mt-4 font-bold">{st.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{st.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="relative overflow-hidden rounded-3xl bg-primary px-8 py-14 text-center text-white md:px-16">
          <div aria-hidden className="pointer-events-none absolute -top-24 start-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-mint/30 blur-3xl" />
          <h2 className="relative text-3xl font-bold tracking-tight md:text-4xl">{t('landing.cta.title')}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-white/75">{t('landing.cta.text')}</p>
          <Link to="/admin/login" className="btn relative mt-7 bg-white !px-6 text-primary hover:bg-primary-50"><LogIn className="h-4 w-4 rtl:-scale-x-100" />{t('landing.nav.login')}</Link>
        </div>
      </section>
      <footer className="border-t border-line py-8 text-center text-sm text-ink-mute">{t('landing.footer')}</footer>
    </div>
  );
}
