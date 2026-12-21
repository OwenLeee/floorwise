import { Link } from 'react-router';
import { solidButton } from '../components/buttons';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Main } from '../components/Main';
import { usePageGround, usePageTitle } from '../hooks/use-page';
import { paths } from '../routes';

export default function NotFound() {
  usePageGround(undefined);
  usePageTitle('Page not found | Floorwise');
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <Main className="grow px-page py-section">
        <h1 className="wide text-[clamp(28px,3.4vw,46px)]">No home at this address</h1>
        <p className="mt-4 mb-7 max-w-[46ch]">
          The link may be old or mistyped. All twelve homes are on one page.
        </p>
        <Link to={paths.allHomes} className={solidButton}>
          See all homes
        </Link>
      </Main>
      <Footer />
    </div>
  );
}
