import { type ComponentProps, useEffect, useRef } from 'react';

let isFirstPage = true;

/**
 * The page's own content. After a link is followed, the old page is gone and keyboard focus with
 * it, so focus moves here and a screen reader starts at the top of the new page.
 */
export function Main({ className = '', ...rest }: ComponentProps<'main'>) {
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!isFirstPage && document.activeElement === document.body) {
      main.current?.focus({ preventScroll: true });
    }
    isFirstPage = false;
  }, []);
  return (
    <main ref={main} id="main" tabIndex={-1} className={`outline-none ${className}`} {...rest} />
  );
}
