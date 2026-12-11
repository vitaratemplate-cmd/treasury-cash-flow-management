import { useCallback, useEffect, useState } from 'react';
import { Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { treasuryService } from '../services/treasuryService';
import { EmptyState, ErrorState, Field, Modal, PageHeader, Spinner, StatusChip } from '../components/ui';
import { useT } from '../lib/i18n';
import { errorMessage, inr } from '../lib/format';

const blank = { name: '', bankName: '', accountNumber: '', type: 'current', openingBalance: '0', status: 'active', color: '#175B58' };
const swatches = ['#175B58', '#1F9D6B', '#D98A12', '#7A5BD0', '#E0553F', '#2F6F9F'];

export default function Accounts() {
  const { t } = useT();
  const { can } = useAuth();
  const canEdit = can('admin', 'treasurer');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await treasuryService.accounts());
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...edit, openingBalance: Number(edit.openingBalance) || 0 };
      if (edit._id) await treasuryService.updateAccount(edit._id, body);
      else await treasuryService.createAccount(body);
      toast.success(edit._id ? t('accounts.updated') : t('accounts.added'));
      setEdit(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a: any) => {
    if (!window.confirm(t('accounts.confirmDelete', { name: a.name }))) return;
    try {
      await treasuryService.deleteAccount(a._id);
      toast.success(t('accounts.deleted'));
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <Spinner />;

  return (
    <div className="animate-rise">
      <PageHeader
        title={t('accounts.title')}
        subtitle={t('accounts.subtitle', { count: data.items.length, total: inr(data.totalBalance) })}
        actions={canEdit && <button className="btn-primary" onClick={() => setEdit({ ...blank })}><Plus className="h-4 w-4" /> {t('accounts.add')}</button>}
      />
      {data.items.length === 0 ? (
        <div className="card"><EmptyState title={t('accounts.emptyTitle')} hint={t('accounts.emptyHint')} /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.items.map((a: any) => (
            <div key={a._id} className="card overflow-hidden">
              <div className="h-1.5" style={{ background: a.color }} />
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: a.color }}><Landmark className="h-5 w-5" /></span>
                    <div><p className="font-bold leading-tight">{a.name}</p><p className="text-xs text-ink-mute">{a.bankName} · {a.accountNumber}</p></div>
                  </div>
                  <StatusChip status={a.status} />
                </div>
                <p className="label mt-5">{t('accounts.currentBalance')}</p>
                <p className={`num text-3xl font-semibold ${a.balance < 0 ? 'text-coral' : ''}`}>{inr(a.balance)}</p>
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
                  <div><p className="text-ink-mute">{t('accounts.opening')}</p><p className="num font-medium">{inr(a.openingBalance)}</p></div>
                  <div><p className="text-ink-mute">{t('accounts.in')}</p><p className="num font-medium text-mint">{inr(a.inflow)}</p></div>
                  <div><p className="text-ink-mute">{t('accounts.out')}</p><p className="num font-medium text-coral">{inr(a.outflow)}</p></div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="chip bg-paper capitalize text-ink-soft">{t(`accounts.types.${a.type}`)} · {a.currency}</span>
                  {canEdit && (
                    <span className="flex gap-1">
                      <button className="rounded-lg p-2 text-ink-soft hover:bg-paper" aria-label={t('accounts.editAria', { name: a.name })} onClick={() => setEdit({ ...a, openingBalance: String(a.openingBalance) })}><Pencil className="h-4 w-4" /></button>
                      <button className="rounded-lg p-2 text-coral hover:bg-coral-soft" aria-label={t('accounts.deleteAria', { name: a.name })} onClick={() => remove(a)}><Trash2 className="h-4 w-4" /></button>
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? t('accounts.modal.editTitle') : t('accounts.modal.addTitle')}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Field label={t('accounts.form.name')}><input className="input" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={t('accounts.form.namePlaceholder')} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('accounts.form.bank')}><input className="input" required value={edit.bankName} onChange={(e) => setEdit({ ...edit, bankName: e.target.value })} /></Field>
              <Field label={t('accounts.form.number')}><input className="input" required value={edit.accountNumber} onChange={(e) => setEdit({ ...edit, accountNumber: e.target.value })} placeholder={t('accounts.form.numberPlaceholder')} /></Field>
              <Field label={t('accounts.form.type')}><select className="input" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>{['current', 'savings', 'credit', 'wallet'].map((ty) => <option key={ty} value={ty}>{t(`accounts.types.${ty}`)}</option>)}</select></Field>
              <Field label={t('accounts.form.status')}><select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{['active', 'dormant', 'closed'].map((st) => <option key={st} value={st}>{t(`common.status.${st}`)}</option>)}</select></Field>
            </div>
            <Field label={t('accounts.form.opening')} hint={t('accounts.form.openingHint')}><input className="input num" type="number" step="0.01" value={edit.openingBalance} onChange={(e) => setEdit({ ...edit, openingBalance: e.target.value })} /></Field>
            <Field label={t('accounts.form.colour')}><div className="flex gap-2">{swatches.map((c) => <button type="button" key={c} aria-label={c} onClick={() => setEdit({ ...edit, color: c })} className={`h-8 w-8 rounded-full ring-offset-2 ${edit.color === c ? 'ring-2 ring-ink' : ''}`} style={{ background: c }} />)}</div></Field>
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t('common.cancel')}</button><button className="btn-primary" disabled={saving}>{saving ? t('accounts.form.saving') : t('accounts.form.save')}</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
