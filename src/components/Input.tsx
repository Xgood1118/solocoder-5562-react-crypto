import { type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  monospace?: boolean;
}

export default function Input({
  label,
  error,
  monospace = false,
  className,
  id,
  ...props
}: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-text-secondary">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          'rounded-md border border-border-custom bg-surface-input px-3 py-2 text-text-primary placeholder:text-text-secondary/50 transition-colors duration-200 focus:outline-none focus:border-neon focus:shadow-[0_0_8px_rgba(0,255,136,0.2)]',
          monospace && 'font-mono',
          error && 'border-danger focus:border-danger focus:shadow-[0_0_8px_rgba(255,51,102,0.2)]',
          className,
        )}
        {...props}
      />
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
