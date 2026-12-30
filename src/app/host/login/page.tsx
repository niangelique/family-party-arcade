'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Crown } from 'lucide-react';

export default function HostLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/host/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Login failed.');
      }
      router.push('/host/dashboard');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleLogin} className="pixel-box bg-white p-8 w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 pixel-box bg-pastelYellow flex items-center justify-center mx-auto">
            <Crown className="w-9 h-9" />
          </div>
          <h1 className="font-pixel text-xl">HOST LOGIN</h1>
          <p className="text-sm font-bold text-ink/70">Protected Party Control Center</p>
        </div>

        <div>
          <label className="block text-xs font-pixel mb-2">USERNAME</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full pixel-box bg-cream px-4 py-3 font-bold"
          />
        </div>

        <div>
          <label className="block text-xs font-pixel mb-2">PASSWORD</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full pixel-box bg-cream px-4 py-3 font-bold"
          />
        </div>

        {error && <p className="pixel-box bg-coralRed/20 text-coralRed p-3 text-sm font-extrabold">{error}</p>}

        <button type="submit" disabled={loading} className="w-full pixel-btn bg-pastelYellow py-4 font-pixel text-sm">
          {loading ? 'VERIFYING...' : 'ENTER DASHBOARD'}
        </button>
      </form>
    </main>
  );
}
