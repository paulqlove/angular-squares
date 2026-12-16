import { TestBed } from '@angular/core/testing';
import { SeoConfig, SeoService } from './seo.service';

const BASE: SeoConfig = {
  title: 'How to Play',
  description: 'Rules.',
  path: '/how-to-play',
  headline: 'How to play football squares',
  breadcrumbs: [{ name: 'Home', path: '/' }]
};

function jsonLd(type: string): Record<string, unknown> | undefined {
  return Array.from(document.head.querySelectorAll('script[data-seo-jsonld]'))
    .map(node => JSON.parse(node.textContent ?? '{}') as Record<string, unknown>)
    .find(block => block['@type'] === type);
}

function metaContent(property: string): string | null {
  return document.head.querySelector(`meta[property="${property}"]`)?.getAttribute('content') ?? null;
}

describe('SeoService dates', () => {
  let seo: SeoService;

  beforeEach(() => {
    seo = TestBed.inject(SeoService);
  });

  it('gives a page its published date and its date from scripts/page-dates.json', () => {
    seo.apply({ ...BASE, published: '2026-11-01' });
    const page = jsonLd('WebPage');
    expect(page?.['datePublished']).toBe('2026-11-01');
    expect(page?.['dateModified']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(page?.['dateModified']).not.toBe('2026-11-01');
  });

  it('marks a guide as an Article with both dates and article meta tags', () => {
    seo.apply({ ...BASE, ogType: 'article', published: '2026-11-01', modified: '2026-12-04' });
    const article = jsonLd('Article');
    expect(article?.['datePublished']).toBe('2026-11-01');
    expect(article?.['dateModified']).toBe('2026-12-04');
    expect(metaContent('article:published_time')).toBe('2026-11-01');
    expect(metaContent('article:modified_time')).toBe('2026-12-04');
  });

  it('adds no dates when the page has no published date', () => {
    seo.apply({ ...BASE, path: '/dashboard' });
    expect(jsonLd('WebPage')?.['datePublished']).toBeUndefined();
  });

  it('removes the article tags when the next page is not an article', () => {
    seo.apply({ ...BASE, ogType: 'article', published: '2026-11-01' });
    seo.apply({ ...BASE, path: '/faq', published: '2026-11-01' });
    expect(metaContent('article:published_time')).toBeNull();
    expect(metaContent('article:modified_time')).toBeNull();
  });
});
