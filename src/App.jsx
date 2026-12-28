import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { APP_ROUTES } from './constants/routes';
import HomeLoadingShell from './components/HomeLoadingShell';

const Home = lazy(() => import('./pages/Home'));
const Admin = lazy(() => import('./pages/Admin'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
const CollectionPage = lazy(() => import('./pages/CollectionPage'));

function NotFound() {
  useEffect(() => {
    document.title = 'Page Not Found | Kerala Jersey';
    let robots = document.head.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
  }, []);

  return (
    <main className="min-h-screen bg-[#faf7f2] px-6 py-24 text-center text-gray-900">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-gray-500">Kerala Jersey</p>
      <h1 className="mt-4 text-4xl font-black">Page not found</h1>
      <p className="mt-3 text-gray-600">The page may have moved or is no longer available.</p>
      <Link className="mt-8 inline-block rounded-lg bg-gray-900 px-6 py-3 font-semibold text-white" to="/">
        Return to the shop
      </Link>
    </main>
  );
}

const ROUTE_ELEMENTS = {
  '/': <Home />,
  '/products/:slug/:id': <ProductPage />,
  '/collections/:categorySlug': <CollectionPage />,
  '/admin': <Admin />,
};

function RouteLoadingFallback() {
  const { pathname } = useLocation();
  return pathname === '/'
    ? <HomeLoadingShell />
    : <main className="min-h-screen p-8 text-gray-700">Loading page…</main>;
}

function App() {
  return (
    <Router>
      <div className="min-h-screen w-full relative overflow-x-hidden max-w-screen">
        {/* Peachy Mint Dream Gradient */}
        <div
          className="absolute inset-0 z-0"
          style={{
            background: `white`,
          }}
        />
        {/* Content Area */}
        <div className="relative z-10 overflow-x-hidden w-full max-w-screen">
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              {/* Routes come from src/constants/routes.js so that every URL in the app
                  also gets a real file in dist/. Adding a <Route> here by hand would
                  break production routing on Cloudflare Pages. */}
              {APP_ROUTES.map((route) => (
                <Route key={route.path} path={route.path} element={ROUTE_ELEMENTS[route.path]} />
              ))}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </div>
      </div>
    </Router>
  );
}

export default App;
