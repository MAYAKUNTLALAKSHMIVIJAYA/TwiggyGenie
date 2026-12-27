import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { ChatDashboard } from './pages/ChatDashboard';
import { ExploreRestaurantsPage } from './pages/ExploreRestaurantsPage';
import { Logo } from './components/Logo';

function AppRoutes() {
  const { user, loading } = useAuth();
  const [screen, setScreen] = useState<'landing' | 'auth' | 'explore'>('landing');

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center gap-2 text-sm text-mutedInk">
        <Loader2 className="w-5 h-5 animate-spin text-coral-500" />
        <span>Loading Twiggy Genie...</span>
      </div>
    );
  }

  if (user) {
    return <ChatDashboard />;
  }

  if (screen === 'auth') {
    return <AuthPage onBack={() => setScreen('landing')} onSuccess={() => setScreen('landing')} />;
  }

  if (screen === 'explore') {
    return (
      <div className="h-screen flex flex-col bg-cream">
        <header className="px-6 py-4 bg-white border-b border-borderWarm flex items-center justify-between">
          <button type="button" onClick={() => setScreen('landing')}>
            <Logo size="sm" />
          </button>
          <button
            type="button"
            onClick={() => setScreen('auth')}
            className="px-4 py-2 rounded-xl bg-coral-500 hover:bg-coral-600 text-white text-xs font-bold"
          >
            Sign In to Order
          </button>
        </header>
        <div className="flex-1 min-h-0">
          <ExploreRestaurantsPage onRequireAuth={() => setScreen('auth')} />
        </div>
      </div>
    );
  }

  return (
    <LandingPage
      onGetStarted={() => setScreen('auth')}
      onExplore={() => setScreen('explore')}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <AppRoutes />
      </CartProvider>
    </AuthProvider>
  );
}
