import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { websiteImage } from './website-images';
import { WebsiteImage, WebsiteSvgImage } from './components/WebsiteImage';
import manifest from '../supabase/website-images.json';

afterEach(cleanup);
const uploaded = (source: string) => manifest.images.find(image => image.source === source)!.publicUrl;

describe('online website images', () => {
  it('uses uploaded URLs for canonical catalog paths and landing assets', () => {
    expect(websiteImage('dashboard/english/animals/assets/cat.webp')).toBe(uploaded('dashboard/english/animals/assets/cat.webp'));
    expect(websiteImage('./logo.png')).toBe(uploaded('logo.png'));
  });

  it('resolves page-relative assets under nested routes and deployment subdirectories', () => {
    expect(websiteImage('./assets/cat.webp', 'https://example.com/future-learn/dashboard/english/animals/'))
      .toBe(uploaded('dashboard/english/animals/assets/cat.webp'));
    expect(websiteImage('../shared/assets/math-planet.svg', 'https://example.com/future-learn/dashboard/math/'))
      .toBe(uploaded('dashboard/shared/assets/math-planet.svg'));
    expect(websiteImage('https://example.com/future-learn/dashboard/badges/assets/trophy.webp', 'https://example.com/future-learn/dashboard/'))
      .toBe(uploaded('dashboard/badges/assets/trophy.webp'));
  });

  it('keeps cache queries and uses the uploaded PNG for SVG assets', () => {
    const result = websiteImage('../shared/assets/math-planet.svg?v=2', 'https://example.com/dashboard/math/');
    expect(result).toBe(uploaded('dashboard/shared/assets/math-planet.svg') + '?v=2');
    expect(result).toContain('.svg.png');
  });

  it('preserves public Storage URLs, third-party assets and missing sources', () => {
    for (const source of [uploaded('logo.png'), 'https://other.example/logo.png', 'data:image/png;base64,abc', './unknown.webp', undefined]) {
      expect(websiteImage(source)).toBe(source);
    }
  });

  it('renders remote sources from spread image props and SVG image references', () => {
    const image = { src: './logo.png', alt: 'Logo', width: 100 };
    const { container } = render(<><WebsiteImage {...image} /><svg><WebsiteSvgImage href="dashboard/shared/assets/learning-companions.png" /></svg></>);
    expect(container.querySelector('img')!.getAttribute('src')).toBe(uploaded('logo.png'));
    expect(container.querySelector('img')!.getAttribute('width')).toBe('100');
    expect(container.querySelector('image')!.getAttribute('href')).toBe(uploaded('dashboard/shared/assets/learning-companions.png'));
  });
});
