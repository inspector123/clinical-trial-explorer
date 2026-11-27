// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { EDGE_SUMMARIES } from '@/lib/__fixtures__/edge-trials';
import { facetCounts, indexTrials, NO_FILTERS } from '@/lib/filters';
import { FacetChart } from './FacetChart';

const ROWS = indexTrials(EDGE_SUMMARIES);
const OPTIONS = [
  { id: '1', label: 'Phase 1', definition: 'First tests in a small group of people, mainly for safety and dose.' },
  { id: '2', label: 'Phase 2', definition: 'Tests whether the treatment works, in a larger group.' },
  { id: '3', label: 'Phase 3', definition: 'Compares the treatment with the usual care, in many people.' },
];

/** The chart wired to real counting, the way the explorer wires it. */
function PhaseChart({ query = '', initial = [] as string[] }) {
  const [phase, setPhase] = useState(initial);
  const rows = facetCounts(ROWS, { ...NO_FILTERS, q: query, phase }, 'phase', OPTIONS);
  return (
    <FacetChart
      name="phase"
      legend="Filter by phase"
      legendHidden
      rows={rows}
      onToggle={(id) => setPhase((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))}
    />
  );
}

afterEach(cleanup);

describe('FacetChart', () => {
  it('names each bar by its label and count, and describes it with the definition', () => {
    render(<PhaseChart />);
    // One edge record is in phase 2. Another lists phase 2 but is observational, so it counts in another bar.
    expect(
      screen.getByRole('checkbox', {
        name: 'Phase 2 1 trial',
        description: 'Tests whether the treatment works, in a larger group.',
      }),
    ).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Filter by phase' })).toBeTruthy();
  });

  it('disables an empty row while unchecked and keeps it enabled while checked', () => {
    render(<PhaseChart query="prostate" />);
    expect(screen.getByRole('checkbox', { name: 'Phase 3 0 trials' })).toHaveProperty('disabled', true);
    cleanup();
    render(<PhaseChart query="prostate" initial={['3']} />);
    const checked = screen.getByRole('checkbox', { name: 'Phase 3 0 trials' });
    expect(checked).toHaveProperty('disabled', false);
    expect(checked).toHaveProperty('checked', true);
  });

  it('toggles the checkbox when the reader clicks anywhere on the row', () => {
    render(<PhaseChart />);
    const box = screen.getByRole('checkbox', { name: 'Phase 1 1 trial' });
    fireEvent.click(screen.getByText('Phase 1'));
    expect(box).toHaveProperty('checked', true);
    fireEvent.click(screen.getByText('Phase 1'));
    expect(box).toHaveProperty('checked', false);
  });
});
