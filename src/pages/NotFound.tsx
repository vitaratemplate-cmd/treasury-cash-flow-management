import { Link } from 'react-router-dom';
import { useT } from '../lib/i18n';

export default function NotFound() {
  const { t } = useT();
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-6">
      <div className="text-center">
        <p className="num text-7xl font-bold text-primary-light">404</p>
        <h1 className="mt-3 text-2xl font-bold">{t('auth.notFound.title')}</h1>
        <Link to="/" className="btn-primary mt-6">{t('auth.notFound.back')}</Link>
      </div>
    </div>
  );
}
