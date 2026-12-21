export const Footer = () => (
  <footer className="flex justify-between gap-5 border-t-2 border-ink px-page py-7 text-sm max-tablet:flex-col max-tablet:gap-2">
    <span>
      Floorwise is a portfolio demo by Owen Lee. Homes, names and rents are invented. Views are
      drawn, not real.
    </span>
    <span className="flex gap-5 *:underline *:underline-offset-4">
      <a href="/third-party-notices.txt">Third-party notices</a>
      <a href="https://owenlee.dev">owenlee.dev</a>
    </span>
  </footer>
);
