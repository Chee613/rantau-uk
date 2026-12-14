/*
  The shot list. Every shot is a place for the camera, a lens, a time of day and a spot for the wau.
    cam, look   [x, y, d] in the world (d is how far along the journey, see common.js); camM, lookM for phones
    fov         the lens: small numbers are long lenses (zoomed in), big numbers wide ones; fovM for phones
    kite        where the wau flies on screen: [x, y] from -1 to 1, and its distance; kiteM for phones
    photo       a photograph instead of the world: where it is centred, how far it is enlarged, how soft, and where Mak stands in it
    tie         what the string is tied to; plate, dead, tug, tumble, cut, lie, friend: the winter scenes (see index.js)
  No three.js in here, so that the page can use the shot names before the world has loaded.
*/
export const LANE_X = 2;
export const LINE_Y = 27;
/** the eight history photographs */
export const PHOTOS = Array.from({ length: 8 }, (_, i) => ({ d: 930 + i * 30, x: 5.2 + (i % 2 ? 0.5 : -0.2), y: LINE_Y - 4.2 + Math.sin(i * 1.7) * 0.3 }));
const [first, last] = [PHOTOS[0], PHOTOS[7]];

export const SHOTS = {
  // 1. The string. Kelantan at dawn: Mak holds it, the child runs.
  hero: { cam: [0, 3.1, 0], look: [3.5, 7.4, 60], env: 'dawn', photo: { cx: 0.5, cy: 0.5, zoom: 1, cxM: 0.4, fig: { x: 0.305, y: 0.235, h: 0.1 } }, kite: [0.1, 0.46, 19], kiteM: [0.04, 0.56, 20], tie: 'mak' },
  mak: { cam: [4.9, 1.6, 33], look: [4.3, 2.75, 46], fov: 36, env: 'dawn', photo: { cx: 0.36, cy: 0.5, zoom: 1.85, zoomM: 1.15, cxM: 0.33, blur: 2.4, fig: { x: 0.31, y: 0.2, h: 0.36, xM: 0.31, yM: 0.04, hM: 0.52 } }, kite: [0.42, 0.5, 24], kiteM: [0.3, 0.6, 26], tie: 'mak' },
  // 2. Leaving. A dolly zoom: home stays the same size while the world stretches away from it. Then it is only a light.
  leave0: { cam: [-8.6, 3.2, 70.5], look: [-24, 4.5, 65.6], fov: 46, env: 'leave', photo: { src: 'dusk', cx: 0.74, cy: 0.5, zoom: 1.9, cxM: 0.72, zoomM: 1, fig: { x: 0.7, y: 0.305, h: 0.1 } }, kite: [0.7, 0.7, 24], kiteM: [0.5, 0.78, 34], tie: 'porch' },
  leave1: { cam: [13, 5.2, 80], look: [-24, 4.6, 65.6], fov: 19, fovM: 26, env: 'subuh', photo: { src: 'night', cx: 0.5, cy: 0.5, zoom: 1, cxM: 0.7, fig: { x: 0.7, y: 0.305, h: 0.1 } }, kite: [0.7, 0.68, 58], kiteM: [0.5, 0.76, 60], tie: 'porch' },
  leave2: { cam: [0, 15, 250], look: [-24, 5, 66], fov: 46, env: 'subuh', kite: [0.4, 0.5, 20], kiteM: [0.3, 0.6, 30], tie: 'porch' },
  turn: { cam: [-2, 22, 262], look: [-125, 17, 270], fov: 56, env: 'morning', kite: [0.1, 0.5, 20], kiteM: [0.1, 0.6, 30], tie: 'porch' },
  shore: { cam: [-2, 25, 268], look: [3, 12, 390], fov: 52, env: 'sea', kite: [0.5, 0.36, 20], kiteM: [0.3, 0.52, 28] },
  skim: { cam: [0, 2.6, 430], look: [0, 7.6, 520], fov: 66, env: 'sea', kite: [0.46, 0.42, 19], kiteM: [0.2, 0.52, 28] },
  cloud: { cam: [0, 42, 592], look: [0, 48, 690], fov: 44, env: 'cloud', kite: [0.56, 0.16, 24], kiteM: [0.1, 0.46, 32] },
  // 3. First winter. White cloud turns out to be snow; the string snaps; the wau falls.
  white: { cam: [0, 52, 660], look: [0, 52, 760], fov: 45, env: 'white', kite: [0.4, 0.2, 18], kiteM: [0.2, 0.5, 26] },
  street: { cam: [0, 52, 680], look: [0, 52, 780], fov: 45, env: 'winter', plate: 1, dead: 0.4, kite: [0.5, 0.34, 15], kiteM: [0.3, 0.5, 24] },
  snap: { cam: [0, 52, 682], look: [0, 52, 782], fov: 45, env: 'winter', plate: 1, dead: 1, tug: 1, kite: [0.46, 0.3, 14], kiteM: [0.3, 0.46, 22] },
  fall: { cam: [0, 52, 684], look: [0, 52, 784], fov: 45, env: 'winter', plate: 1, dead: 1, cut: 1, tumble: 1, kite: [0.1, -1.9, 14], kiteM: [0.1, -1.7, 22] },
  // 4. Someone stops. The wau lies in the snow; a stranger with a lamp; then the snow melts into spring.
  ground: { cam: [-0.9, 22.4, 771.2], look: [1.2, 16.7, 780.6], fov: 40, fovM: 52, env: 'winter', dead: 1, cut: 1, lie: 1, kite: [0.1, 0, 12], kiteM: [0, 0, 12] },
  help: { cam: [-1.2, 20.3, 770.4], look: [1.9, 17.5, 781.5], fov: 43, fovM: 54, env: 'winter', dead: 1, cut: 1, lie: 1, friend: 1, kite: [0.1, 0, 12], kiteM: [0, 0, 12] },
  lift: { cam: [0, 24, 772], look: [0, 33, 812], fov: 50, env: 'thaw', friend: 1, kite: [0.22, 0.2, 14], kiteM: [0.1, 0.4, 22] },
  network: { cam: [0, 34, 792], look: [0, 40, 880], fov: 48, env: 'britain', kite: [0.2, -0.1, 34], kiteM: [0.6, 0.76, 50] },
  // the photographs: a dead straight dolly, then into the last picture
  line0: { cam: [0, LINE_Y - 3.2, first.d - 15], look: [0.5, LINE_Y - 2.6, first.d + 40], camM: [5.1, LINE_Y - 3, first.d - 18], lookM: [5.1, LINE_Y - 11, first.d + 40], straight: true, env: 'golden', kite: [-0.1, 0.62, 34], kiteM: [0, 0.8, 60] },
  line7: { cam: [0, LINE_Y - 3.2, last.d - 15], look: [0.5, LINE_Y - 2.6, last.d + 40], camM: [5.1, LINE_Y - 3, last.d - 18], lookM: [5.1, LINE_Y - 11, last.d + 40], env: 'golden', kite: [-0.1, 0.62, 34], kiteM: [0, 0.8, 60] },
  inPhoto: { cam: [last.x - 0.75, last.y + 0.15, last.d - 4.9], look: [last.x + 0.05, last.y + 0.15, last.d], fov: 44, env: 'golden', kite: [-1.6, 1.4, 26], kiteM: [-1.6, 1.4, 30] },
  // above the clouds: the wau in close-up, part by part
  above: { cam: [0, 74, 1190], look: [0, 78, 1300], env: 'above', kite: [0.5, 0.2, 12.5], kiteM: [0.04, -0.36, 17] },
  spine: { cam: [2, 77, 1206], look: [0, 80, 1320], fov: 40, env: 'above', kite: [0.6, -0.02, 6.8], kiteM: [0, 0.42, 9] },
  bow: { cam: [-3, 79, 1216], look: [0, 81, 1330], fov: 40, env: 'above', kite: [0.48, -0.52, 5.4], kiteM: [0, 0.34, 9] },
  string: { cam: [3, 77, 1222], look: [0, 81, 1330], fov: 40, env: 'above', kite: [0.5, 0.42, 8.2], kiteM: [0, 0.56, 11] },
  moon: { cam: [-2, 78, 1228], look: [0, 80, 1330], fov: 40, env: 'above', kite: [0.6, 0.98, 5.8], kiteM: [0, 1.04, 8.6] },
  values: { cam: [0, 80, 1238], look: [0, 78, 1340], env: 'above', kite: [0.1, 0.78, 28], kiteM: [0.5, 0.78, 40] },
  dusk: { cam: [0, 66, 1262], look: [0, 60, 1400], env: 'dusk', kite: [0.4, 0.4, 16], kiteM: [0.2, 0.5, 24] },
  // the cut: the wau's crescent tail becomes the moon
  tail: { cam: [0, 60, 1272], look: [0, 68, 1400], fov: 45, env: 'dusk', kite: [0, 1.0, 5.4], kiteM: [0, 0.6, 9] },
  luna: { cam: [0, 12, 1290], look: [30, 58, 1390], fov: 5.6, fovM: 11, env: 'night', kite: [-1.9, -1.9, 24], kiteM: [-1.9, -1.9, 30] },
  // the festival: crane down from the moon, then under the lanterns
  crane: { cam: [LANE_X, 24, 1318], look: [LANE_X + 9, 35, 1420], fov: 42, env: 'night', photo: { src: 'fest', cx: 0.6, cy: 0.72, zoom: 1.8, cxM: 0.62, cyM: 0.62, zoomM: 1.2 }, kite: [-1.4, -1.2, 22], kiteM: [-1.4, -1.2, 30] },
  field: { cam: [LANE_X, 7.4, 1336], look: [LANE_X, 15.2, 1420], fov: 47, env: 'night', photo: { src: 'fest', cx: 0.5, cy: 0.5, zoom: 1.03, cxM: 0.5, zoomM: 1 }, kite: [0.58, 0.4, 17], kiteM: [0.35, 0.7, 34] },
  market: { cam: [LANE_X, 5.6, 1404], look: [LANE_X, 9, 1474], fov: 60, env: 'night', photo: { src: 'fest', cx: 0.48, cy: 0.36, zoom: 1.7, cxM: 0.5, cyM: 0.4, zoomM: 1.25 }, kite: [0.5, 0.6, 15], kiteM: [0.4, 0.74, 26] },
  // crane up and back over London for the fireworks, and a last long zoom out
  works: { cam: [LANE_X, 30, 1350], look: [LANE_X, 37, 1500], fov: 40, env: 'night', kite: [0.6, 0.34, 17], kiteM: [0.4, 0.7, 32] },
  // 8. The string home: turn round, and fly all the way back in one breath.
  turnB: { cam: [8, 42, 1318], look: [-118, 40, 1300], fov: 54, env: 'passage', kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  back1: { cam: [0, 46, 1190], look: [0, 39, 1060], fov: 60, env: 'passage', kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  back2: { cam: [0, 39, 880], look: [0, 30, 740], fov: 64, env: 'passage', kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  back3: { cam: [0, 20, 610], look: [0, 10, 480], fov: 66, env: 'passage', kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  back4: { cam: [0, 9, 420], look: [-5, 8, 290], fov: 60, env: 'subuh', kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  back5: { cam: [3, 9, 235], look: [-18, 5, 90], fov: 48, env: 'subuh', kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  porch: { cam: [-9.2, 3.4, 69.6], look: [-23, 4.6, 65.8], fov: 44, fovM: 58, env: 'subuh', photo: { src: 'night', cx: 0.76, cy: 0.5, zoom: 2, cxM: 0.75, zoomM: 1, fig: { who: 'phone', x: 0.735, y: 0.305, h: 0.1 } }, kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  door: { cam: [-12.2, 3.5, 68.4], look: [-23, 4.4, 66], fov: 34, fovM: 46, env: 'subuh', photo: { src: 'night', cx: 0.75, cy: 0.42, zoom: 2.5, blur: 1.6, cxM: 0.745, zoomM: 1.35, cyM: 0.4, fig: { who: 'phone', x: 0.735, y: 0.305, h: 0.1 } }, kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  wide: { cam: [2, 5.4, 88], look: [-20, 7.6, 62], fov: 42, env: 'subuh', photo: { src: 'night', cx: 0.62, cy: 0.5, zoom: 1.35, cxM: 0.72, fig: { who: 'phone', x: 0.735, y: 0.305, h: 0.1 } }, kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  rest: { cam: [3.4, 6, 94], look: [-19, 8.4, 62], fov: 42, env: 'dawn', photo: { src: 'dawn', cx: 0.5, cy: 0.5, zoom: 1, cxM: 0.7, fig: { who: 'phone', x: 0.735, y: 0.305, h: 0.1 } }, kite: [-1.8, 1.6, 26], kiteM: [-1.8, 1.6, 30] },
  end: { cam: [0, 52, 1268], look: [0, 57, 1520], fov: 50, env: 'late', kite: [0.44, 0.42, 15], kiteM: [0.2, 0.58, 24] },
};

/** shots used only by the "fly it yourself" route */
const EXTRA = {
  launch: { cam: [-1.5, 3.2, 66], look: [4, 4.6, 150], fov: 70, env: 'morning', kite: [0.26, 0.34, 17], kiteM: [0.1, 0.5, 26] },
  burst: { cam: [0, 50, 610], look: [0, 20, 742], fov: 44, env: 'arrive', kite: [0.5, 0.42, 24], kiteM: [0.3, 0.6, 40] },
};
export const ORDER = Object.keys(SHOTS);
Object.assign(SHOTS, EXTRA);
/** shot name -> its number along the journey */
export const S = Object.fromEntries(ORDER.map((n, i) => [n, i]));
/** the route of the "fly it yourself" mode: the same world without the cuts */
export const ROUTE = ['hero', 'launch', 'shore', 'skim', 'cloud', 'burst', 'network', 'line0', 'line7', 'above', 'values', 'dusk', 'field'];
