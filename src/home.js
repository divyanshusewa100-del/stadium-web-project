import './home.css';

// ---------- The matches (demo data - change them to anything you like) ----------
// "id" is added to the link, so the tickets page can know which match was chosen
const MATCHES = [
  { id: 'derby', competition: 'Nepal Super League', home: 'Himalayan Lions', away: 'Valley Rangers', date: 'Sat 20 Dec', time: '20:00', from: 500 },
  { id: 'cup-semi', competition: 'National Cup · Semi-final', home: 'Everest United', away: 'Himalayan Lions', date: 'Sun 4 Jan', time: '18:30', from: 800 },
  { id: 'league-14', competition: 'Nepal Super League', home: 'Valley Rangers', away: 'Lakeside FC', date: 'Sat 10 Jan', time: '16:00', from: 500 },
  { id: 'friendly', competition: 'Charity Friendly', home: 'Legends XI', away: 'Stars XI', date: 'Sat 24 Jan', time: '15:00', from: 300 },
];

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