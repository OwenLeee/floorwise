import { lazy, type ReactNode, Suspense, useLayoutEffect } from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
  useParams,
} from 'react-router';
import { ErrorBoundary } from './components/ErrorBoundary';
import { isCityId } from './data/cities';
import { loadPage } from './load-page';

const Results = lazy(() => loadPage(() => import('./pages/Results')));
const NotFound = lazy(() => loadPage(() => import('./pages/NotFound')));

/** /homes and /homes/vancouver share one place in the address. */
function Homes() {
  const { slug } = useParams();
  if (slug === undefined) return <Results />;
  if (isCityId(slug)) return <Results city={slug} />;
  return <NotFound />;
}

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

const Guarded = ({ children }: { children: ReactNode }) => (
  <ErrorBoundary path={useLocation().pathname}>{children}</ErrorBoundary>
);

export const App = () => (
  <BrowserRouter>
    <StartAtTop />
    <Guarded>
      <Suspense fallback={<div className="min-h-screen" />}>
        <Routes>
          <Route path="homes/:slug?" element={<Homes />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Guarded>
  </BrowserRouter>
);
