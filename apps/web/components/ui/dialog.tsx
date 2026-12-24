'use client';
import { cloneElement, lazy, Suspense, use, useEffect, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';

export interface DialogProps {
  title: string;
  description?: string;
  trigger?: ReactElement<{ onClick?: (event: MouseEvent<HTMLElement>) => void }>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** `panel` opens under the top bar on larger screens and fills the screen on phones. */
  variant?: 'dialog' | 'panel';
  children: ReactNode;
}
type Trigger = NonNullable<DialogProps['trigger']>;

/** The window itself (Radix) is not part of the first load of a page: it arrives while the browser is idle. */
const load = () => import('./dialog-body');
const Body = lazy(load);
const idle = (run: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(run) : setTimeout(run, 1500));

/** A button from a server component can arrive as a promise of an element. */
const useReady = (trigger?: Trigger): Trigger | undefined => {
  if (!trigger) return trigger;
  const { $$typeof, _payload } = trigger as unknown as { $$typeof: symbol; _payload: Promise<Trigger> };
  return $$typeof === Symbol.for('react.lazy') ? use(_payload) : trigger;
};

export function Dialog({ trigger, open: controlled, onOpenChange, ...body }: DialogProps) {
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const change = (value: boolean) => {
    setOwn(value);
    onOpenChange?.(value);
  };
  useEffect(() => {
    idle(() => void load().catch(() => undefined));
  }, []);
  const button = useReady(trigger);
  return (
    <>
      {button &&
        cloneElement(button, {
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          // Safari does not focus a clicked button, and the window returns the focus to whatever had it.
          onClick: (event: MouseEvent<HTMLElement>) => {
            event.currentTarget.focus();
            button.props.onClick?.(event);
            change(true);
          },
        } as Trigger['props'])}
      {open && (
        <Suspense>
          <Body {...body} onOpenChange={change} />
        </Suspense>
      )}
    </>
  );
}
