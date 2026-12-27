import { Sparkles } from 'lucide-react';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconBox = size === 'sm' ? 'w-8 h-8 rounded-xl' : size === 'lg' ? 'w-11 h-11 rounded-2xl' : 'w-9 h-9 rounded-xl';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className={`${iconBox} bg-coral-500 text-white flex items-center justify-center shadow-sm`}>
        <Sparkles className={size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
      </div>
      <div className="leading-tight">
        <span className={`${textSize} font-extrabold tracking-tight text-charcoal`}>
          Twiggy <span className="text-coral-500">Genie</span>
        </span>
      </div>
    </div>
  );
}
