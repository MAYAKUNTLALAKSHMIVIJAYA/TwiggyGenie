import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Loader2, Terminal, XCircle } from 'lucide-react';
import type { ToolTraceEvent } from '../types';

export function ToolTracePanel({ traces }: { traces: ToolTraceEvent[] }) {
  const [expanded, setExpanded] = useState(false);

  if (!traces || traces.length === 0) return null;

  const hasError = traces.some((t) => t.status === 'error');
  const isRunning = traces.some((t) => t.status === 'running');

  return (
    <div className="mt-2.5 rounded-xl border border-borderWarm bg-cream/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-mutedInk hover:bg-warm/60 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-coral-500" />
          <span>MCP Tool Trace</span>
          <span className="px-1.5 py-0.5 rounded-full bg-white border border-borderWarm text-[11px] font-semibold text-charcoal">
            {traces.length} {traces.length === 1 ? 'call' : 'calls'}
          </span>
          {isRunning && <Loader2 className="w-3 h-3 animate-spin text-coral-500" />}
          {!isRunning && hasError && <XCircle className="w-3.5 h-3.5 text-red-500" />}
          {!isRunning && !hasError && <CheckCircle2 className="w-3.5 h-3.5 text-leaf" />}
        </div>
        {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
      </button>

      {expanded && (
        <div className="border-t border-borderWarm divide-y divide-borderWarm/70">
          {traces.map((t) => (
            <div key={t.id} className="px-3 py-2.5 text-xs space-y-1 bg-white/70">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-mono font-semibold text-charcoal">
                  {t.status === 'running' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-coral-500" />
                  ) : t.status === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-leaf" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-red-500" />
                  )}
                  <span>{t.toolName}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-mutedInk">
                  {t.durationMs !== undefined && <span>{t.durationMs}ms</span>}
                  <span>{new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>
              </div>
              <p className="text-mutedInk">{t.resultSummary}</p>
              {Object.keys(t.inputSummary ?? {}).length > 0 && (
                <div className="font-mono text-[11px] text-mutedInk bg-cream rounded-lg px-2 py-1 overflow-x-auto">
                  {JSON.stringify(t.inputSummary)}
                </div>
              )}
              {t.errorCode && (
                <span className="inline-block px-1.5 py-0.5 rounded bg-red-50 text-red-700 font-mono text-[10px]">
                  {t.errorCode}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
