import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { treasuryService } from '../services/treasuryService';
import { ErrorState, Field, Modal, PageHeader, Spinner } from '../components/ui';
import { useT } from '../lib/i18n';
import { errorMessage, longDate } from '../lib/format';

const roles = [{ id: 'admin' }, { id: 'treasurer' }, { id: 'viewer' }];

export default function UsersPage() {
  const { t } = useT();
  const { user: me } = useAuth();
  const [items, setItems] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setItems((await treasuryService.users()).items);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const patch = async (u: any, body: any) => {
    try {
      await treasuryService.updateUser(u.id, body);
      toast.success(t('users.toast.updated'));
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await treasuryService.createUser(edit);
      toast.success(t('users.toast.created'));
      setEdit(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!items) return <Spinner />;

  return (
    <div className="animate-rise">
      <PageHeader title={t('users.title')} subtitle={t('users.subtitle')} actions={<button className="btn-primary" onClick={() => setEdit({ name: '', email: '', password: '', role: 'viewer' })}><Plus className="h-4 w-4" /> {t('users.addUser')}</button>} />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b border-line bg-paper/60 text-start text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-3">{t('users.cols.name')}</th><th className="px-3 py-3">{t('users.cols.role')}</th><th className="px-3 py-3">{t('users.cols.joined')}</th><th className="px-5 py-3 text-end">{t('users.cols.active')}</th></tr></thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id} className="border-b border-line/70 last:border-0">
                <td className="px-5 py-3"><p className="font-semibold">{u.name}{u.id === me?.id && <span className="chip ms-2 bg-primary-50 text-primary">{t('users.you')}</span>}{u.isDemo && <span className="chip ms-2 bg-amber-soft text-amber">{t('users.demo')}</span>}</p><p className="text-xs text-ink-mute">{u.email}</p></td>
                <td className="px-3 py-3"><select className="input !w-auto !py-1.5" value={u.role} disabled={u.id === me?.id} onChange={(e) => patch(u, { role: e.target.value })} aria-label={t('users.roleFor', { name: u.name })}>{roles.map((r) => <option key={r.id} value={r.id}>{t('nav.roles.' + r.id)}</option>)}</select></td>
                <td className="px-3 py-3 text-ink-soft">{longDate(u.createdAt)}</td>
                <td className="px-5 py-3 text-end"><button role="switch" aria-checked={u.isActive} disabled={u.id === me?.id} aria-label={t('users.activeFor', { name: u.name })} onClick={() => patch(u, { isActive: !u.isActive })} className={`relative h-6 w-11 rounded-full transition disabled:opacity-40 ${u.isActive ? 'bg-mint' : 'bg-line'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${u.isActive ? 'start-[22px]' : 'start-0.5'}`} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={t('users.addTitle')}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Field label={t('users.form.fullName')}><input className="input" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={t('users.form.email')}><input className="input" type="email" required value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label={t('users.form.password')} hint={t('users.form.passwordHint')}><input className="input" type="password" minLength={8} required value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} autoComplete="new-password" /></Field>
            <Field label={t('users.form.role')} hint={t('users.roleHints.' + edit.role)}><select className="input" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{t('nav.roles.' + r.id)}</option>)}</select></Field>
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t('users.form.cancel')}</button><button className="btn-primary" disabled={saving}>{saving ? t('users.form.saving') : t('users.form.create')}</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
