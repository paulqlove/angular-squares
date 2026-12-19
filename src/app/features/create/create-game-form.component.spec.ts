import { TestBed } from '@angular/core/testing';
import { EspnGame, EspnService } from '../../core/services/espn.service';
import { CreateGameFormComponent } from './create-game-form.component';

const game = (id: string, away: string, home: string) => ({ id, awayTeam: away, homeTeam: home, awayTeamFull: away, homeTeamFull: home, date: '', status: 'pre' } as EspnGame);

describe('CreateGameFormComponent', () => {
  beforeEach(() => {
    sessionStorage.removeItem('qs_create_game');
    TestBed.configureTestingModule({
      providers: [{ provide: EspnService, useValue: { getGames: () => Promise.resolve([game('1', 'TB', 'CHI'), game('2', 'SF', 'KC')]) } }]
    });
  });

  function setup() {
    const fixture = TestBed.createComponent(CreateGameFormComponent);
    fixture.componentInstance.espnGames.set([game('1', 'TB', 'CHI'), game('2', 'SF', 'KC')]);
    return fixture.componentInstance;
  }

  it('turns Auto-lock and draw on once the plan and profile default arrive, until the host chooses', () => {
    const fixture = TestBed.createComponent(CreateGameFormComponent);
    const c = fixture.componentInstance;
    fixture.detectChanges();
    expect(c.newGameAutoManage).toBe(false);
    fixture.componentRef.setInput('autoManageAllowed', true);
    fixture.componentRef.setInput('autoManageDefault', true);
    fixture.detectChanges();
    expect(c.newGameAutoManage).toBe(true);
    c.newGameAutoManage = false;
    c.autoManageTouched = true;
    fixture.componentRef.setInput('autoManageDefault', false);
    fixture.componentRef.setInput('autoManageDefault', true);
    fixture.detectChanges();
    expect(c.newGameAutoManage).toBe(false);
  });

  it('prefills the name from a picked game, then follows a new pick', () => {
    const c = setup();
    c.selectEspnGame('1');
    expect(c.newGameName).toBe('TB @ CHI squares');
    c.selectEspnGame('2');
    expect(c.newGameName).toBe('SF @ KC squares');
  });

  it('never overwrites a typed name, and prefills nothing for custom teams', () => {
    const c = setup();
    c.newGameName = 'Office party';
    c.selectEspnGame('1');
    expect(c.newGameName).toBe('Office party');
    c.newGameName = '';
    c.selectSport('custom');
    c.espnGames.set([game('1', 'TB', 'CHI')]);
    c.selectEspnGame('1');
    expect(c.newGameName).toBe('');
  });

  it('allows Create from the early steps only with a name and a valid split', () => {
    const c = setup();
    expect(c.canCreate()).toBe(false);
    c.newGameName = 'Party';
    expect(c.canCreate()).toBe(true);
    c.newGameSplitPct = { q1: 10, q2: 10, q3: 10, q4: 10 };
    expect(c.canCreate()).toBe(false);
  });

  it('keeps Next disabled on an invalid split and Enter does not advance', () => {
    const fixture = TestBed.createComponent(CreateGameFormComponent);
    const c = fixture.componentInstance;
    c.customSplitsAllowed = true;
    c.step.set(3);
    c.newGameSplitPct = { q1: 10, q2: 10, q3: 10, q4: 10 };
    fixture.detectChanges();
    const next = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    c.onSubmit(new Event('submit'));
    expect(c.step()).toBe(3);
  });

  it('disables Create on step 4 while the name is empty', () => {
    const fixture = TestBed.createComponent(CreateGameFormComponent);
    fixture.componentInstance.step.set(4);
    fixture.detectChanges();
    const create = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Name your game to create it.');
  });

  it('marks the Details bar segment as a warning, with words, once the name field is left empty', () => {
    const fixture = TestBed.createComponent(CreateGameFormComponent);
    const c = fixture.componentInstance;
    c.step.set(4);
    fixture.detectChanges();
    const segments = fixture.nativeElement.querySelectorAll('[role="progressbar"] span');
    expect(segments[3].classList).toContain('bg-qs-accent');
    expect(fixture.nativeElement.textContent).not.toContain('Name needed');
    (fixture.nativeElement.querySelector('#new-game-name') as HTMLInputElement).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(segments[3].classList).toContain('bg-qs-warn');
    expect(segments[2].classList).toContain('bg-qs-accent');
    expect(fixture.nativeElement.textContent).toContain('Name needed');
    c.newGameName = 'Party';
    fixture.detectChanges();
    expect(segments[3].classList).toContain('bg-qs-accent');
    expect(fixture.nativeElement.textContent).not.toContain('Name needed');
  });

  it('shows the Group picker on Details only for Season Pass hosts, starting on No group', () => {
    const fixture = TestBed.createComponent(CreateGameFormComponent);
    fixture.componentInstance.step.set(4);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-group-picker')).toBeNull();
    fixture.componentRef.setInput('groupsAllowed', true);
    fixture.componentRef.setInput('groups', [{ id: 'ChurchGroupKey000001', name: 'Church', createdAt: 1 }]);
    fixture.detectChanges();
    const picker = fixture.nativeElement.querySelector('app-group-picker') as HTMLElement;
    expect(picker).not.toBeNull();
    expect(picker.querySelector('button')?.textContent).toContain('No group');
  });

  it('sends the picked group with Create, and nothing when the picker is not offered', () => {
    const c = setup();
    const sent: unknown[] = [];
    c.submitted.subscribe(s => sent.push(s.group));
    c.newGameName = 'Party';
    c.submit();
    c.groupsAllowed = true;
    c.submit();
    c.newGameGroup = { groupId: null, newName: 'Gym' };
    c.submit();
    expect(sent).toEqual([undefined, { groupId: null }, { groupId: null, newName: 'Gym' }]);
  });

  it('turns Show in my open boards on and locks it while a group is picked', () => {
    const c = setup();
    c.pickGroup({ groupId: null, newName: 'Gym' });
    expect(c.newGameShowInOpenBoards).toBe(true);
    expect(c.grouped()).toBe(true);
    c.pickGroup({ groupId: null });
    expect(c.newGameShowInOpenBoards).toBe(true);
    expect(c.grouped()).toBe(false);
  });

  it('fills Co-host from the picked group, keeps one typed first, and says where it came from', () => {
    const c = setup();
    c.groups = [{ id: 'ChurchGroupKey000001', name: 'Church', createdAt: 1, coHost: { email: 'dana@email.com' } }, { id: 'WorkGroupKey00000001', name: 'Work', createdAt: 2 }];
    c.pickGroup({ groupId: 'ChurchGroupKey000001' });
    expect(c.newGamePaymentManager).toBe('dana@email.com');
    expect(c.coHostHint()).toBe('From Church. Change it for just this game.');
    c.pickGroup({ groupId: 'WorkGroupKey00000001' });
    expect(c.newGamePaymentManager).toBe('');
    c.newGamePaymentManager = 'sam@email.com';
    c.pickGroup({ groupId: 'ChurchGroupKey000001' });
    expect(c.newGamePaymentManager).toBe('sam@email.com');
    expect(c.coHostHint()).toBe('A co-host can help manage players.');
  });

  it('a new group\'s co-host fills an empty Co-host as it is typed', () => {
    const c = setup();
    c.pickGroup({ groupId: null, newName: 'Gym', newCoHost: 'lee' });
    expect(c.newGamePaymentManager).toBe('');
    c.pickGroup({ groupId: null, newName: 'Gym', newCoHost: 'lee@email.com' });
    expect(c.newGamePaymentManager).toBe('lee@email.com');
    expect(c.coHostHint()).toBe('From Gym. Change it for just this game.');
  });
});
