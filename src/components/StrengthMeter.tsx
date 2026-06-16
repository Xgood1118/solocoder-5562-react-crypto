import { cn } from '@/lib/utils';

interface StrengthMeterProps {
  score: number;
  className?: string;
}

const segmentColors = [
  'bg-red-500',
  'bg-orange-500',
  'bg-yellow-400',
  'bg-lime-400',
  'bg-neon',
];

const segmentGlows = [
  'shadow-[0_0_4px_rgba(255,51,102,0.5)]',
  'shadow-[0_0_4px_rgba(255,165,0,0.5)]',
  'shadow-[0_0_4px_rgba(255,220,0,0.5)]',
  'shadow-[0_0_4px_rgba(132,204,22,0.5)]',
  'shadow-[0_0_4px_rgba(0,255,136,0.5)]',
];

export default function StrengthMeter({ score, className }: StrengthMeterProps) {
  const clamped = Math.max(0, Math.min(4, score));

  return (
    <div className={cn('flex gap-1', className)}>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className={cn(
            'h-1.5 flex-1 rounded-full transition-all duration-300',
            i <= clamped
              ? cn(segmentColors[clamped], segmentGlows[clamped])
              : 'bg-border-custom',
          )}
        />
      ))}
    </div>
  );
}
