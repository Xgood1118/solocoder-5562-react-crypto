import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CodeBlockProps {
  value: string;
  encoding?: 'hex' | 'base64';
  onEncodingChange?: (encoding: 'hex' | 'base64') => void;
}

export default function CodeBlock({ value, encoding, onEncodingChange }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-md border border-border-custom bg-surface-input overflow-hidden">
      <div className="flex items-center justify-between border-b border-border-custom px-3 py-1.5">
        <div className="flex items-center gap-2">
          {encoding && onEncodingChange && (
            <div className="flex gap-1">
              {(['hex', 'base64'] as const).map((enc) => (
                <button
                  key={enc}
                  onClick={() => onEncodingChange(enc)}
                  className={cn(
                    'rounded px-2 py-0.5 text-xs font-mono transition-colors',
                    encoding === enc
                      ? 'bg-neon/20 text-neon'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {enc.toUpperCase()}
                </button>
              ))}
            </div>
          )}
          {!encoding && <span className="text-xs text-text-secondary font-mono">OUTPUT</span>}
        </div>
        <button
          onClick={handleCopy}
          className="rounded p-1 text-text-secondary transition-colors hover:text-neon hover:bg-neon/10"
          title="Copy"
        >
          {copied ? <Check size={14} className="text-neon" /> : <Copy size={14} />}
        </button>
      </div>
      <pre className="max-h-[300px] overflow-auto p-3 text-xs font-mono text-text-primary whitespace-pre-wrap break-all">
        {value || <span className="text-text-secondary/50">No output</span>}
      </pre>
    </div>
  );
}
