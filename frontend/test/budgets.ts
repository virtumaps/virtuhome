// Performance budgets, checked by budget.test.ts. Cheap wall tablets are the headline, so these fail
// the build when the demo house or the bundle grows by accident.
//
// To raise one on purpose: run `npx vitest run test/budget.test.ts`, which prints what was measured,
// put the new number here, and say in the pull request why it grew (a feature worth the cost).

/** Triangles of the demo house at the Tablet level, all floors and roofs (measured 16,019, +20%). */
export const DEMO_TRIANGLES = 19_200;

/** The loader runs on every Home Assistant page: it stays tiny. */
export const LOADER_BYTES = 4 * 1024;

/**
 * The built app (custom_components/virtuhome/frontend/app), in bytes: everything, and what a tablet
 * loads to show the house (app.js and the chunks it imports up front). The test allows 10% over these.
 */
// raised from 1,555,108 for the devices, smart locks and media labels (1,707,428 measured), then from 1,600,000
// for ?bench (its own chunk), free trials in Extras and appliances (1,761,554 measured), then from 1,650,000 for
// German and Dutch: four chunks of text, each fetched only by people using that language (1,961,053 measured), then
// from 1,800,000 for gates, blinds and awnings that move: their drawing and their controls, each a chunk of its own
// (1,988,808 measured), then from 1,820,000 for the first run's choices over the demo house and floor plan pictures
// that show several storeys, mostly in the editor's chunk (2,016,513 measured), then from 1,840,000 for house types
// that come furnished and show in 3D while they are chosen (in the house types' chunk) and the Home tab's folding
// parts (2,030,345 measured), then from 1,860,000 for the phone layout (Now, Leaving?, Rooms, More) and links
// to a room or device, in a chunk of their own loaded on phones and by links (2,067,829 measured), then from
// 1,890,000 for rooms a few steps up or down and split-level storeys: their walls, steps and cutaway, and the
// room's Floor level in the editor (2,079,476 measured), then from 1,900,000 for three features at once: room cards
// (their view and the renderer they share), feet and inches in the editor, and the home as a file (reading, checking
// and writing it), each in chunks fetched only when used, and their texts in three languages (2,139,524 measured);
// lowered from 1,950,000 when extensions stopped being handed all of three.js, with stairs that turn added
// (1,967,743 measured), then from 1,795,000 for looking through a camera (a chunk of its own, fetched with the first
// tap), bifold doors, and bay windows with their tool, panel and roofs, mostly in the editor's chunk, and the texts
// of all three in three languages (1,994,950 measured)
export const APP_BYTES = 1_820_000;
// raised from 1,123,987 for the devices (switches, fans, air conditioners, heating, hot water: 1,245,350 measured),
// then from 1,160,000 for the air quality maps and robots moving on the plan (1,277,740 measured), then from
// 1,190,000 for accessibility: names, focus and Escape for sheets and menus, and live regions, which are needed
// from the first frame (1,309,456 measured with the Tablet glass change; the CSS now ships minified, which won back about 4,500 bytes)
// then from 1,200,000 (1,318,035 measured) for the phone's tools behind one button, a new home opening with its roofs
// off, and pins kept off the roof of a shut house (1,319,302 measured), then from 1,210,000 for what the phone
// layout needs up front: noticing a phone held upright or a link, and the bar's English words (1,330,346 measured),
// then from 1,220,000 for heat pumps and outdoor units: their fans turning, their labels and icon (1,343,177 measured);
// lowered from 1,230,000 when only the parts of three.js the house uses were left in it (1,167,539 measured, then
// 1,176,351 with stairs that turn), then raised from 1,075,000 for what the house needs to draw bifold doors and bay
// roofs and to stand at a camera's lens (1,182,587 measured)
export const FIRST_LOAD_BYTES = 1_080_000;
