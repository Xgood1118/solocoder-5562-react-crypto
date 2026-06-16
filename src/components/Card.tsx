import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface CardProps {
  title?: string;
  children: ReactNode;
  className?: string;
  glow?: boolean;
  style?: React.CSSProperties;
}

export default function Card({ title, children, className, glow = false, style }: CardProps) {
  return (
    <div
      style={style}
      className={cn(
        'rounded-xl border border-border-custom bg-surface/80 backdrop-blur-sm p-5 transition-all duration-300',
        glow && 'hover:shadow-[0_0_20px_rgba(0,255,136,0.08)] hover:border-neon/20',
        className,
      )}
    >
      {title && (
        <h3 className="mb-4 text-sm font-semibold text-text-secondary uppercase tracking-wider">{title}</h3>
      )}
      {children}
    </div>
  );
}
