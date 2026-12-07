import type { ButtonHTMLAttributes, ReactNode } from 'react';

export const Pips = ({ level, className = '' }: { level: number; className?: string }) => (
  <span className={`inline-flex items-center gap-[3px] ${className}`} aria-label={`Difficulty ${level} of 5`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <span
        key={i}
        className={`h-1.5 w-1.5 rounded-full ${i <= level ? 'bg-ember' : 'bg-ivy'}`}
      />
    ))}
  </span>
);

export const Wordmark = ({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) => {
  const text = size === 'lg' ? 'text-6xl' : size === 'md' ? 'text-4xl' : 'text-2xl';
  return (
    <span className={`font-display font-semibold tracking-tight text-cream ${text}`} aria-label="Wick">
      W
      <span className="relative isolate inline-block" aria-hidden>
        ı
        <span className="absolute left-1/2 top-[0.02em] h-[0.26em] w-[0.16em] -translate-x-1/2 rounded-[50%_50%_45%_45%] bg-ember shadow-[0_0_14px_4px_rgba(255,170,70,0.6)]" />
      </span>
      ck
    </span>
  );
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost';
  children: ReactNode;
};

export const Button = ({ variant = 'primary', className = '', children, ...rest }: ButtonProps) => {
  const look =
    variant === 'primary'
      ? 'bg-ember text-night hover:bg-[#ffcc78] active:bg-ember-deep shadow-[0_6px_24px_-8px_rgba(255,191,90,0.7)]'
      : variant === 'secondary'
        ? 'bg-fern text-cream ring-1 ring-ivy hover:bg-ivy/70'
        : 'text-sage hover:text-cream hover:bg-fern/70';
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${look} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
