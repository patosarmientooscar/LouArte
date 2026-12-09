// Everything editable lives here.
export const CONFIG = {
  name: 'Lourenço Duarte Fernandes',
  email: 'lourencodfernandes@icloud.com',
  instagram: 'https://www.instagram.com/bylouarte/',
  tiktok: 'https://www.tiktok.com/@bylouarte',
  // the contact form sends through Web3Forms: the free key that web3forms.com emails to Lourenço's address (it is meant to sit in the page)
  formKey: 'f71180bd-ab0e-4a0e-a4b7-e70ade07b1a1',
  gallery: 'https://louarte.pixieset.com/lourencossportsphotographyportfolio/',
  // false = preview photos in photos/. true = large photos in photos/full/ (run tools/get-photos first);
  // the cards then use the mid-size copies in photos/card/, made from the large ones without the gallery stamp.
  hd: true,
  stamp: 116,               // pixels of gallery stamp at the foot of every large photo, cropped away everywhere
  heroEvery: 4000,          // ms each hero photo stays
  heroSlide: 1100,          // ms the change of photo takes
};

// Editing: the photo that is picked, cropped and coloured. 'before' empty = the unedited look is simulated from 'after'.
// To show a real pair, put the unedited file here (same framing as 'after').
export const EDIT = { id: '37', after: 'photos/full/37.jpg', before: '' };

// How we work (ribbon.js): photos from photos/card, in this order: football, basketball, volleyball, track, football...
// The order decides which of the four streams a photo joins, so the list is always a multiple of four (track has four photos: 60 is there twice).
export const RIBBON = ['37', '05', '09', '62', '31', '57', '18', '60', '23', '49', '20', '63', '64', '56', '15', '61', '38', '47', '12', '60'];
// Selected work: the photo on each card (from the list above), in the order of the sports
export const COVERS = ['37', '57', '09', '62'];

// Hero: one photo at a time, its athlete cut out (photos/front/front-ID.webp, same size in pixels as the photo) and standing
// in front of the heading. Values measured on a 1440 x 816 area:
//   size the photo's own pixels (photos/hero-m has the same photos at 70% for phones: the numbers here stay the same)
//   m    phone: [zoom, x, y], the point of the photo that goes to the middle of the screen
//   w    width the photo is shown at          cx  the athlete's centre in the photo (x, px)
//   dy   where the photo's top edge sits      keep  the face and the ball [x0, y0, x1, y1]: never cut by the edge of the screen
//   wide: only on computers (on a phone this close-up would cover the whole heading)
// main.js scales these to every screen and keeps the photo covering it.
//   over the words that stand in front of the athlete on this photo: 0 BUILT, 1 FOR, 2 THE, 3 MOMENT (overM: on a phone)
//   lift a part of the athlete [x0, y0, x1, y1] that stands in front of everything, without the outline over it
// The heading's gold, the same as "legendary" (.rb-gold in ribbon.css). band: length of one round of tones, in heights of a capital.
// edge: thickness of the line that is left of a letter over the athlete, against the size of the type. veil: how much gold is left inside that line
export const GOLD = { band: 4.4, edge: .018, veil: .2, tones: [[0, '#a86a08'], [.14, '#d99a1c'], [.3, '#f6c945'], [.45, '#dfa022'], [.6, '#a9690a'], [.76, '#e0a324'], [.88, '#f3c23c'], [1, '#a86a08']] };
export const HERO = [
  { id: '38', over: [], overM: [3], size: [2048, 1638], m: [1, 925, 819], w: 1560, cx: 985, dy: -250, keep: [930, 480, 1180, 830], alt: 'Number 10 leaps with one arm raised in front of the stands' },
  { id: '22', over: [1], overM: [0, 2, 3], size: [2048, 1582], m: [1, 1140, 791], w: 1440, cx: 1120, dy: 0, keep: [900, 170, 1420, 800], alt: 'Black and white frame of a player tucking the ball away' },
  { id: '60', lift: [696, 560, 868, 850], over: [], overM: [2, 3], size: [2048, 1538], m: [1, 1085, 769], w: 1440, cx: 1080, dy: -225, keep: [700, 350, 1200, 700], alt: 'Sprinters leave the blocks, the one in gold in front' },
  { id: '64', over: [1], overM: [1, 2, 3], size: [1762, 1410], m: [1, 1030, 705], w: 1560, cx: 985, dy: -330, keep: [620, 290, 1290, 620], alt: 'A receiver pulls in the ball with a defender stretching for it' },
  { id: '65', over: [0, 1, 3], overM: [], wide: true, size: [1638, 2048], m: [1, 880, 1024], w: 1440, cx: 819, dy: -500, keep: [900, 1000, 1330, 1300], alt: 'A player with eye black stares at the field from the bench' },
  { id: '67', over: [0], overM: [2, 3], size: [2048, 1152], m: [1, 615, 576], w: 1440, cx: 1024, dy: 0, keep: [320, 400, 1000, 900], alt: 'A player on the floor, his teammates around him' },
];

