import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { ActivityConfirmed } from './activity-confirmed/activity-confirmed';
import { ActivityDetail } from './activity-detail/activity-detail';
import { ActivityUnrecognized } from './activity-unrecognized/activity-unrecognized';
import { Overview } from './overview/overview';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, ActivityConfirmed, ActivityDetail, ActivityUnrecognized, Overview],
      providers: [provideRouter(routes)],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the transactions dashboard', async () => {
    const fixture = TestBed.createComponent(Overview);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Good morning, Mira');
    expect(compiled.querySelectorAll('.attention-item')).toHaveLength(3);
  });

  it('should render the activity analysis', async () => {
    const fixture = TestBed.createComponent(ActivityDetail);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Apple Store');
    expect(compiled.querySelectorAll('.factor')).toHaveLength(4);
  });

  it('should render the activity confirmation', async () => {
    const fixture = TestBed.createComponent(ActivityConfirmed);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('We’ve marked this as you');
    expect(compiled.querySelectorAll('.step-grid article')).toHaveLength(3);
  });

  it('should render the unrecognized activity response', async () => {
    const fixture = TestBed.createComponent(ActivityUnrecognized);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Your account is secure');
    expect(compiled.querySelectorAll('.protection-grid article')).toHaveLength(3);
  });
});
