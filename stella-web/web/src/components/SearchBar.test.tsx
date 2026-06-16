import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchBar } from './SearchBar';

describe('SearchBar', () => {
  it('renders the search input', () => {
    render(<SearchBar value="" onSearch={() => {}} />);
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('has placeholder text "Search posts... (/ to focus)"', () => {
    render(<SearchBar value="" onSearch={() => {}} />);
    const input = screen.getByPlaceholderText('Search posts... (/ to focus)');
    expect(input).toBeInTheDocument();
  });

  it('calls onSearch with the typed value when user types', async () => {
    const onSearch = vi.fn();
    render(<SearchBar value="" onSearch={onSearch} />);
    const input = screen.getByRole('textbox');
    await userEvent.type(input, 'hello');
    // onSearch is called on each keystroke
    expect(onSearch).toHaveBeenCalledWith('hello');
    expect(onSearch).toHaveBeenCalledTimes(5); // one call per character
  });

  it('calls onSearch with empty string when input is cleared', async () => {
    const onSearch = vi.fn();
    render(<SearchBar value="" onSearch={onSearch} />);
    const input = screen.getByRole('textbox');
    await userEvent.type(input, 'hi');
    await userEvent.clear(input);
    expect(onSearch).toHaveBeenLastCalledWith('');
  });
});
