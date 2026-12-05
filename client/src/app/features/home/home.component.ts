import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="marketing">
      <header class="marketing-header">
        <a class="brand" routerLink="/" aria-label="TradeTrust home">
          <span class="brand-mark">T</span><span>tradetrust</span>
        </a>
        <nav class="marketing-nav" aria-label="Main navigation">
          <a routerLink="/products">Marketplace</a>
          <a href="#how-it-works">How it works</a>
          <a href="#trust">Trust, by design</a>
        </nav>
        <div class="header-actions">
          <a class="text-link" routerLink="/login">Sign in</a>
          <a class="button button-dark" routerLink="/signup">Create account <span>↗</span></a>
        </div>
      </header>

      <main>
        <section class="hero">
          <div class="hero-copy">
            <p class="eyebrow"><span class="pulse-dot"></span> A smarter way to build financial trust</p>
            <h1>Good choices<br />should <em>count.</em></h1>
            <p class="hero-lede">
              Trade confidently today. Your real payment habits help create the credit story
              you deserve.
            </p>
            <div class="hero-actions">
              <a class="button button-green" routerLink="/signup">Build your profile <span>↗</span></a>
              <a class="button button-outline" routerLink="/products">Explore the marketplace</a>
            </div>
            <div class="hero-proof">
              <div class="avatar-stack"><span>J</span><span>A</span><span>M</span><span>+</span></div>
              <p><strong>Small steps. Stronger trust.</strong><br />A clearer view of your financial momentum.</p>
            </div>
          </div>
          <div class="hero-art" aria-label="Illustration of a credit profile dashboard">
            <div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div>
            <div class="art-card score-card">
              <div class="score-card-top"><span>YOUR CREDIT PROFILE</span><span class="score-period">PREVIEW</span></div>
              <div class="score-card-main"><strong>—</strong><span class="score-change">Connect your account</span></div>
              <div class="score-meter"><span></span></div>
              <div class="score-card-foot"><span>Your history, over time</span><span>Profile-linked</span></div>
              <div class="mini-chart"><span class="chart-preview">Your score trend appears as your profile grows.</span></div>
              <div class="chart-labels"><span>HABITS</span><span>HISTORY</span><span>PROGRESS</span></div>
            </div>
            <div class="art-card insight-card"><span class="insight-icon">↗</span><span><b>Profile insights</b><small>Understand the signals behind your score</small></span></div>
            <div class="art-card payment-card"><span class="payment-symbol">✓</span><span><b>Flexible checkout</b><small>Options that fit your score</small></span></div>
            <div class="art-caption"><span class="caption-line"></span>YOUR PROGRESS, MADE VISIBLE</div>
          </div>
          <div class="hero-side-note">FINANCIAL CONFIDENCE, ONE DECISION AT A TIME</div>
        </section>

        <section class="trust-strip" id="trust">
          <span>BUILT FOR BETTER DECISIONS</span>
          <div><i>01</i> Transparent scoring</div><div><i>02</i> Flexible checkout</div><div><i>03</i> Progress that compounds</div>
        </section>

        <section class="section-intro" id="how-it-works">
          <div><p class="eyebrow">YOUR TRUST, YOUR TERMS</p><h2>More than a number.<br /><em>A better way forward.</em></h2></div>
          <p>Every responsible choice tells a story. TradeTrust helps you understand yours and put it to work.</p>
        </section>
        <section class="feature-grid">
          <article class="feature-card"><span class="feature-index">01 / KNOW</span><div class="feature-icon">◒</div><h3>See the whole picture</h3><p>Understand the signals behind your score, from payment habits to your purchase history.</p><a routerLink="/signup">Explore your profile <span>↗</span></a></article>
          <article class="feature-card feature-card-dark"><span class="feature-index">02 / GROW</span><div class="feature-icon">↗</div><h3>Make progress count</h3><p>Clear, practical steps help you build stronger habits and a more complete credit profile.</p><a routerLink="/signup">Find your next step <span>↗</span></a></article>
          <article class="feature-card"><span class="feature-index">03 / CHOOSE</span><div class="feature-icon">⌁</div><h3>Check out with clarity</h3><p>See the payment options you're eligible for before you commit. No surprises at checkout.</p><a routerLink="/products">Shop with confidence <span>↗</span></a></article>
        </section>
        <section class="cta-band"><div><p class="eyebrow">A FRESH START, OR A STRONGER NEXT STEP</p><h2>Your progress<br />starts <em>here.</em></h2></div><a class="button button-light" routerLink="/signup">Create your free profile <span>↗</span></a></section>
      </main>
      <footer class="marketing-footer"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><span>Clear credit. Confident choices.</span><span>© TradeTrust</span></footer>
    </div>
  `
})
export class HomeComponent {}
