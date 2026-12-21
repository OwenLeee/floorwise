import { lazy, Suspense, useLayoutEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from 'react-router';

const NotFound = lazy(() => import('./pages/NotFound'));

/** A followed link starts at the top. Back and forward keep the place, as browsers do. */
function StartAtTop() {
  const { pathname, hash } = useLocation();
  const isBackOrForward = useNavigationType() === 'POP';
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new path is what sets this off
  useLayoutEffect(() => {
    if (!isBackOrForward && !hash) window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export const App = () => (
  <BrowserRouter>
    <StartAtTop />
    <Suspense fallback={<div className="min-h-screen" />}>
      <Routes>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  </BrowserRouter>
);
