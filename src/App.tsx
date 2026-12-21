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
import { findHome } from './data/homes';
import { loadPage } from './load-page';
import Landing from './pages/Landing';

const Results = lazy(() => loadPage(() => import('./pages/Results')));
const HomeDetail = lazy(() => loadPage(() => import('./pages/HomeDetail')));
const PlanViewer = lazy(() => loadPage(() => import('./pages/PlanViewer')));
const NotFound = lazy(() => loadPage(() => import('./pages/NotFound')));

/** /homes, /homes/vancouver and /homes/slipway-court share one place in the address. */
function Homes() {
  const { slug } = useParams();
  if (slug === undefined) return <Results />;
  if (isCityId(slug)) return <Results city={slug} />;
  const home = findHome(slug);
  return home ? <HomeDetail key={home.id} home={home} /> : <NotFound />;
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
          <Route index element={<Landing />} />
          <Route path="homes/:slug?" element={<Homes />} />
          <Route path="homes/:slug/plan" element={<PlanViewer />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Guarded>
  </BrowserRouter>
);
