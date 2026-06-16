import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PostCard } from './PostCard';
import type { Post } from '@/lib/types';

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 1,
    site_id: 1,
    title: 'Test Article',
    url: 'https://test.com/article',
    date: '2026-06-15',
    is_read: false,
    is_bookmarked: false,
    site_name: 'Test Site',
    site_slug: 'test',
    tags: [],
    ...overrides,
  };
}

describe('PostCard', () => {
  it('renders the post title', () => {
    render(<PostCard post={makePost({ title: 'My News Story' })} isSelected={false} onClick={() => {}} />);
    expect(screen.getByText('My News Story')).toBeInTheDocument();
  });

  it('shows bookmark star when post is bookmarked', () => {
    const { container } = render(
      <PostCard post={makePost({ is_bookmarked: true })} isSelected={false} onClick={() => {}} />
    );
    // The Star icon is rendered as an SVG — check it exists
    const stars = container.querySelectorAll('svg');
    expect(stars.length).toBeGreaterThan(0);
  });

  it('does not show bookmark star when not bookmarked', () => {
    // When is_bookmarked=false and is_read=false, only the search icon in SearchBar
    // would be present — here we just check the Star with fill="currentColor" is absent.
    const { container } = render(
      <PostCard post={makePost({ is_bookmarked: false, is_read: false })} isSelected={false} onClick={() => {}} />
    );
    // The yellow-500 star only appears when bookmarked; we check for its specific class
    const yellowStar = container.querySelector('.text-yellow-500');
    expect(yellowStar).toBeNull();
  });

  it('applies reduced opacity class when post is read and not selected', () => {
    const { container } = render(
      <PostCard post={makePost({ is_read: true })} isSelected={false} onClick={() => {}} />
    );
    const btn = container.querySelector('button');
    expect(btn?.className).toContain('opacity-60');
  });

  it('does not apply opacity-60 when post is read but selected', () => {
    const { container } = render(
      <PostCard post={makePost({ is_read: true })} isSelected={true} onClick={() => {}} />
    );
    const btn = container.querySelector('button');
    expect(btn?.className).not.toContain('opacity-60');
  });

  it('calls onClick when the card is clicked', async () => {
    const onClick = vi.fn();
    render(<PostCard post={makePost()} isSelected={false} onClick={onClick} />);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
