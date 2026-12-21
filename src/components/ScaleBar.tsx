export const ScaleBar = ({ className = '' }: { className?: string }) => (
  <p className={`inline-block text-[13px] font-semibold whitespace-nowrap ${className}`}>
    <span className="scale-bar block" />5 metres (16 ft)
  </p>
);