// id = photo number, x/y = what to keep in frame when a photo is cropped to a 4:5 card (percent).
// stamp: 0 for the photos he sent without the gallery stamp
const NO_STAMP = new Set(['60', '61', '62', '63', '64', '65', '67']);
const P = (id, alt, x = 50, y = 50) => ({ id, alt, x, y, stamp: NO_STAMP.has(id) ? 0 : CONFIG.stamp });
export const PHOTOS = {
  football: [
    P('37', 'Quarterback number 10 points downfield while carrying the ball'), P('31', 'Player 15 in profile, the field reflected in his visor', 62),
    P('26', 'Number 41 looks down between plays'), P('36', 'Quarterback number 10 escapes a tackle on the blue turf'),
    P('34', 'A player with eye black smiles on the sideline'), P('38', 'Number 10 leaps with one arm raised in front of the stands', 62),
    P('23', 'Gold helmet and mirrored visor against a clear sky', 62), P('25', 'Number 85 celebrates over an opponent'),
    P('22', 'Black and white frame of a player tucking the ball away'), P('44', 'Number 56 laughs behind his visor'),
    P('35', 'Quarterback winds up for a warm-up throw', 50, 40), P('30', 'The line set before the snap, referee behind'),
    P('24', 'Number 4 looks across the field', 45), P('33', 'Number 97 with eye black smeared across his face'),
    P('41', 'Two players shake hands before kickoff'),  P('64', 'A receiver pulls in the ball with a defender stretching for it', 60), P('65', 'A player with eye black stares at the field from the bench', 50, 40)],
  basketball: [
    P('00', 'A player rises to the rim for a one-handed dunk'), P('05', 'Two-handed dunk, seen from below the backboard', 42),
    P('57', 'Number 0 glides toward the basket'), P('47', 'Number 20 shoots over a defender'),
    P('49', 'Number 14 laughs during warm-up'), P('01', 'A player hangs in the air before a dunk, teammates watching'),
    P('56', 'Number 21 stretches for a layup past two defenders'), P('54', 'Number 6 dribbles up the court', 50, 60),
    P('07', 'A dunk attempt under teal rafters', 52), P('45', 'Number 14 takes a jump shot over a defender', 50, 20),
    P('52', 'Number 22 brings the ball up the floor'), P('51', 'A hard drive below the scoreboard'),
    P('03', 'Number 5 from behind, facing the flag', 35), P('53', 'Number 6 sets up a shot in front of the crowd'),
    P('48', 'Number 14 looks for the basket under pressure'), P('06', 'A jump shot over an outstretched hand in practice'),
    P('67', 'A player on the floor, his teammates around him', 20)],
  volleyball: [
    P('09', 'A hitter hangs above the net, ball overhead', 50, 10), P('18', 'Number 16 screams after a point'),
    P('20', 'Two blockers rise against a hitter under the flag'), P('15', 'A jump serve at full stretch', 55),
    P('11', 'A player in gold, focused between points', 50, 60), P('13', 'A hitter loads her arm in front of the scoreboard', 50, 30),
    P('14', 'The team huddles and shouts after a point'), P('17', 'An attack at the net against a block'),
    P('12', 'A server holds the ball, seen from behind'), P('10', 'Number 14 with the scoreboard glowing behind her', 50, 60),
    P('19', 'Two players celebrate at the net', 55), P('21', 'A player walks past the flag', 55)],
  track: [
    P('60', 'Sprinters leave the blocks, the one in gold in front', 50), P('62', 'A high jumper arches over the bar, arms wide', 42),
    P('63', 'A high jumper clears the bar on his back', 45), P('61', 'A runner in gold waits by the track in the last sun', 50)],
};
