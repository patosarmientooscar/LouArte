// Everything editable lives here.
export const CONFIG = {
  name: 'Lourenço Duarte Fernandes',
  email: 'lourencodfernandes@icloud.com',
  instagram: 'https://www.instagram.com/bylouarte/',
  tiktok: 'https://www.tiktok.com/@bylouarte',
  gallery: 'https://louarte.pixieset.com/lourencossportsphotographyportfolio/',
  // Address of the form service (Formspree, Basin...). Empty: the button opens an email with the fields filled in.
  formService: '',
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

// How we work (ribbon.js): 18 photos from photos/card, in this order: football, basketball, volleyball, football...
// The order decides which of the three streams a photo joins, and 18 must divide the ring (SET.ring, 36 cards).
export const RIBBON = ['37', '05', '09', '31', '49', '18', '23', '57', '20', '34', '56', '15', '38', '47', '12', '22', '54', '11'];

// Hero: one photo at a time, its player cut out (photos/front/front-ID.webp, same size in pixels as the photo) and standing
// in front of the heading. Values measured on a 1440 x 900 screen, below the white bar:
//   w    width the photo is shown at          cx  the player's centre in the original photo (x, px)
//   dy   where the photo's top edge sits       dark  black laid over photo and player alike (0..1)
//   keep the face and the ball in the original [x0, y0, x1, y1]: never cut by the edge of the screen
// main.js scales these to every screen and keeps the photo covering it, with the gallery stamp out of view.
export const HERO = [
  { id: '38', w: 1560, cx: 735, dy: -330, dark: .22, keep: [700, 360, 920, 620] },
  { id: '57', w: 1560, cx: 740, dy: -745, dark: .35, keep: [580, 820, 900, 1090] },
  { id: '15', w: 1900, cx: 905, dy: -100, dark: .22, keep: [830, 210, 1010, 370] },
  { id: '05', w: 1700, cx: 690, dy: -15, dark: .22, keep: [540, 150, 930, 540] },
  { id: '07', w: 1900, cx: 895, dy: -100, dark: .22, keep: [860, 200, 1040, 380] },
];

// id = photo number, x/y = what to keep in frame when a photo is cropped to a 4:5 card (percent).
const P = (id, alt, x = 50, y = 50) => ({ id, alt, x, y });
export const PHOTOS = {
  football: [
    P('37', 'Quarterback number 10 points downfield while carrying the ball'), P('31', 'Player 15 in profile, the field reflected in his visor', 62),
    P('26', 'Number 41 looks down between plays'), P('36', 'Quarterback number 10 escapes a tackle on the blue turf'),
    P('34', 'A player with eye black smiles on the sideline'), P('38', 'Number 10 leaps with one arm raised in front of the stands', 62),
    P('23', 'Gold helmet and mirrored visor against a clear sky', 62), P('25', 'Number 85 celebrates over an opponent'),
    P('22', 'Black and white frame of a player tucking the ball away'), P('44', 'Number 56 laughs behind his visor'),
    P('35', 'Quarterback winds up for a warm-up throw', 50, 40), P('30', 'The line set before the snap, referee behind'),
    P('24', 'Number 4 looks across the field', 45), P('33', 'Number 97 with eye black smeared across his face'),
    P('41', 'Two players shake hands before kickoff'), P('27', 'A receiver pulls in a catch at the sideline', 55)],
  basketball: [
    P('00', 'A player rises to the rim for a one-handed dunk'), P('05', 'Two-handed dunk, seen from below the backboard', 42),
    P('57', 'Number 0 glides toward the basket'), P('47', 'Number 20 shoots over a defender'),
    P('49', 'Number 14 laughs during warm-up'), P('01', 'A player hangs in the air before a dunk, teammates watching'),
    P('56', 'Number 21 stretches for a layup past two defenders'), P('54', 'Number 6 dribbles up the court', 50, 60),
    P('07', 'A dunk attempt under teal rafters', 52), P('45', 'Number 14 takes a jump shot over a defender', 50, 20),
    P('52', 'Number 22 brings the ball up the floor'), P('51', 'A hard drive below the scoreboard'),
    P('03', 'Number 5 from behind, facing the flag', 35), P('53', 'Number 6 sets up a shot in front of the crowd'),
    P('48', 'Number 14 looks for the basket under pressure'), P('06', 'A jump shot over an outstretched hand in practice')],
  volleyball: [
    P('09', 'A hitter hangs above the net, ball overhead', 50, 10), P('18', 'Number 16 screams after a point'),
    P('20', 'Two blockers rise against a hitter under the flag'), P('15', 'A jump serve at full stretch', 55),
    P('11', 'A player in gold, focused between points', 50, 60), P('13', 'A hitter loads her arm in front of the scoreboard', 50, 30),
    P('14', 'The team huddles and shouts after a point'), P('17', 'An attack at the net against a block'),
    P('12', 'A server holds the ball, seen from behind'), P('10', 'Number 14 with the scoreboard glowing behind her', 50, 60),
    P('19', 'Two players celebrate at the net', 55), P('21', 'A player walks past the flag', 55)],
};
