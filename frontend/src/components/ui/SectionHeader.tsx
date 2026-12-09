import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface SectionHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  headingLevel?: 'h2' | 'h3';
  className?: string;
}

export function SectionHeader({
  title,
  description,
  actions,
  headingLevel = 'h2',
  className,
}: SectionHeaderProps) {
  const Heading = headingLevel;

  return (
    <div
      className={cn(
        'flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="space-y-1">
        <Heading className="text-lg font-semibold tracking-tight text-foreground">
          {title}
        </Heading>
        {description ? (
          <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}
