// ---------- All the matches (demo data - change them to anything you like) ----------
// Both pages use this one list:
//   - the home page shows a card for each match
//   - the tickets page shows the match you clicked
// "id" goes into the link, e.g. tickets.html?match=derby
export const MATCHES = [
  {
    id: 'derby',
    title: 'Kathmandu Derby',
    competition: 'Nepal Super League',
    home: 'Himalayan Lions',
    away: 'Valley Rangers',
    date: 'Sat 20 Dec',
    time: '20:00',
    from: 500,
  },
  {
    id: 'cup-semi',
    title: 'Cup Semi-final',
    competition: 'National Cup · Semi-final',
    home: 'Everest United',
    away: 'Himalayan Lions',
    date: 'Sun 4 Jan',
    time: '18:30',
    from: 800,
  },
  {
    id: 'league-14',
    title: 'Matchday 14',
    competition: 'Nepal Super League',
    home: 'Valley Rangers',
    away: 'Lakeside FC',
    date: 'Sat 10 Jan',
    time: '16:00',
    from: 500,
  },
  {
    id: 'friendly',
    title: 'Charity Friendly',
    competition: 'Charity Friendly',
    home: 'Legends XI',
    away: 'Stars XI',
    date: 'Sat 24 Jan',
    time: '15:00',
    from: 300,
  },
];

// Find the match from the web address (?match=...).
// If there is no ?match= or it is wrong, use the first match.
export function matchFromAddress() {
  const id = new URLSearchParams(window.location.search).get('match');
  return MATCHES.find((match) => match.id === id) || MATCHES[0];
}