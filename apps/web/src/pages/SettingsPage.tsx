import { useState } from 'react';
import { Check, Copy, KeyRound, Loader2, ShieldCheck, Terminal } from 'lucide-react';
import { api, MCP_ENDPOINT } from '../services/api';
import { useAuth } from '../context/AuthContext';

export function SettingsPage() {
  const { user } = useAuth();
  const [copied, setCopied] = useState<string | null>(null);
  const [testToken, setTestToken] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const generateEvalToken = async () => {
    setGenerating(true);
    try {
      const res = await api.createEvalToken({
        diet: user?.diet ?? 'veg',
        allergens: user?.allergens ?? [],
        city: user?.city ?? 'Bengaluru',
        budget: user?.defaultBudget ?? 500,
      });
      setTestToken(res.token);
    } finally {
      setGenerating(false);
    }
  };

  const clientConfig = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: MCP_ENDPOINT,
          headers: {
            Authorization: `Bearer ${testToken ?? '<YOUR_BEARER_TOKEN>'}`,
          },
        },
      },
    },
    null,
    2
  );

  const tools = [
    'search_restaurants',
    'get_menu',
    'add_to_cart',
    'view_cart',
    'preview_order',
    'place_order',
    'track_order',
    'cancel_order',
  ];

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-6 lg:p-8">
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-charcoal">MCP &amp; Settings</h1>
          <p className="text-sm text-mutedInk mt-0.5">
            Connect Claude Desktop, Cursor, or MCP Inspector directly to Twiggy Genie over Streamable HTTP.
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-borderWarm p-6 shadow-card space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-coral-50 text-coral-600 flex items-center justify-center">
              <Terminal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-charcoal">Remote MCP Endpoint</h2>
              <p className="text-xs text-mutedInk">Transport: Streamable HTTP • Auth: Bearer Token</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <code className="flex-1 px-4 py-2.5 rounded-xl bg-cream border border-borderWarm font-mono text-xs text-charcoal overflow-x-auto">
              {MCP_ENDPOINT}
            </code>
            <button
              type="button"
              onClick={() => copyText('url', MCP_ENDPOINT)}
              className="px-3.5 py-2.5 rounded-xl border border-borderWarm bg-white hover:bg-warm text-xs font-bold flex items-center gap-1.5"
            >
              {copied === 'url' ? <Check className="w-3.5 h-3.5 text-leaf" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied === 'url' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {tools.map((t) => (
              <span key={t} className="px-2.5 py-1 rounded-lg bg-warm font-mono text-[11px] text-charcoal">
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-borderWarm p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cream text-coral-600 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-charcoal">Generate Fresh MCP Test Token</h2>
                <p className="text-xs text-mutedInk">Calls POST /api/eval/token with your current profile settings.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={generateEvalToken}
              disabled={generating}
              className="px-4 py-2 rounded-xl bg-coral-500 hover:bg-coral-600 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              {generating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Generate Token</span>
            </button>
          </div>

          {testToken && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 font-mono text-[11px] text-amber-950 truncate">
                  {testToken}
                </code>
                <button
                  type="button"
                  onClick={() => copyText('token', testToken)}
                  className="px-3 py-2 rounded-xl border border-borderWarm bg-white hover:bg-warm text-xs font-bold"
                >
                  {copied === 'token' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-[11px] text-mutedInk">
                This creates an isolated evaluation user in PostgreSQL. Treat bearer tokens like passwords.
              </p>
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-white border border-borderWarm p-6 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-charcoal">Client Configuration (Cursor / Claude Desktop)</h2>
            <button
              type="button"
              onClick={() => copyText('cfg', clientConfig)}
              className="px-3 py-1.5 rounded-xl border border-borderWarm bg-cream hover:bg-warm text-xs font-bold flex items-center gap-1"
            >
              {copied === 'cfg' ? <Check className="w-3.5 h-3.5 text-leaf" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied === 'cfg' ? 'Copied' : 'Copy JSON'}</span>
            </button>
          </div>
          <pre className="rounded-2xl bg-charcoal text-cream p-4 text-xs font-mono overflow-x-auto leading-relaxed">
            {clientConfig}
          </pre>
        </div>

        <div className="rounded-3xl bg-emerald-50/70 border border-emerald-200 p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-leaf shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-950 space-y-1">
            <p className="font-bold">Security Guardrails Active</p>
            <p className="leading-relaxed">
              Every MCP tool derives user identity exclusively from the verified bearer token, enforces diet &amp; allergen rules inside PostgreSQL transactions, blocks closed restaurants, isolates untrusted restaurant descriptions against prompt injections, and requires cryptographic two-step checkout confirmation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
