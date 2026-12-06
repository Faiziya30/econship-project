import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="not-found" role="main">
      <p class="eyebrow">404 · Page unavailable</p>
      <h1>That page moved.</h1>
      <p>The link may be outdated, or the page may no longer be available.</p>
      <a class="button button-green" routerLink="/">Back to TradeTrust</a>
    </main>
  `,
  styles: [`
    .not-found{min-height:70vh;display:grid;place-content:center;text-align:center;padding:32px}.not-found h1{font-family:Fraunces,serif;font-size:clamp(44px,8vw,72px);margin:8px 0}.not-found p{margin:0 auto 24px;max-width:520px;color:var(--muted)}.eyebrow{color:var(--emerald-text)!important}
  `]
})
export class NotFoundComponent {}
