import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TimelineChart } from './TimelineChart';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: {
    getTimelineCounts: vi.fn(),
  },
}));

const mockedGetTimelineCounts = vi.mocked(api.getTimelineCounts);

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const MONTHLY_DATA = [
  { month: '2026-01', count: 10 },
  { month: '2026-02', count: 20 },
  { month: '2026-03', count: 5 },
];

const SINGLE_MONTH_DATA = [{ month: '2026-06', count: 15 }];

const DAILY_DATA = [
  { month: '2026-06-01', count: 3 },
  { month: '2026-06-02', count: 7 },
  { month: '2026-06-03', count: 5 },
];

beforeEach(() => {
  mockedGetTimelineCounts.mockReset();
});

describe('TimelineChart', () => {
  it('renders bars for monthly data', async () => {
    mockedGetTimelineCounts.mockResolvedValue(MONTHLY_DATA);

    render(<TimelineChart params={{}} visible={true} onToggle={vi.fn()} />, { wrapper: createWrapper() });

    // Wait for bars to appear — each bar has a clickable div
    await waitFor(() => {
      // The toggle button should show total posts
      expect(screen.getByText(/35 posts/)).toBeInTheDocument();
    });

    // Each bar renders its month label (J, F, M)
    const labels = screen.getAllByText(/^[JFMASOND]$/);
    expect(labels.length).toBe(3);
  });

  it('calls onToggle when toggle button clicked', async () => {
    mockedGetTimelineCounts.mockResolvedValue(MONTHLY_DATA);
    const onToggle = vi.fn();
    const user = userEvent.setup();

    render(<TimelineChart params={{}} visible={true} onToggle={onToggle} />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText(/35 posts/)).toBeInTheDocument();
    });

    const toggleButton = screen.getByText('Timeline').closest('button')!;
    await user.click(toggleButton);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('hides bars when visible=false', async () => {
    mockedGetTimelineCounts.mockResolvedValue(MONTHLY_DATA);

    const { container } = render(<TimelineChart params={{}} visible={false} onToggle={vi.fn()} />, { wrapper: createWrapper() });

    // Should not fetch data when not visible
    expect(mockedGetTimelineCounts).not.toHaveBeenCalled();

    // No bars
    const bars = container.querySelectorAll('.cursor-pointer');
    expect(bars.length).toBe(0);
  });

  it('clicking a bar calls onMonthClick with the period key', async () => {
    mockedGetTimelineCounts.mockResolvedValue(MONTHLY_DATA);
    const onMonthClick = vi.fn();
    const user = userEvent.setup();

    const { container } = render(
      <TimelineChart params={{}} visible={true} onToggle={vi.fn()} onMonthClick={onMonthClick} />,
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(screen.getByText(/35 posts/)).toBeInTheDocument();
    });

    // Bars are the clickable divs with cursor-pointer class
    const bars = container.querySelectorAll('.cursor-pointer');
    expect(bars.length).toBe(3);

    // Click the first bar (2026-01)
    await user.click(bars[0]);
    expect(onMonthClick).toHaveBeenCalledWith('2026-01');

    // Click the second bar (2026-02)
    await user.click(bars[1]);
    expect(onMonthClick).toHaveBeenCalledWith('2026-02');
  });

  it('shows daily granularity when only 1 month is returned', async () => {
    // First call (monthly) returns a single month, second call (daily) returns day-level data
    mockedGetTimelineCounts
      .mockResolvedValueOnce(SINGLE_MONTH_DATA)  // monthly query
      .mockResolvedValueOnce(DAILY_DATA);          // daily query

    render(<TimelineChart params={{}} visible={true} onToggle={vi.fn()} />, { wrapper: createWrapper() });

    await waitFor(() => {
      // Should show daily label since single month triggers daily fetch
      expect(screen.getByText(/daily/)).toBeInTheDocument();
    });

    // Total should be 3+7+5 = 15 from daily data
    expect(screen.getByText(/15 posts, daily/)).toBeInTheDocument();

    // Day labels should be present (01, 02, 03)
    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('02')).toBeInTheDocument();
    expect(screen.getByText('03')).toBeInTheDocument();
  });

  it('renders nothing when no data is returned', async () => {
    mockedGetTimelineCounts.mockResolvedValue([]);

    const { container } = render(<TimelineChart params={{}} visible={true} onToggle={vi.fn()} />, { wrapper: createWrapper() });

    await waitFor(() => {
      // The API should have been called
      expect(mockedGetTimelineCounts).toHaveBeenCalled();
    });

    // The toggle button should still exist (Timeline label)
    expect(screen.getByText('Timeline')).toBeInTheDocument();

    // But the bar container should not render (no bars, no post count)
    expect(screen.queryByText(/posts/)).not.toBeInTheDocument();
    const bars = container.querySelectorAll('.cursor-pointer');
    expect(bars.length).toBe(0);
  });
});
