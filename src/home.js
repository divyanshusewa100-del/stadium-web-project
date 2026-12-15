import './home.css';
import { MATCHES } from './matches.js';

// Turn 1500 into "NPR 1,500"
function money(amount) {
  return `NPR ${amount.toLocaleString()}`;
}

// Build one card for each match
const list = document.querySelector('#match-list');

list.innerHTML = MATCHES.map(
  (match) => `
    <article class="match-card">
      <div class="match-competition">${match.competition}</div>
      <div class="match-teams">
        <span>${match.home}</span>
        <span class="match-vs">vs</span>
        <span>${match.away}</span>
      </div>
      <div class="match-date">${match.date} · ${match.time} · Grand Arena</div>
      <div class="match-bottom">
        <span class="match-price">From ${money(match.from)}</span>
        <a class="button primary small" href="/tickets.html?match=${match.id}">Choose seats</a>
      </div>
    </article>
  `
).join('');