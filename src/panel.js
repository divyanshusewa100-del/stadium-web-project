import { matchFromAddress } from './matches.js';

const CURRENCY = 'NPR';

// ---------- The match you clicked on the home page ----------
// matchFromAddress() reads ?match=... from the web address
const MATCH = matchFromAddress();
document.title = `${MATCH.home} vs ${MATCH.away} · AasanX`;

// ---------- What each seat colour means ----------
const LEGEND = [
  { color: '#c0392b', label: 'Available: Lower & Upper' },
  { color: '#2a4d9b', label: 'Available: Middle' },
  { color: '#d4a017', label: 'Available: VIP Box' },
  { color: '#7b4a2e', label: 'Available: Skybox (leather)' },
  { color: '#f2f2f2', label: 'Available: Mosaic letters' },
  { color: '#4a4a4a', label: 'Taken' },
  { color: '#2ecc71', label: 'Your seat' },
];

// Small helper: turn 1500 into "NPR 1,500"
function money(amount) {
  return `${CURRENCY} ${amount.toLocaleString()}`;
}

// Which gate to use - stand letter + tier number (e.g. "N3" = North, Upper)
function gateFor(info) {
  if (info.gate) return info.gate; // skyboxes have their own gate
  if (info.stand === 'VIP Box') return 'VIP';
  const tierNumber = { Lower: 1, Middle: 2, Upper: 3 }[info.tier];
  return info.stand[0] + tierNumber;
}

// The small line above the title ("West Stand · Upper tier" or "VIP · Level 2")
function placeOf(info) {
  return info.isSkybox ? 'VIP · Level 2' : `${info.stand} · ${info.tier} tier`;
}

// The big title ("Block 313" or "Skybox 12")
function titleOf(info) {
  return info.isSkybox ? `Skybox ${info.number}` : `Block ${info.number}`;
}

// The ticket card (preview picture is optional)
function ticketHTML(info, seat, preview) {
  const picture = preview
    ? `<img class="ticket-view" src="${preview}" alt="View from Row ${seat.row}, Seat ${seat.seat}">`
    : '';

  return `
    <div class="ticket">
      ${picture}
      <div class="ticket-main">
        <div class="ticket-label">${placeOf(info)}</div>
        <div class="ticket-block">${titleOf(info)}</div>

        <div class="ticket-grid">
          <div><div class="ticket-key">Row</div><div class="ticket-value">${seat.row}</div></div>
          <div><div class="ticket-key">Seat</div><div class="ticket-value">${seat.seat}</div></div>
          <div><div class="ticket-key">Gate</div><div class="ticket-value">${gateFor(info)}</div></div>
        </div>

        <div class="ticket-bottom">
          <div class="ticket-price">${money(info.price)}</div>
          <div class="barcode" aria-hidden="true"></div>
        </div>
      </div>
    </div>
  `;
}

// ---------- Create the side panel ----------
export function createPanel() {
  const panel = document.createElement('aside');
  panel.id = 'side-panel';
  document.body.appendChild(panel);

  // The match card at the top (always shown)
  function matchHTML() {
    return `
      <div class="panel-match">
        <a href="/" style="display:inline-block; margin-bottom:10px; font-size:13px; font-weight:700; color:#1a9e8e; text-decoration:none">← Back to AasanX</a>
        <div class="panel-label">${MATCH.competition}</div>
        <div class="panel-title">${MATCH.title}</div>
        <div class="panel-sub">${MATCH.home} vs ${MATCH.away}</div>
        <div class="panel-sub">${MATCH.date} · ${MATCH.time} · Grand Arena</div>
      </div>
    `;
  }

  // The colour legend at the bottom (always shown)
  function legendHTML() {
    const rows = LEGEND.map(
      (item) => `
        <div class="legend-row">
          <span class="legend-swatch" style="background:${item.color}; border:1px solid #ddd"></span>
          ${item.label}
        </div>`
    ).join('');
    return `<div class="panel-legend"><div class="panel-label">Seat colours</div>${rows}</div>`;
  }

  // Draw the panel: match + the middle part (changes) + legend
  // "actions" connects buttons (data-action="...") to functions
  function render(bodyHTML, actions = {}) {
    panel.innerHTML = matchHTML() + `<div class="panel-body">${bodyHTML}</div>` + legendHTML();

    for (const name in actions) {
      const button = panel.querySelector(`[data-action="${name}"]`);
      if (button) button.onclick = actions[name];
    }
  }

  // ---------- The different things the panel can show ----------
  return {
    // Nothing chosen yet
    showStart() {
      render(`
        <div class="panel-step">Step 1 of 3</div>
        <div class="panel-heading">Pick a block</div>
        <div class="panel-sub">Click any coloured block, or a glass VIP skybox, to see its seats and prices.</div>
      `);
    },

    // A block (section) or skybox is chosen - with a close-up button
    showSection(info, actions) {
      const heading = info.isSkybox ? titleOf(info) : info.stand;
      const details = info.isSkybox
        ? `${placeOf(info)} · Gate ${gateFor(info)}`
        : `${info.tier} tier · Block ${info.number} · Gate ${gateFor(info)}`;
      const hint = info.isSkybox ? 'Now tap a leather armchair to choose it.' : 'Now tap a seat to choose it.';

      render(
        `
        <div class="panel-step">Step 2 of 3</div>
        <div class="panel-heading">${heading}</div>
        <div class="panel-sub">${details}</div>
        <div class="panel-sub">● ${info.availableSeats} of ${info.totalSeats} seats left</div>
        <div class="panel-price">${money(info.price)}</div>
        <div class="panel-hint">${hint}</div>
        <button class="panel-button secondary" data-action="closeup">🔍 Close-up of the seats</button>
      `,
        actions
      );
    },

    // An available seat is chosen - ticket with view preview and buttons
    showSeat(info, seat, preview, actions) {
      render(
        `
        <div class="panel-step">Step 3 of 3 · Your ticket</div>
        ${ticketHTML(info, seat, preview)}
        <button class="panel-button secondary" data-action="closeup">🔍 Close-up of this seat</button>
        <button class="panel-button secondary" data-action="view">👁 Fly into this seat</button>
        <button class="panel-button" data-action="book">Book this seat</button>
      `,
        actions
      );
    },

    // A taken seat was clicked
    showTaken(info, seat) {
      render(`
        <div class="panel-step">Step 2 of 3</div>
        <div class="panel-heading">Row ${seat.row} · Seat ${seat.seat}</div>
        <div class="panel-sub">${placeOf(info)} · ${titleOf(info)}</div>
        <div class="panel-taken">Sorry, this seat is taken.</div>
        <div class="panel-hint">Please choose another seat.</div>
      `);
    },

    // Looking at the pitch from the seat
    showSeatView(info, seat, actions) {
      render(
        `
        <div class="panel-step">Your view from</div>
        ${ticketHTML(info, seat, null)}
        <div class="panel-hint">Drag to look around. Would you book this view?</div>
        <button class="panel-button secondary" data-action="back">↩ Back to seat</button>
        <button class="panel-button" data-action="book">Book this seat</button>
      `,
        actions
      );
    },

    // The "Book" button was pressed
    showBooked(info, seat, preview) {
      render(`
        <div class="panel-success">✓ Seat held for you</div>
        ${ticketHTML(info, seat, preview)}
        <div class="panel-hint">Checkout is coming soon (Version 2).</div>
      `);
    },
  };
}