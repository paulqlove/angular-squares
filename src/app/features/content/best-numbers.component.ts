import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { BreadcrumbItem, SeoService } from '../../core/services/seo.service';
import { pageModified } from '../../core/utils/page-dates';
import { SQUARES_PROBABILITIES } from '../super-bowl-squares/utils/probability.utils';
import { DigitPairGridComponent } from './digit-pair-grid.component';
import { bottomDigitPairs, DigitPair, DigitPairTable, topDigitPairs } from './digit-pair-ranks';
import { PageCta, RelatedLink } from './marketing-pages';
import { FIRST_QUARTER_HIT_RATES, HALFTIME_HIT_RATES, THIRD_QUARTER_HIT_RATES } from './quarter-hit-rates';
import { ReadingEndComponent, ReadingHeaderComponent, ReadingPageComponent, ReadingSectionComponent } from './reading-layout.components';

type ScorePoint = 'q1' | 'half' | 'q3' | 'final';

/** One grid on the page: the score it is taken from, its button label and its hit rates. */
interface ScoreGrid {
  best: DigitPair[];
  id: ScorePoint;
  label: string;
  name: string;
  table: DigitPairTable;
}

@Component({
    selector: 'app-best-numbers',
    imports: [DigitPairGridComponent, ReadingPageComponent, ReadingHeaderComponent, ReadingSectionComponent, ReadingEndComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <app-reading-page [breadcrumbs]="breadcrumbs">
      <app-reading-header
        eyebrow="Football squares hit rates"
        title="Best Super Bowl squares numbers"
        [updated]="updated"
        lede="You drew 7 and 0, and someone across the room groans at their 2 and 5. Some last digits do come up more often than others, and the best ones change by quarter. It all describes the past, not your game."
      ></app-reading-header>

      <app-reading-section heading="The short answer" headingId="answer-heading">
        <p>
          For a final score, the best square is {{ pairName(bestPairs[0]) }}. It has hit in about
          {{ bestPairs[0].share.toFixed(1) }} percent of NFL games. Next come {{ pairName(bestPairs[1]) }} at
          {{ bestPairs[1].share.toFixed(1) }} and {{ pairName(bestPairs[2]) }} at about {{ bestPairs[2].share.toFixed(1) }}.
          The worst is {{ pairName(worstPairs[0]) }}, which rounds to {{ worstPairs[0].share.toFixed(1) }}, then
          {{ pairName(worstPairs[1]) }} at {{ worstPairs[1].share.toFixed(1) }}. An average square is 1 percent.
        </p>
        <p>
          In the first quarter, the best square is {{ pairName(grids[0].best[0]) }}, at
          {{ grids[0].best[0].share.toFixed(1) }} percent.
        </p>
      </app-reading-section>

      <app-reading-section heading="Best squares by quarter" headingId="quarter-heading">
        <table class="w-full border-collapse text-left text-[0.9375rem]">
          <caption class="sr-only">The two best squares at the end of each quarter, in percent of games.</caption>
          <thead>
            <tr class="border-b border-qs-line-strong">
              <th scope="col" class="qs-label py-2 pr-3 text-qs-muted">Score at</th>
              <th scope="col" class="qs-label py-2 pr-3 text-qs-muted">Best</th>
              <th scope="col" class="qs-label py-2 text-qs-muted">Next</th>
            </tr>
          </thead>
          <tbody>
            @for (grid of grids; track grid.id) {
              <tr class="border-b border-qs-line">
                <th scope="row" class="py-3 pr-3 font-semibold text-qs-ink">{{ grid.name }}</th>
                @for (pair of grid.best; track $index) {
                  <td class="py-3 pr-3">{{ pairName(pair) }} <span class="whitespace-nowrap font-mono text-sm text-qs-muted">{{ pair.share.toFixed(1) }}%</span></td>
                }
              </tr>
            }
          </tbody>
        </table>
        <p>
          0 and 0 leads early because more than a third of teams have not scored by the end of the first quarter.
          Since 2015, 38 of the 100 squares have never hit there. By the final score, every square has.
        </p>
      </app-reading-section>

      <app-reading-section heading="Why 0, 7, 3, and 4 lead" headingId="why-heading">
        <p>
          Football points come in chunks. A touchdown and extra point make 7, two make 14, and three make 21.
          A field goal adds 3, and scores like 10, 20 and 30 end in 0. A team’s final score ends in 0 about
          {{ digitShare(0) }} of the time and in 7 about {{ digitShare(7) }}. Digits 2 and 5 take less common mixes
          of scores, so they sit near {{ digitShare(2) }} and {{ digitShare(5) }}.
        </p>
        <p>A rare square still comes up. The draw is random on purpose.</p>
      </app-reading-section>

      <app-reading-section heading="Every digit pair" headingId="table-heading">
        <p>
          Pick a score to see its grid. It reads like a board, with one team’s last digit down the side and the
          other’s across the top. Each square is its share of past games, in percent.
        </p>
        <div wide class="space-y-4">
          <div class="flex flex-wrap gap-2" role="group" aria-label="Score to show">
            @for (grid of grids; track grid.id) {
              <button type="button" class="qs-tab" [attr.aria-pressed]="shown() === grid.id" (click)="shown.set(grid.id)">{{ grid.label }}</button>
            }
          </div>
          <p class="text-sm text-qs-muted md:hidden">Scroll sideways to read every digit.</p>
          @for (grid of grids; track grid.id) {
            <div [hidden]="shown() !== grid.id">
              <app-digit-pair-grid [table]="grid.table" [caption]="grid.name + ': how often each pair of last digits has hit, in percent.'"></app-digit-pair-grid>
            </div>
          }
          <ul class="mt-4 flex flex-wrap gap-3 text-sm text-qs-ink" aria-label="Color key">
            <li class="qs-heat-5 rounded-chip px-2 py-1 font-mono">3.0 or more</li>
            <li class="qs-heat-4 rounded-chip px-2 py-1 font-mono">2.0 to 2.9</li>
            <li class="qs-heat-3 rounded-chip px-2 py-1 font-mono">1.5 to 1.9</li>
            <li class="qs-heat-2 rounded-chip px-2 py-1 font-mono">1.0 to 1.4</li>
            <li class="qs-heat-1 rounded-chip px-2 py-1 font-mono">0.5 to 0.9</li>
            <li class="qs-heat-0 rounded-chip border border-qs-line px-2 py-1 font-mono">Under 0.5</li>
          </ul>
          <p class="max-w-[40rem] text-xs text-qs-muted">
            @if (shown() === 'final') {
              All NFL games from 2015 to 2022, regular season and playoffs. Source:
              <a
                href="https://www.eldo.co/super-bowl-squares-odds-probabilities-best-worst-numbers.html"
                class="text-qs-accent underline underline-offset-2"
                rel="noopener noreferrer"
                target="_blank"
              >ELDORADO, Super Bowl squares frequencies</a>.
              It leans slightly toward the team favored in the 2023 Super Bowl, so 7 and 0 differs a little from 0 and 7.
              The Hit rate tab on your board uses this grid.
            } @else {
              Our count of 3,252 NFL games, regular season and playoffs, from the 2015 season through December 21, 2026.
              Each pair is split evenly, so 7 and 0 matches 0 and 7. Play-by-play data:
              <a
                href="https://github.com/nflverse/nflverse-data"
                class="text-qs-accent underline underline-offset-2"
                rel="noopener noreferrer"
                target="_blank"
              >nflverse</a>.
            }
          </p>
        </div>
      </app-reading-section>

      <app-reading-section heading="Did the longer extra point change the numbers?" headingId="extra-point-heading">
        <p>
          A little. Before the 2015 season, the NFL moved the extra point back to a 33-yard kick. Kickers went from
          making 99 percent to 94 percent. The same three squares still lead final scores, but the less common digits
          come up more.
        </p>
        <table class="w-full border-collapse text-left text-[0.9375rem]">
          <caption class="sr-only">Final scores before and after the extra point moved back, in percent.</caption>
          <thead>
            <tr class="border-b border-qs-line-strong">
              <th scope="col" class="qs-label py-2 pr-3 text-qs-muted">Final scores</th>
              <th scope="col" class="qs-label py-2 pr-3 text-right text-qs-muted">1999 to 2014</th>
              <th scope="col" class="qs-label py-2 text-right text-qs-muted">2015 to 2026</th>
            </tr>
          </thead>
          <tbody>
            @for (row of extraPointRows; track row.label) {
              <tr class="border-b border-qs-line">
                <th scope="row" class="py-3 pr-3 font-semibold text-qs-ink">{{ row.label }}</th>
                <td class="py-3 pr-3 text-right font-mono text-sm">{{ row.before.toFixed(1) }}%</td>
                <td class="py-3 text-right font-mono text-sm">{{ row.since.toFixed(1) }}%</td>
              </tr>
            }
          </tbody>
        </table>
        <p>0 and 0 led the first quarter before the change too, but it has dropped from 19.2 to 15.6 percent.</p>
        <p>
          The kick is not the only reason. Teams also make more field goals and try for two more often, so the whole
          shift is not down to one rule.
        </p>
        <p class="text-sm text-qs-muted">
          Our count of 4,245 games from 1999 to 2014 and 3,252 from 2015 through December 21, 2026.
        </p>
      </app-reading-section>

      <app-reading-section heading="Use it for fun" headingId="luck-heading">
        <p>
          Pull it up when someone gloats about their 7, or when the person holding a 5 needs some hope.
        </p>
        <ul class="list-disc space-y-2 pl-5">
          <li>Numbers are drawn after the names are on the board, so nobody gets to pick 7 and 0.</li>
          <li>History is not a promise. One safety or missed extra point can put a 2 or a 5 in play.</li>
          <li>Even the best final score square is under 4 percent, so the winner is often one nobody talked up.</li>
          <li>It is a party, not a math test. Bring the board for the company.</li>
        </ul>
      </app-reading-section>

      <app-reading-end [related]="related" [cta]="cta"></app-reading-end>
    </app-reading-page>
  `
})
export class BestNumbersComponent {
  constructor() {
    this.seo.apply({
      title: 'Best Super Bowl Squares Numbers by Quarter — QuarterScore',
      description: `The best Super Bowl squares numbers are ${this.pairName(this.bestPairs[0])} for the final score and ${this.pairName(this.grids[0].best[0])} in the first quarter. See how often every pair hits, by quarter.`,
      path: '/best-squares-numbers',
      headline: 'Best Super Bowl squares numbers',
      ogType: 'article',
      published: '2026-11-01',
      breadcrumbs: this.breadcrumbs
    });
  }

  public readonly bestPairs: DigitPair[] = topDigitPairs(SQUARES_PROBABILITIES, 3);
  public readonly breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: 'Best squares numbers', path: '/best-squares-numbers' }
  ];
  public readonly cta: PageCta = {
    path: '/create',
    label: 'Create a board',
    note: 'See the same colors on your own board after the numbers are drawn. QuarterScore never collects, holds, or pays out money.'
  };
  /** Tallied from nflverse play-by-play. A square's share counts one way round. */
  public readonly extraPointRows = [
    { label: '7 and 0', before: 3.5, since: 3.6 },
    { label: '3 and 0', before: 3.5, since: 3.0 },
    { label: '7 and 4', before: 3.6, since: 2.9 },
    { label: 'Scores ending in 2, 5, 6, 8 or 9', before: 26.8, since: 32.7 }
  ];
  public readonly grids: ScoreGrid[] = [
    scoreGrid('q1', 'Q1', '1st quarter', FIRST_QUARTER_HIT_RATES),
    scoreGrid('half', 'Half', 'Halftime', HALFTIME_HIT_RATES),
    scoreGrid('q3', 'Q3', '3rd quarter', THIRD_QUARTER_HIT_RATES),
    scoreGrid('final', 'Final', 'Final', SQUARES_PROBABILITIES)
  ];
  public readonly related: RelatedLink[] = [
    { path: '/how-to-play', label: 'How to play', text: 'How the draw and the quarter winner work.' },
    { path: '/super-bowl-squares', label: 'Super Bowl squares', text: 'The February 14, 2027 board.' },
    { path: '/', fragment: 'probability-heatmap', label: 'Hit rates on the homepage', text: 'Where the in-game tab is introduced.' }
  ];
  public readonly shown = signal<ScorePoint>('final');
  public readonly updated: string | undefined = pageModified('/best-squares-numbers');
  public readonly worstPairs: DigitPair[] = bottomDigitPairs(SQUARES_PROBABILITIES, 2);

  /** How often one team's final score ends in this digit, whichever side of the grid the team is on. */
  public digitShare(digit: number): string {
    const total = Object.entries(SQUARES_PROBABILITIES).reduce((sum, [key, share]) => {
      const matches = key.split(',').filter(side => Number(side) === digit).length;
      return sum + share * matches;
    }, 0);
    return `${(total / 2).toFixed(1)} percent`;
  }

  public pairName(pair: DigitPair): string {
    return `${pair.away} and ${pair.home}`;
  }

  private readonly seo: SeoService = inject(SeoService);
}

function scoreGrid(id: ScorePoint, label: string, name: string, table: DigitPairTable): ScoreGrid {
  return { best: topDigitPairs(table, 2), id, label, name, table };
}
