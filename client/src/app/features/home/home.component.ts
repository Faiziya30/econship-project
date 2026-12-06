import { AfterViewInit, Component, ElementRef, HostListener, OnDestroy, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="marketing home-page">
      <header class="marketing-header" [class.is-scrolled]="headerScrolled">
        <a class="brand" routerLink="/" aria-label="TradeTrust home">
          <span class="brand-mark">T</span><span>tradetrust</span>
        </a>
        <nav class="marketing-nav" id="home-navigation" [class.is-open]="menuOpen" aria-label="Main navigation">
          <a routerLink="/products" (click)="closeMenu()">Marketplace</a>
          <a href="#how-it-works" (click)="closeMenu()">How it works</a>
          <a href="#trust" (click)="closeMenu()">Trust, by design</a>
        </nav>
        <div class="header-actions">
          <a class="text-link" routerLink="/login">Sign in</a>
          <a class="button button-dark nav-create" routerLink="/signup">Create account <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a>
        </div>
        <button class="mobile-menu-toggle" type="button" [attr.aria-expanded]="menuOpen" aria-controls="home-navigation" [attr.aria-label]="menuOpen ? 'Close navigation menu' : 'Open navigation menu'" (click)="menuOpen = !menuOpen">
          <svg class="icon" aria-hidden="true"><use [attr.href]="menuOpen ? '#icon-x' : '#icon-menu'" /></svg>
        </button>
      </header>

      <main>
        <section class="hero home-hero">
          <div class="hero-mesh" aria-hidden="true"></div>
          <div class="hero-copy">
            <p class="eyebrow"><span class="pulse-dot"></span> A smarter way to build financial trust</p>
            <h1>Good choices<br />should <span class="count-word"><em>count.</em><svg viewBox="0 0 280 24" aria-hidden="true"><path d="M5 17C62 4 175 2 274 13" /></svg></span></h1>
            <p class="hero-lede">
              Trade confidently today. Your real payment habits help create the credit story
              you deserve.
            </p>
            <div class="hero-actions">
              <a class="button button-green" routerLink="/signup">Build your profile <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a>
              <a class="button button-outline" routerLink="/products">Explore the marketplace</a>
            </div>
            <div class="hero-proof">
              <span class="proof-mark"><svg class="icon" aria-hidden="true"><use href="#icon-shield" /></svg></span>
              <p><strong>Clarity at every step.</strong><br />Know where you stand before you choose.</p>
            </div>
          </div>

          <div class="hero-art" #heroVisual (mousemove)="tiltCard($event)" (mouseleave)="resetTilt()" aria-label="Illustrative TradeTrust score profile">
            <div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div>
            <div class="art-card score-card trust-score-card">
              <div class="score-card-top"><span>YOUR TRUST SCORE</span><span class="score-period">SAMPLE PROFILE</span></div>
              <div class="score-dashboard">
                <div class="score-gauge" [style.--gauge-progress]="scoreValue / 850">
                  <svg viewBox="0 0 112 112" role="img" [attr.aria-label]="'Sample trust score ' + scoreValue + ' out of 850'">
                    <circle class="gauge-track" cx="56" cy="56" r="48" />
                    <circle class="gauge-value" cx="56" cy="56" r="48" />
                  </svg>
                  <span class="gauge-copy"><strong>{{ scoreValue }}</strong><small>of 850</small></span>
                </div>
                <div class="score-summary"><span class="score-rating"><i></i> GOOD</span><h2>Trust, built<br />over time.</h2><p>A little progress, month by month.</p></div>
              </div>
              <div class="score-trend">
                <div class="trend-heading"><span>6-month score trend</span><strong>+18 <small>pts</small></strong></div>
                <svg class="sparkline" viewBox="0 0 320 60" role="img" aria-label="Illustrative score trend rising over six months">
                  <defs><linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0f9d6e" stop-opacity=".2" /><stop offset="1" stop-color="#0f9d6e" stop-opacity="0" /></linearGradient></defs>
                  <path class="spark-area" d="M0 49 C22 44 31 45 52 38 S82 43 103 31 S136 37 157 27 S188 29 209 20 S244 26 265 13 S297 15 320 5 V60 H0Z" />
                  <path class="spark-line" d="M0 49 C22 44 31 45 52 38 S82 43 103 31 S136 37 157 27 S188 29 209 20 S244 26 265 13 S297 15 320 5" />
                  <circle cx="320" cy="5" r="4" />
                </svg>
                <div class="spark-months"><span>OCT</span><span>NOV</span><span>DEC</span><span>JAN</span><span>FEB</span><span>MAR</span></div>
              </div>
              <div class="score-factors">
                <div class="factor-row"><span class="factor-icon"><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg></span><span class="factor-copy"><span><b>On-time payments</b><strong>98%</strong></span><i class="factor-track"><i style="--factor-progress: .98"></i></i></span></div>
                <div class="factor-row"><span class="factor-icon factor-icon-mint"><svg class="icon" aria-hidden="true"><use href="#icon-chart" /></svg></span><span class="factor-copy"><span><b>Credit utilization</b><strong>24%</strong></span><i class="factor-track"><i style="--factor-progress: .24"></i></i></span></div>
                <div class="factor-row"><span class="factor-icon factor-icon-gold"><svg class="icon" aria-hidden="true"><use href="#icon-clock" /></svg></span><span class="factor-copy"><span><b>Account age</b><strong>3 years</strong></span><i class="factor-track"><i style="--factor-progress: .68"></i></i></span></div>
              </div>
              <p class="sample-disclaimer">Illustrative profile — not a live credit decision.</p>
            </div>
            <div class="art-card floating-chip score-chip"><span class="chip-icon"><svg class="icon" aria-hidden="true"><use href="#icon-chart" /></svg></span><span><b>+18 this month</b><small>Your progress is adding up</small></span></div>
            <div class="art-card floating-chip offer-chip"><span class="offer-check"><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg></span><span><small>ILLUSTRATIVE OFFER</small><b>Pre-approved: up to ₹50,000</b></span></div>
            <div class="art-caption"><span class="caption-line"></span>A CLEARER VIEW OF YOUR PROGRESS</div>
          </div>
          <div class="hero-side-note">FINANCIAL CONFIDENCE, ONE DECISION AT A TIME</div>
        </section>

        <section class="trust-strip home-stats" id="trust" #trustStats aria-label="A sample profile, in numbers">
          <div class="stats-intro"><span class="stats-kicker">CLARITY, NOT GUESSWORK</span><p>One clearer picture<br />of your progress.</p></div>
          <div class="stat-item"><strong><span data-count-target="3">0</span></strong><span>signals in this sample profile</span></div>
          <div class="stat-item"><strong><span data-count-target="6">0</span><i> mo</i></strong><span>of score history at a glance</span></div>
          <div class="stat-item"><strong><span data-count-target="98">0</span><i>%</i></strong><span>on-time payments in this example</span></div>
        </section>

        <section class="timeline-section" id="how-it-works">
          <div class="section-intro timeline-intro">
            <div><p class="eyebrow">YOUR TRUST, YOUR TERMS</p><h2>More than a number.<br /><em>A better way forward.</em></h2></div>
            <p>Every responsible choice tells a story. TradeTrust helps you understand yours and put it to work.</p>
          </div>
          <div class="timeline-track" #timeline>
            <div class="timeline-line" aria-hidden="true"><span></span></div>
            <article class="timeline-step reveal-on-scroll"><span class="timeline-number">01</span><div class="timeline-icon"><svg class="icon" aria-hidden="true"><use href="#icon-gauge" /></svg></div><p class="eyebrow">KNOW</p><h3>See your whole picture</h3><p>Understand the signals behind your score, from payment habits to purchase history.</p></article>
            <article class="timeline-step reveal-on-scroll"><span class="timeline-number">02</span><div class="timeline-icon"><svg class="icon" aria-hidden="true"><use href="#icon-sparkles" /></svg></div><p class="eyebrow">GROW</p><h3>Build momentum</h3><p>Get practical next steps that make your responsible choices count over time.</p></article>
            <article class="timeline-step reveal-on-scroll"><span class="timeline-number">03</span><div class="timeline-icon"><svg class="icon" aria-hidden="true"><use href="#icon-credit-card" /></svg></div><p class="eyebrow">CHOOSE</p><h3>Checkout with clarity</h3><p>See available payment options before you commit. No surprises at checkout.</p></article>
          </div>
        </section>

        <section class="feature-section" id="features">
          <div class="feature-section-heading"><p class="eyebrow">DESIGNED AROUND YOUR NEXT STEP</p><h2>Financial progress,<br /><em>made visible.</em></h2></div>
          <div class="feature-grid">
            <article class="feature-card spotlight-card" (mousemove)="moveSpotlight($event)"><span class="feature-index">01 / KNOW</span><div class="feature-icon"><svg class="icon" aria-hidden="true"><use href="#icon-gauge" /></svg></div><h3>See the whole picture</h3><p>Understand the signals behind your score, from payment habits to your purchase history.</p><a routerLink="/signup">Explore your profile <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></article>
            <article class="feature-card feature-card-dark spotlight-card" (mousemove)="moveSpotlight($event)"><span class="feature-index">02 / GROW</span><div class="feature-icon"><svg class="icon" aria-hidden="true"><use href="#icon-sparkles" /></svg></div><h3>Make progress count</h3><p>Clear, practical steps help you build stronger habits and a more complete credit profile.</p><a routerLink="/signup">Find your next step <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></article>
            <article class="feature-card spotlight-card" (mousemove)="moveSpotlight($event)"><span class="feature-index">03 / CHOOSE</span><div class="feature-icon"><svg class="icon" aria-hidden="true"><use href="#icon-credit-card" /></svg></div><h3>Checkout with clarity</h3><p>See the payment options you're eligible for before you commit. No surprises at checkout.</p><a routerLink="/products">Shop with confidence <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></article>
          </div>
        </section>

        <section class="faq-section">
          <div class="faq-intro"><p class="eyebrow">A FEW GOOD QUESTIONS</p><h2>Good to know.</h2><p>Clear answers to help you take your next step with confidence.</p></div>
          <div class="faq-list">
            <details><summary>What is a TradeTrust score?<span aria-hidden="true"></span></summary><div class="faq-answer"><p>It’s a way to understand the payment and account signals that contribute to your financial profile. The score preview on this page is an illustration, not a live assessment.</p></div></details>
            <details><summary>How does buy now, pay later work?<span aria-hidden="true"></span></summary><div class="faq-answer"><p>Eligible payment options are shown during checkout. Available plans can depend on your profile and the purchase, so review the terms shown before you place an order.</p></div></details>
            <details><summary>Does checking my profile affect my credit?<span aria-hidden="true"></span></summary><div class="faq-answer"><p>TradeTrust’s profile view is designed to help you understand your progress. It is not a credit bureau enquiry or a substitute for advice from a qualified financial professional.</p></div></details>
          </div>
        </section>

        <section class="cta-band home-cta"><div><p class="eyebrow">A FRESH START, OR A STRONGER NEXT STEP</p><h2>Your progress<br />starts <em>here.</em></h2></div><a class="button button-light" routerLink="/signup">Create your free profile <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></section>
      </main>

      <footer class="marketing-footer home-footer">
        <div class="footer-brand-column"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><p>Clear credit. Confident choices.</p><span class="footer-copyright">© TradeTrust</span></div>
        <div class="footer-column"><h2>Product</h2><a routerLink="/products">Marketplace</a><a routerLink="/signup">Build your profile</a><a href="#how-it-works">How it works</a></div>
        <div class="footer-column"><h2>Company</h2><a href="#trust">Our approach</a><a routerLink="/login">Your account</a><a href="#features">What you can do</a></div>
        <div class="footer-column"><h2>Support & legal</h2><a routerLink="/faq">FAQ</a><a routerLink="/help">Help Centre</a><a routerLink="/returns">Returns</a><a routerLink="/shipping">Shipping</a><a routerLink="/terms">Terms</a><a routerLink="/privacy">Privacy</a></div>
        <form class="footer-newsletter" (submit)="keepNewsletterLocal($event)">
          <label for="newsletter-email">A note when something new lands.</label>
          <div><input id="newsletter-email" type="email" placeholder="Email address" autocomplete="email" disabled aria-describedby="newsletter-note" /><button type="submit" disabled aria-label="Newsletter signup unavailable"><svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button></div>
          <small id="newsletter-note">Newsletter signup is not connected yet.</small>
        </form>
      </footer>
    </div>
  `
})
export class HomeComponent implements AfterViewInit, OnDestroy {
  @ViewChild('heroVisual') heroVisual?: ElementRef<HTMLElement>;
  @ViewChild('trustStats') trustStats?: ElementRef<HTMLElement>;
  @ViewChild('timeline') timeline?: ElementRef<HTMLElement>;

  scoreValue = 0;
  menuOpen = false;
  headerScrolled = false;
  private observer?: IntersectionObserver;
  private scoreFrame = 0;
  private reducedMotion = false;

  ngAfterViewInit(): void {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.heroVisual?.nativeElement.classList.add('is-active');
    if (this.reducedMotion) {
      this.scoreValue = 742;
      this.setStatValues();
      this.trustStats?.nativeElement.classList.add('is-revealed');
      this.timeline?.nativeElement.classList.add('is-revealed');
      return;
    }

    this.animateScore();
    this.observeSections();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    cancelAnimationFrame(this.scoreFrame);
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.headerScrolled = window.scrollY > 20;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  tiltCard(event: MouseEvent): void {
    if (this.reducedMotion || window.matchMedia('(pointer: coarse)').matches) return;
    const bounds = this.heroVisual?.nativeElement.getBoundingClientRect();
    if (!bounds) return;
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    this.heroVisual?.nativeElement.style.setProperty('--tilt-x', `${-y * 12}deg`);
    this.heroVisual?.nativeElement.style.setProperty('--tilt-y', `${x * 12}deg`);
  }

  resetTilt(): void {
    this.heroVisual?.nativeElement.style.setProperty('--tilt-x', '0deg');
    this.heroVisual?.nativeElement.style.setProperty('--tilt-y', '0deg');
  }

  moveSpotlight(event: MouseEvent): void {
    if (window.matchMedia('(pointer: coarse)').matches || this.reducedMotion) return;
    const card = event.currentTarget as HTMLElement;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--spotlight-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--spotlight-y', `${event.clientY - bounds.top}px`);
  }

  keepNewsletterLocal(event: SubmitEvent): void {
    event.preventDefault();
  }

  private animateScore(): void {
    const start = performance.now();
    const duration = 1400;
    const update = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.scoreValue = Math.round(742 * eased);
      if (progress < 1) this.scoreFrame = requestAnimationFrame(update);
    };
    this.scoreFrame = requestAnimationFrame(update);
  }

  private observeSections(): void {
    if (!('IntersectionObserver' in window)) {
      this.setStatValues();
      this.trustStats?.nativeElement.classList.add('is-revealed');
      this.timeline?.nativeElement.classList.add('is-revealed');
      this.timeline?.nativeElement.querySelectorAll('.reveal-on-scroll').forEach(element => element.classList.add('is-visible'));
      return;
    }

    this.observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target as HTMLElement;
        element.classList.add('is-visible');
        if (element === this.trustStats?.nativeElement) {
          this.setStatValues();
          element.classList.add('is-revealed');
        }
        if (element === this.timeline?.nativeElement) element.classList.add('is-revealed');
        this.observer?.unobserve(element);
      }
    }, { threshold: 0.18 });

    if (this.trustStats) this.observer.observe(this.trustStats.nativeElement);
    if (this.timeline) this.observer.observe(this.timeline.nativeElement);
    this.timeline?.nativeElement.querySelectorAll('.reveal-on-scroll').forEach(element => this.observer?.observe(element));
  }

  private setStatValues(): void {
    this.trustStats?.nativeElement.querySelectorAll<HTMLElement>('[data-count-target]').forEach(element => {
      const target = Number(element.dataset['countTarget']);
      if (this.reducedMotion) {
        element.textContent = String(target);
        return;
      }
      const start = performance.now();
      const duration = 900;
      const update = (now: number) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = String(Math.round(target * eased));
        if (progress < 1) requestAnimationFrame(update);
      };
      requestAnimationFrame(update);
    });
  }
}
