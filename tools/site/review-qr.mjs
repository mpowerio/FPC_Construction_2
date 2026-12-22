// QR code for GOOGLE_REVIEW_URL, drawn as inline SVG so it stays sharp at any size and loads nothing.
// ROWS is the 29 x 29 code (version 3, error correction M), one hex number per row, leftmost module first.
// If the review link changes, make a new code. tools/site/reviews.browser.mjs reads the code off the
// rendered page and fails unless it says exactly GOOGLE_REVIEW_URL.
const SIZE = 29;
const QUIET = 4; // blank modules around the code; scanners need them
const ROWS = [
  '1fcd977f',  '104a2841',  '1750545d',  '175bf15d',  '1756165d',  '10557941',
  '1fd5557f',  '001b7700',  '17c6ea7c',  '14ad51f1',  '1cefe930',  '1634425a',
  '1c5d310c',  '11b499f1',  '1352f91c',  '19b49112',  '05f640ac',  '14af0ff5',
  '11683544',  '15377262',  '16de29f7',  '001df11f',  '1fcbf95c',  '105ba311',
  '175b61f4',  '1754bb0f',  '1751ff5e',  '104475aa',  '1fdae0f4',
];
export function reviewQr(label) {
  let d = '';
  ROWS.forEach((hex, y) => {
    const bits = parseInt(hex, 16).toString(2).padStart(SIZE, '0');
    for (const run of bits.matchAll(/1+/g)) d += `M${run.index + QUIET} ${y + QUIET}h${run[0].length}v1h-${run[0].length}z`;
  });
  const box = SIZE + QUIET * 2;
  return `<svg class="review-qr" viewBox="0 0 ${box} ${box}" width="222" height="222" role="img" aria-label="${label}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${box}v${box}H0z"/><path fill="#0f1a2e" d="${d}"/></svg>`;
}
