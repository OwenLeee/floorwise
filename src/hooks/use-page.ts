import { useEffect, useLayoutEffect } from 'react';

/** The header stands on the page's own colour: a home's paint, or white. */
export function usePageGround(paint: string | undefined): void {
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--ground', paint ?? '#ffffff');
    // On a white page the window in the logo needs a colour of its own.
    style.setProperty('--glass', paint ? '#ffffff' : '#8ee6cf');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paint ?? '#ffffff');
  }, [paint]);
}

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
