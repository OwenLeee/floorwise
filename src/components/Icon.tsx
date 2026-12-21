const paths = {
  right: 'M3 9h11M10 4l5 5-5 5',
  left: 'M15 9H4M8 4L3 9l5 5',
  expand: 'M2 7V2h5M11 2h5v5M16 11v5h-5M7 16H2v-5',
  plus: 'M9 3v12M3 9h12',
  minus: 'M3 9h12',
  close: 'M3 3l12 12M15 3L3 15',
};

export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg
    className="size-[18px] flex-none fill-none stroke-current stroke-2"
    viewBox="0 0 18 18"
    strokeLinecap="square"
    aria-hidden="true"
  >
    <path d={paths[name]} />
  </svg>
);
