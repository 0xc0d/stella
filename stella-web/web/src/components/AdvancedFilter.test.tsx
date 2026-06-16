import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isFilterActive, getEmptyFilter, type AdvancedFilterState, AdvancedFilter } from './AdvancedFilter';

// Mock the hooks that AdvancedFilter uses so we don't need QueryClient
vi.mock('@/hooks/use-sites', () => ({
  useSites: () => ({ data: [] }),
}));
vi.mock('@/hooks/use-tags', () => ({
  useTags: () => ({ data: [] }),
}));

// ---------- Pure function tests ----------

describe('isFilterActive', () => {
  it('returns false for empty filter', () => {
    expect(isFilterActive(getEmptyFilter())).toBe(false);
  });

  it('returns true when titleWords is set', () => {
    const f = { ...getEmptyFilter(), titleWords: 'hello' };
    expect(isFilterActive(f)).toBe(true);
  });

  it('returns true when textWords is set', () => {
    const f = { ...getEmptyFilter(), textWords: 'world' };
    expect(isFilterActive(f)).toBe(true);
  });

  it('returns true when selectedTags is non-empty', () => {
    const f = { ...getEmptyFilter(), selectedTags: ['news'] };
    expect(isFilterActive(f)).toBe(true);
  });

  it('returns true when selectedSites is non-empty', () => {
    const f = { ...getEmptyFilter(), selectedSites: ['bbc'] };
    expect(isFilterActive(f)).toBe(true);
  });

  it('returns true when dateFrom is set', () => {
    const f = { ...getEmptyFilter(), dateFrom: '2026-01-01' };
    expect(isFilterActive(f)).toBe(true);
  });

  it('returns true when dateTo is set', () => {
    const f = { ...getEmptyFilter(), dateTo: '2026-12-31' };
    expect(isFilterActive(f)).toBe(true);
  });
});

describe('getEmptyFilter', () => {
  it('returns a filter with all fields empty/default', () => {
    const f = getEmptyFilter();
    expect(f.titleWords).toBe('');
    expect(f.titleMode).toBe('any');
    expect(f.textWords).toBe('');
    expect(f.textMode).toBe('any');
    expect(f.selectedTags).toEqual([]);
    expect(f.selectedSites).toEqual([]);
    expect(f.dateFrom).toBe('');
    expect(f.dateTo).toBe('');
  });

  it('returns a new object each call (not shared reference)', () => {
    const a = getEmptyFilter();
    const b = getEmptyFilter();
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
  });

  it('mutating one empty filter does not affect the next', () => {
    const a = getEmptyFilter();
    a.titleWords = 'mutated';
    const b = getEmptyFilter();
    expect(b.titleWords).toBe('');
  });
});

// ---------- ChipInput behavior via AdvancedFilter ----------

describe('ChipInput (via AdvancedFilter)', () => {
  function renderFilter(initial?: Partial<AdvancedFilterState>) {
    const state: AdvancedFilterState = { ...getEmptyFilter(), ...initial };
    const onChange = vi.fn();
    render(<AdvancedFilter value={state} onChange={onChange} />);
    return { onChange, state };
  }

  async function expandFilter() {
    // Click the "Filters" button to expand the panel
    const btn = screen.getByRole('button', { name: /filters/i });
    await userEvent.click(btn);
  }

  it('renders chips from a space-separated titleWords string', async () => {
    renderFilter({ titleWords: 'hello world' });
    await expandFilter();

    expect(screen.getByText('hello')).toBeInTheDocument();
    expect(screen.getByText('world')).toBeInTheDocument();
  });

  it('renders chips from a space-separated textWords string', async () => {
    renderFilter({ textWords: 'alpha beta gamma' });
    await expandFilter();

    expect(screen.getByText('alpha')).toBeInTheDocument();
    expect(screen.getByText('beta')).toBeInTheDocument();
    expect(screen.getByText('gamma')).toBeInTheDocument();
  });

  it('renders no chips when words string is empty', async () => {
    renderFilter({ titleWords: '' });
    await expandFilter();

    // The placeholder should be visible when no chips
    expect(screen.getAllByPlaceholderText('type a word, press Enter').length).toBeGreaterThan(0);
  });

  it('calls onChange with updated words when a chip remove button is clicked', async () => {
    const { onChange } = renderFilter({ titleWords: 'foo bar baz' });
    await expandFilter();

    // Each chip <span> contains the word text and an X <button>.
    // screen.getByText('bar') returns the <span> itself.
    const barSpan = screen.getByText('bar');
    const removeBtn = barSpan.querySelector('button')!;
    await userEvent.click(removeBtn);

    expect(onChange).toHaveBeenCalledTimes(1);
    const call = onChange.mock.calls[0][0] as AdvancedFilterState;
    expect(call.titleWords).toBe('foo baz');
  });

  it('adds a chip when user types a word and presses Enter', async () => {
    const { onChange } = renderFilter({ titleWords: 'existing' });
    await expandFilter();

    // Find the title chip input (first text input in the expanded panel)
    const inputs = screen.getAllByRole('textbox');
    const titleInput = inputs[0]; // first input is the title ChipInput
    await userEvent.type(titleInput, 'newword{enter}');

    // onChange should have been called with the new word appended
    const calls = onChange.mock.calls;
    const lastCall = calls[calls.length - 1][0] as AdvancedFilterState;
    expect(lastCall.titleWords).toBe('existing newword');
  });
});
