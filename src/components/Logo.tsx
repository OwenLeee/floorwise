/** Someone sitting in the bay window. The glass takes the paint of the home in view. */
export const LogoMark = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="12 12 232 232" aria-hidden="true">
    <path fill="var(--glass, #fff)" d="M36 36H220V220H36Z" />
    <path fill="#17193b" fillRule="evenodd" d="M12 12H244V244H12ZM40 40V216H216V40Z" />
    <circle cx="104" cy="86" r="24" fill="#17193b" />
    <path
      fill="none"
      stroke="#17193b"
      strokeWidth="34"
      strokeLinejoin="round"
      strokeLinecap="round"
      d="M84 137L79 196H113L147 150L171 202"
    />
  </svg>
);
