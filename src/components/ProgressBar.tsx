import { cn } from '@/lib/utils';

interface ProgressBarProps {
  value: number;
  color?: string;
  animated?: boolean;
  className?: string;
}

export default function ProgressBar({
  value,
  color,
  animated = false,
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-surface-input', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all duration-500 ease-out',
          !color && 'bg-neon shadow-[0_0_8px_rgba(0,255,136,0.4)]',
          animated && 'animate-progress-fill',
        )}
        style={{
          width: `${clamped}%`,
          ...(color ? { backgroundColor: color } : {}),
        }}
      />
    </div>
  );
}
