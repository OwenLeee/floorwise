import type { Home } from '../data/types';
import { Segmented } from './Segmented';

export const TimeSwitch = ({
  evening,
  onChange,
  className,
}: {
  evening: boolean;
  onChange: (evening: boolean) => void;
  className?: string;
}) => (
  <Segmented
    label="Time of day"
    options={[
      { value: 'day', label: 'Day' },
      { value: 'evening', label: 'Evening' },
    ]}
    value={evening ? 'evening' : 'day'}
    onChange={(value) => onChange(value === 'evening')}
    {...(className !== undefined && { className })}
  />
);

/** Only two-storey homes need this. */
export function StoreySwitch({
  home,
  value,
  onChange,
  className,
}: {
  home: Home;
  value: number;
  onChange: (storey: number) => void;
  className?: string;
}) {
  if (home.plan.storeys.length < 2) return null;
  return (
    <Segmented
      label="Floor to show"
      options={home.plan.storeys.map((storey, i) => ({
        value: String(i),
        label: storey.name ?? `Floor ${i + 1}`,
      }))}
      value={String(value)}
      onChange={(next) => onChange(Number(next))}
      {...(className !== undefined && { className })}
    />
  );
}
