import { MARKETING_PAGES } from './marketing-pages';

describe('MARKETING_PAGES', () => {
  // Ahrefs flags meta descriptions over 160 characters, and Google cuts them off around there.
  it('keeps every meta description at 160 characters or fewer', () => {
    const tooLong = Object.values(MARKETING_PAGES)
      .filter(page => page.description.length > 160)
      .map(page => `${page.path} (${page.description.length})`);

    expect(tooLong).toEqual([]);
  });
});
