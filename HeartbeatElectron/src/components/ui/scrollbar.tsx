import * as React from 'react';
import { cn } from '@/lib/utils';

interface ScrollbarProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

const Scrollbar = React.forwardRef<HTMLDivElement, ScrollbarProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'overflow-y-auto scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-transparent hover:scrollbar-thumb-primary/40',
          className
        )}
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(239, 68, 68, 0.2) transparent',
        }}
        {...props}
      >
        {children}
      </div>
    );
  }
);
Scrollbar.displayName = 'Scrollbar';

export { Scrollbar };

