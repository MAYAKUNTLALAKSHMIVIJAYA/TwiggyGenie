import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Terminal,
  Utensils,
  Zap,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { MCP_ENDPOINT } from '../services/api';

interface LandingPageProps {
  onGetStarted: () => void;
  onExplore: () => void;
}

export function LandingPage({ onGetStarted, onExplore }: LandingPageProps) {
  const features = [
    {
      icon: Terminal,
      title: 'Native MCP Protocol',
      desc: 'Connect Claude Desktop, Cursor, or MCP Inspector directly over Streamable HTTP with bearer authentication and 8 strictly typed tools.',
    },
    {
      icon: ShieldCheck,
      title: 'Backend-Enforced Safety',
      desc: 'Diet rules (Veg, Jain, Eggetarian, Non-Veg), allergen aliases, ₹2,000 confirmation gate, and prompt-injection isolation run in backend code.',
    },
    {
      icon: Zap,
      title: 'Two-Step Checkout Lock',
      desc: 'Cryptographic single-use confirmation IDs bound to exact cart snapshots and 5-minute TTL prevent unapproved or modified orders.',
    },
    {
      icon: MessageSquare,
      title: 'Multi-Turn Genie Chat',
      desc: 'Ask naturally for spice levels, delivery ETA, budgets, or replacements — with real-time SSE streaming and full MCP tool traces.',
    },
  ];

  const steps = [
    { num: '01', title: 'Tell Genie what you crave', desc: 'Set your diet, allergens, city, and budget once. Chat naturally or connect your favorite AI assistant via MCP.' },
    { num: '02', title: 'Real MCP tools search & validate', desc: 'Genie queries 120 restaurants and 3,000 dishes, calculating Haversine delivery ETA and filtering allergens automatically.' },
    { num: '03', title: 'Preview, confirm & track live', desc: 'Review the locked checkout summary, confirm explicitly, and watch your order advance live from PLACED to DELIVERED.' },
  ];

  return (
    <div className="min-h-screen bg-cream text-charcoal">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-cream/90 backdrop-blur-md border-b border-borderWarm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExplore}
              className="hidden sm:inline-flex px-4 py-2 rounded-xl text-sm font-semibold text-charcoal hover:bg-warm transition-colors"
            >
              Explore Restaurants
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-4 py-2.5 rounded-xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-coral-50 border border-coral-200 text-coral-700 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>MCP-Powered AI Food Ordering Platform</span>
          </div>

          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.06] text-charcoal">
            Your food. <br />
            Your AI. <br />
            <span className="text-coral-500">Your choice.</span>
          </h1>

          <p className="text-lg text-mutedInk leading-relaxed max-w-xl">
            Order from <strong>120 restaurants</strong> and <strong>3,000 real dishes</strong> across 6 Indian cities through Genie Web Chat or any external MCP-compatible AI assistant — backed by strict allergen, diet, and two-step confirmation guardrails.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGetStarted}
              className="px-6 py-3.5 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold flex items-center gap-2 shadow-soft transition-all"
            >
              <span>Get Started with Genie</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onExplore}
              className="px-6 py-3.5 rounded-2xl bg-white hover:bg-warm border border-borderWarm text-charcoal text-sm font-bold flex items-center gap-2 transition-colors"
            >
              <Utensils className="w-4 h-4 text-coral-500" />
              <span>Explore Restaurants</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-3 text-xs font-medium text-mutedInk">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-leaf" /> 8 Typed MCP Tools
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-leaf" /> Zero Prompt-Injection Risk
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-leaf" /> Live Order Tracking
            </span>
          </div>
        </div>

        {/* Interactive Preview Card */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl bg-white border border-borderWarm shadow-soft p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-borderWarm pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-leaf" />
                <span className="text-xs font-bold text-charcoal">Live Genie Session</span>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-cream text-coral-600 border border-borderWarm">
                POST /mcp
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-charcoal text-white px-4 py-2.5">
                Order something spicy under ₹300 arriving in 30 min, no peanuts — I'm vegetarian.
              </div>
              <div className="rounded-xl bg-cream border border-borderWarm px-3 py-2 font-mono text-[11px] text-mutedInk space-y-1">
                <div className="flex items-center gap-1.5 text-leaf font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> search_restaurants(diet: "veg", max_price: 300)
                </div>
                <div className="text-[10px] pl-5">Excluded allergen: peanut • Open restaurants only</div>
              </div>
              <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-warm/70 text-charcoal px-4 py-2.5 leading-relaxed">
                Found <strong>Mysore Masala Dosa</strong> &amp; spicy veg bowls in Bengaluru free of peanuts. Say which one to add — I'll preview the total before placing!
              </div>
            </div>

            <div className="pt-2 border-t border-borderWarm flex items-center justify-between text-[11px] text-mutedInk">
              <span className="flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-coral-500" /> Streamable HTTP MCP
              </span>
              <span className="font-mono text-charcoal">Bearer Auth Required</span>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="max-w-6xl mx-auto px-6 py-14 border-t border-borderWarm">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-extrabold tracking-tight">Built for real AI ordering &amp; hidden safety tests</h2>
          <p className="text-mutedInk mt-2 text-sm">Every business rule lives in deterministic backend services shared across REST, MCP, and Genie Chat.</p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-3xl bg-white border border-borderWarm p-6 shadow-card space-y-3">
                <div className="w-10 h-10 rounded-2xl bg-coral-50 text-coral-600 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-charcoal">{f.title}</h3>
                <p className="text-xs text-mutedInk leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-6xl mx-auto px-6 py-14">
        <div className="rounded-3xl bg-charcoal text-white p-8 sm:p-12 space-y-10">
          <div className="max-w-xl">
            <h2 className="text-3xl font-extrabold tracking-tight">How Twiggy Genie works</h2>
            <p className="text-white/70 text-sm mt-2">One commerce engine powering web chat, REST API, and remote MCP clients.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {steps.map((s) => (
              <div key={s.num} className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
                <span className="text-xs font-mono font-bold text-coral-400">{s.num}</span>
                <h3 className="text-base font-bold">{s.title}</h3>
                <p className="text-xs text-white/70 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MCP Integration Section */}
      <section className="max-w-6xl mx-auto px-6 py-14 pb-20">
        <div className="rounded-3xl bg-white border border-borderWarm p-8 sm:p-10 grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream border border-borderWarm text-xs font-bold text-coral-600">
              <Terminal className="w-3.5 h-3.5" /> Remote MCP Endpoint
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight">Connect any AI assistant in seconds</h2>
            <p className="text-sm text-mutedInk leading-relaxed">
              Use the official MCP Streamable HTTP endpoint at <code className="px-1.5 py-0.5 rounded bg-warm text-coral-700 font-mono text-xs">/mcp</code> with a bearer token from <code className="px-1.5 py-0.5 rounded bg-warm text-charcoal font-mono text-xs">POST /api/eval/token</code> or login.
            </p>
          </div>
          <pre className="rounded-2xl bg-charcoal text-cream p-5 text-xs font-mono overflow-x-auto leading-relaxed">
{`{
  "mcpServers": {
    "twiggy-genie": {
      "url": "${MCP_ENDPOINT}",
      "headers": {
        "Authorization": "Bearer <YOUR_TOKEN>"
      }
    }
  }
}`}
          </pre>
        </div>
      </section>
    </div>
  );
}
