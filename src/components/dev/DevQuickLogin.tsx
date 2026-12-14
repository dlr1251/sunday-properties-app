import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '../ui/button';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Local-dev shortcut: one click signs in as the seed super admin.
 * Rendered only behind `import.meta.env.DEV`, so it is not in the
 * production bundle. The password comes from VITE_SEED_PASSWORD in
 * .env.local; the account can be changed with VITE_DEV_LOGIN_EMAIL.
 */
export const DevQuickLogin = () => {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const email = import.meta.env.VITE_DEV_LOGIN_EMAIL || 'superadmin@sunday.com';
  const password = import.meta.env.VITE_SEED_PASSWORD;

  const handleClick = async () => {
    if (!password) {
      toast.error('Falta VITE_SEED_PASSWORD en .env.local');
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(`Dev login falló: ${err?.message || 'error'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={busy}
      title={`Entrar como ${email} (solo local)`}
      className="border-dashed border-amber-500 text-amber-600"
    >
      {busy ? '…' : 'Dev: superadmin'}
    </Button>
  );
};
