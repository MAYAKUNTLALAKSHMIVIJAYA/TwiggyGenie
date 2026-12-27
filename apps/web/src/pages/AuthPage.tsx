import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Logo } from '../components/Logo';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ALLERGENS, CITIES, type Diet } from '../types';

interface AuthPageProps {
  onBack: () => void;
  onSuccess: () => void;
}

export function AuthPage({ onBack, onSuccess }: AuthPageProps) {
  const { setSession } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('Indiranagar 100ft Road, Bengaluru');
  const [city, setCity] = useState<string>('Bengaluru');
  const [diet, setDiet] = useState<Diet>('veg');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [defaultBudget, setDefaultBudget] = useState(500);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        setSession(res.token, res.user);
      } else {
        const res = await api.signup({
          name,
          email,
          password,
          address,
          city,
          diet,
          allergens,
          defaultBudget: Number(defaultBudget) || 500,
        });
        setSession(res.token, res.user);
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <div className="max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-mutedInk hover:text-charcoal transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <Logo size="sm" />
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-md rounded-3xl bg-white border border-borderWarm shadow-soft p-8 space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-extrabold text-charcoal">
              {mode === 'login' ? 'Welcome back' : 'Create your Genie account'}
            </h1>
            <p className="text-xs text-mutedInk">
              {mode === 'login'
                ? 'Sign in to access your AI assistant, live cart, and orders.'
                : 'Set your dietary profile & allergens for safe ordering.'}
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-warm p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-colors ${
                mode === 'login' ? 'bg-white text-charcoal shadow-sm' : 'text-mutedInk'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-colors ${
                mode === 'signup' ? 'bg-white text-charcoal shadow-sm' : 'text-mutedInk'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-borderWarm bg-cream/40 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-borderWarm bg-cream/40 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">Password</label>
              <input
                type="password"
                required
                minLength={mode === 'signup' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-borderWarm bg-cream/40 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
              />
            </div>

            {mode === 'signup' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">City</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-borderWarm bg-cream/40 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Diet</label>
                    <select
                      value={diet}
                      onChange={(e) => setDiet(e.target.value as Diet)}
                      className="w-full px-3 py-2.5 rounded-xl border border-borderWarm bg-cream/40 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="jain">Jain</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="nonveg">Non-Vegetarian</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Delivery Address</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, Area, Landmark"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-borderWarm bg-cream/40 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Default Budget (₹)</label>
                  <input
                    type="number"
                    min={50}
                    max={50000}
                    value={defaultBudget}
                    onChange={(e) => setDefaultBudget(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-borderWarm bg-cream/40 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">Allergens to avoid</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGENS.map((a) => {
                      const active = allergens.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-coral-500 text-white border-coral-500'
                              : 'bg-cream text-mutedInk border-borderWarm hover:border-coral-300'
                          }`}
                        >
                          {a.replace('_', ' ')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
