import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, FileUp, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { treasuryService } from '../services/treasuryService';
import { AiBadge, Amount, CategoryChip, EmptyState, ErrorState, Field, Modal, PageHeader, Spinner } from '../components/ui';
import { errorMessage, inr, isoDay, shortDate } from '../lib/format';
import { useT } from '../lib/i18n';

// Puts a bold, React-escaped value where the translated sentence has the marker (no HTML injection).
const MARK = '\u0001';
const richBold = (text: string, value: string) => text.split(MARK).flatMap((part, i) => (i === 0 ? [part] : [<b key={i}>{value}</b>, part]));

const blank = () => ({ account: '', date: isoDay(new Date()), description: '', payee: '', amount: '', type: 'outflow', category: '' });

export default function Transactions() {
  const { t } = useT();
  const { can } = useAuth();
  const canEdit = can('admin', 'treasurer');
  const [params, setParams] = useSearchParams();
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState(params.get('q') || '');
  const [f, setF] = useState({ account: '', category: '', type: '', from: '', to: '' });
  const [edit, setEdit] = useState<any>(null);
  const [suggestion, setSuggestion] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => setQ(params.get('q') || ''), [params]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query: any = { page, limit: 15 };
      if (q) query.q = q;
      Object.entries(f).forEach(([k, v]) => v && (query[k] = v));
      setData(await treasuryService.transactions(query));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [page, q, f]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    treasuryService.accounts().then((r) => setAccounts(r.items)).catch(() => {});
    treasuryService.categories().then((r) => setCategories(r.items)).catch(() => {});
  }, []);

  const setFilter = (k: string, v: string) => {
    setPage(1);
    setF({ ...f, [k]: v });
  };

  const suggest = async (form: any) => {
    if (!form.description || form.category) return setSuggestion(null);
    try {
      const s = await treasuryService.suggestCategory({ description: form.description, payee: form.payee, type: form.type });
      setSuggestion(s);
    } catch {
      setSuggestion(null);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...edit, amount: Number(edit.amount), category: edit.category || undefined };
      if (edit._id) await treasuryService.updateTransaction(edit._id, body);
      else await treasuryService.createTransaction(body);
      toast.success(edit._id ? t('transactions.updated') : t('transactions.added'));
      setEdit(null);
      setSuggestion(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const recategorise = async (tx: any, categoryId: string) => {
    try {
      await treasuryService.updateTransaction(tx._id, { category: categoryId });
      toast.success(t('transactions.recategorised'));
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const remove = async (tx: any) => {
    if (!window.confirm(t('transactions.confirmDelete'))) return;
    try {
      await treasuryService.deleteTransaction(tx._id);
      toast.success(t('transactions.deleted'));
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const openEdit = (tx: any) =>
    setEdit({ _id: tx._id, account: tx.account?._id, date: isoDay(tx.date), description: tx.description, payee: tx.payee, amount: String(tx.amount), type: tx.type, category: tx.category?._id || '' });

  const totals = data?.totals || { inflow: 0, outflow: 0, net: 0 };
  const pg = data?.pagination;

  return (
    <div className="animate-rise">
      <PageHeader
        title={t('transactions.title')}
        subtitle={t('transactions.subtitle')}
        actions={canEdit && (
          <>
            <button className="btn-ghost" onClick={() => setImportOpen(true)}><FileUp className="h-4 w-4" /> {t('transactions.importCsv')}</button>
            <button className="btn-primary" onClick={() => { setEdit(blank()); setSuggestion(null); }}><Plus className="h-4 w-4" /> {t('transactions.add')}</button>
          </>
        )}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="card p-4"><p className="label">{t('transactions.inflowFiltered')}</p><p className="num text-xl font-semibold text-mint">{inr(totals.inflow)}</p></div>
        <div className="card p-4"><p className="label">{t('transactions.outflowFiltered')}</p><p className="num text-xl font-semibold text-coral">{inr(totals.outflow)}</p></div>
        <div className="card p-4"><p className="label">{t('transactions.net')}</p><p className="num text-xl font-semibold">{totals.net < 0 ? '−' : ''}{inr(Math.abs(totals.net))}</p></div>
      </div>

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-6">
        <div className="relative xl:col-span-2">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" />
          <input className="input ps-9" placeholder={t('transactions.searchPlaceholder')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); if (!e.target.value) setParams({}); }} aria-label={t('transactions.search')} />
        </div>
        <select className="input" value={f.account} onChange={(e) => setFilter('account', e.target.value)} aria-label={t('transactions.account')}><option value="">{t('transactions.allAccounts')}</option>{accounts.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select>
        <select className="input" value={f.category} onChange={(e) => setFilter('category', e.target.value)} aria-label={t('transactions.category')}><option value="">{t('transactions.allCategories')}</option>{categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
        <select className="input" value={f.type} onChange={(e) => setFilter('type', e.target.value)} aria-label={t('transactions.type')}><option value="">{t('transactions.allTypes')}</option><option value="inflow">{t('transactions.inflow')}</option><option value="outflow">{t('transactions.outflow')}</option></select>
        <div className="flex gap-2 sm:col-span-2 xl:col-span-1"><input type="date" className="input min-w-0" value={f.from} onChange={(e) => setFilter('from', e.target.value)} aria-label={t('transactions.fromDate')} /><input type="date" className="input min-w-0" value={f.to} onChange={(e) => setFilter('to', e.target.value)} aria-label={t('transactions.toDate')} /></div>
      </div>

      <div className="card overflow-hidden">
        {error ? <ErrorState message={error} onRetry={load} /> : loading && !data ? <Spinner /> : data.items.length === 0 ? (
          <EmptyState title={t('transactions.emptyTitle')} hint={t('transactions.emptyHint')} />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead><tr className="border-b border-line bg-paper/60 text-start text-xs uppercase tracking-wider text-ink-soft">
                <th className="px-5 py-3">{t('transactions.colDate')}</th><th className="px-3 py-3">{t('transactions.colDescription')}</th><th className="px-3 py-3">{t('transactions.colAccount')}</th><th className="px-3 py-3">{t('transactions.colCategory')}</th><th className="px-3 py-3 text-end">{t('transactions.colAmount')}</th>{canEdit && <th className="w-24 px-3 py-3" />}
              </tr></thead>
              <tbody className={loading ? 'opacity-50' : ''}>
                {data.items.map((tx: any) => (
                  <tr key={tx._id} className="border-b border-line/70 last:border-0 hover:bg-paper/50">
                    <td className="whitespace-nowrap px-5 py-3 text-ink-soft">{shortDate(tx.date)}</td>
                    <td className="px-3 py-3"><p className="font-medium">{tx.description}</p>{tx.payee && <p className="text-xs text-ink-mute">{tx.payee}</p>}</td>
                    <td className="px-3 py-3 text-ink-soft">{tx.account?.name}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        {canEdit ? (
                          <select className="rounded-lg border border-transparent bg-transparent py-1 pe-6 text-sm font-medium hover:border-line focus:border-primary focus:outline-none" value={tx.category?._id || ''} onChange={(e) => recategorise(tx, e.target.value)} aria-label={t('transactions.changeCategory')}>
                            {!tx.category && <option value="">{t('common.uncategorised')}</option>}
                            {categories.filter((c) => c.type === tx.type).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                          </select>
                        ) : <CategoryChip category={tx.category} />}
                        {tx.categorySource !== 'manual' && <AiBadge confidence={tx.aiConfidence} title={tx.categorySource === 'rule' ? t('transactions.aiRule') : t('transactions.aiSuggested')} />}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-end"><Amount value={tx.amount} type={tx.type} /></td>
                    {canEdit && <td className="px-3 py-3"><span className="flex justify-end gap-1">
                      <button className="rounded-lg p-1.5 text-ink-soft hover:bg-paper" aria-label={t('transactions.edit')} onClick={() => openEdit(tx)}><Pencil className="h-4 w-4" /></button>
                      {!tx.payment && <button className="rounded-lg p-1.5 text-coral hover:bg-coral-soft" aria-label={t('transactions.delete')} onClick={() => remove(tx)}><Trash2 className="h-4 w-4" /></button>}
                    </span></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pg && pg.total > 0 && (
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm text-ink-soft">
            <span>{t('transactions.pageSummary', { count: pg.total, page: pg.page, pages: pg.pages })}</span>
            <span className="flex gap-1">
              <button className="btn-ghost !px-2.5 !py-1.5" disabled={pg.page <= 1} onClick={() => setPage(page - 1)} aria-label={t('transactions.prevPage')}><ChevronLeft className="h-4 w-4 rtl:-scale-x-100" /></button>
              <button className="btn-ghost !px-2.5 !py-1.5" disabled={pg.page >= pg.pages} onClick={() => setPage(page + 1)} aria-label={t('transactions.nextPage')}><ChevronRight className="h-4 w-4 rtl:-scale-x-100" /></button>
            </span>
          </div>
        )}
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? t('transactions.editTitle') : t('transactions.addTitle')} wide>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-paper p-1">
              {['outflow', 'inflow'].map((ty) => <button type="button" key={ty} onClick={() => { const n = { ...edit, type: ty, category: '' }; setEdit(n); suggest(n); }} className={`rounded-lg py-2 text-sm font-semibold capitalize ${edit.type === ty ? 'bg-white shadow-card' : 'text-ink-soft'}`}>{ty === 'inflow' ? t('transactions.moneyIn') : t('transactions.moneyOut')}</button>)}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('transactions.account')}><select className="input" required value={edit.account} onChange={(e) => setEdit({ ...edit, account: e.target.value })}><option value="">{t('transactions.choose')}</option>{accounts.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select></Field>
              <Field label={t('transactions.date')}><input type="date" className="input" required value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></Field>
            </div>
            <Field label={t('transactions.description')}><input className="input" required value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} onBlur={() => suggest(edit)} placeholder={t('transactions.descriptionPlaceholder')} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('transactions.payee')}><input className="input" value={edit.payee} onChange={(e) => setEdit({ ...edit, payee: e.target.value })} onBlur={() => suggest(edit)} /></Field>
              <Field label={t('transactions.amountCur')}><input className="input num" type="number" min="0.01" step="0.01" required value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} /></Field>
            </div>
            <Field label={t('transactions.category')}>
              <select className="input" value={edit.category} onChange={(e) => { setEdit({ ...edit, category: e.target.value }); setSuggestion(null); }}>
                <option value="">{t('transactions.letAiChoose')}</option>
                {categories.filter((c) => c.type === edit.type).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            {suggestion && !edit.category && (
              <button type="button" onClick={() => setEdit({ ...edit, category: suggestion.categoryId })} className="flex w-full items-center gap-2 rounded-xl bg-amber-soft px-3.5 py-2.5 text-start text-sm">
                <Sparkles className="h-4 w-4 text-amber" /> <span>{richBold(t('transactions.aiSuggests', { category: MARK, confidence: Math.round(suggestion.confidence * 100) }), suggestion.categoryName)}</span> <span className="ms-auto font-semibold text-amber">{t('transactions.useIt')}</span>
              </button>
            )}
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t('transactions.cancel')}</button><button className="btn-primary" disabled={saving}>{saving ? t('transactions.saving') : t('transactions.save')}</button></div>
          </form>
        )}
      </Modal>

      <ImportDrawer open={importOpen} onClose={() => setImportOpen(false)} accounts={accounts} onDone={() => { setImportOpen(false); load(); }} />
    </div>
  );
}

function ImportDrawer({ open, onClose, accounts, onDone }: { open: boolean; onClose: () => void; accounts: any[]; onDone: () => void }) {
  const { t } = useT();
  const [account, setAccount] = useState('');
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setCsv('');
      setPreview(null);
      setAccount('');
    }
  }, [open]);

  const readFile = (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setCsv(String(r.result || ''));
    r.readAsText(file);
  };

  const runPreview = async () => {
    setBusy(true);
    try {
      setPreview(await treasuryService.importPreview(csv));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    const rows = preview.rows.filter((r: any) => !r.skip);
    setBusy(true);
    try {
      const res = await treasuryService.importCommit(account, rows);
      toast.success(res.learned ? t('transactions.import.doneLearned', { count: res.created, learned: res.learned }) : t('transactions.import.done', { count: res.created }));
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const setRow = (i: number, patch: any) => setPreview({ ...preview, rows: preview.rows.map((r: any, idx: number) => (idx === i ? { ...r, ...patch } : r)) });
  const importing = preview ? preview.rows.filter((r: any) => !r.skip).length : 0;

  return (
    <Modal open={open} onClose={onClose} title={t('transactions.import.title')} side>
      {!preview ? (
        <div className="space-y-4">
          <p className="text-sm text-ink-soft" dangerouslySetInnerHTML={{ __html: t('transactions.import.hint') }} />
          <Field label={t('transactions.import.account')}><select className="input" value={account} onChange={(e) => setAccount(e.target.value)}><option value="">{t('transactions.choose')}</option>{accounts.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select></Field>
          <div>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => readFile(e.target.files?.[0])} />
            <button className="btn-ghost w-full border-dashed py-6" onClick={() => fileRef.current?.click()}><FileUp className="h-5 w-5" /> {t('transactions.import.chooseFile')}</button>
          </div>
          <Field label={t('transactions.import.pasteLabel')}><textarea className="input num min-h-40 text-xs" value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={t('transactions.import.sample')} /></Field>
          <button className="btn-primary w-full" disabled={!account || !csv.trim() || busy} onClick={runPreview}>{busy ? t('transactions.import.reading') : t('transactions.import.preview')}</button>
        </div>
      ) : (
        <div className="space-y-4">
          {preview.errors.length > 0 && <div className="rounded-xl bg-amber-soft p-3 text-sm text-amber">{t('transactions.import.skipped', { count: preview.errors.length, lines: preview.errors.slice(0, 3).map((e: any) => t('transactions.import.skippedLine', { line: e.line })).join(', ') + (preview.errors.length > 3 ? '…' : '') })}</div>}
          <div className="flex items-center gap-2 rounded-xl bg-amber-soft px-3.5 py-2.5 text-sm"><Sparkles className="h-4 w-4 text-amber" /> {t('transactions.import.aiNote')}</div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="bg-paper/70 text-start text-xs uppercase tracking-wider text-ink-soft"><th className="px-3 py-2" /><th className="px-3 py-2">{t('transactions.colDate')}</th><th className="px-3 py-2">{t('transactions.colDescription')}</th><th className="px-3 py-2">{t('transactions.colCategory')}</th><th className="px-3 py-2 text-end">{t('transactions.colAmount')}</th></tr></thead>
              <tbody>
                {preview.rows.map((r: any, i: number) => (
                  <tr key={i} className={`border-t border-line ${r.skip ? 'opacity-40' : ''}`}>
                    <td className="px-3 py-2"><input type="checkbox" checked={!r.skip} onChange={(e) => setRow(i, { skip: !e.target.checked })} aria-label={t('transactions.import.includeRow')} /></td>
                    <td className="whitespace-nowrap px-3 py-2 text-ink-soft">{shortDate(r.date)}</td>
                    <td className="px-3 py-2">{r.description}{r.duplicate && <span className="chip ms-2 bg-coral-soft text-coral">{t('transactions.import.duplicate')}</span>}</td>
                    <td className="px-3 py-2"><div className="flex items-center gap-1.5"><select className="rounded-lg border border-line bg-white py-1 text-sm" value={r.categoryId} onChange={(e) => setRow(i, { categoryId: e.target.value })}>{preview.categories.filter((c: any) => c.type === r.type).map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>{r.categoryId === r.suggestedCategoryId && <AiBadge confidence={r.confidence} />}</div></td>
                    <td className="whitespace-nowrap px-3 py-2 text-end"><Amount value={r.amount} type={r.type} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-between gap-2"><button className="btn-ghost" onClick={() => setPreview(null)}>{t('transactions.import.back')}</button><button className="btn-primary" disabled={busy || !importing} onClick={commit}>{busy ? t('transactions.import.importing') : t('transactions.import.commit', { count: importing })}</button></div>
        </div>
      )}
    </Modal>
  );
}
