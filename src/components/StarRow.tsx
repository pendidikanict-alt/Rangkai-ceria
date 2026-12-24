import { Star } from 'lucide-react';

interface StarRowProps {
  count: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
}

export default function StarRow({ count, max = 3, size = 'sm' }: StarRowProps) {
  const iconClass = size === 'lg' ? 'h-6 w-6' : size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <span className="inline-flex items-center gap-1" aria-label={`${count} dari ${max} bintang`}>
      {Array.from({ length: max }).map((_, idx) => {
        const filled = idx < count;
        return (
          <Star
            key={idx}
            className={`${iconClass} transition-transform duration-200 ${
              filled
                ? 'fill-brass text-brass'
                : 'fill-transparent text-line-strong'
            }`}
          />
        );
      })}
    </span>
  );
}
