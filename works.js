/* Everything on this site is listed here. The menu never grows: every work is found on the Work page, by search, kind and year.
   To add a work:
   1. make a folder works/<id>/ with a page.js, a cover picture (and, if there is one, a short silent loop),
      and thumb.webp for the Work page: 3:2, 1080 x 720, under about 130 KB;
   2. add one entry to WORKS below, newest first. That is all: counts, kinds, years and search follow by themselves.
      date   when it was made, 'YYYY-MM' (the Work page groups by year)
      tags   more words that search should find; they are not shown
      cover  still + loop (1920 wide) are enough; stillBig + big (4K) are used on large and high-density screens, tallStill + tallLoop on phones
   3. a new kind of work gets one line in KINDS. A kind without works never shows.
   The words work and about are taken, so no work can have them as its id. */

/* The home page shows only these, full screen and in this order. Keep it to about five; everything else is on the Work page. */
self.FRONT = ['engine', 'shiba-mech', 'kenroku-en', 'ignition'];

self.KINDS = [
  ['machines', 'Machines'],      // devices and exploded views
  ['places', 'Places'],
  ['biology', 'Biology'],        // cells and what is inside them
  ['animation', 'Animation'],
  ['vlog', 'Vlog'],
  ['prints', '3D prints'],
];

self.WORKS = [
  {
    id: 'shiba-mech', kind: 'prints', title: 'Shiba mech', date: '2026-12',
    line: 'A Shiba at the controls of a moon-walking mech. 87 printed parts, each in a single color.',
    tags: 'dog robot figure figurine moon space cockpit filament PLA PETG Bambu Lab P2S 3D printing',
    go: 'Take it apart', color: '#5b7dff',
    cover: { still: 'works/shiba-mech/cover.jpg', tallStill: 'works/shiba-mech/cover-tall.jpg', at: '50% 40%' },
  },
  {
    id: 'ignition', kind: 'animation', title: 'Ignition', date: '2026-12',
    line: 'Ten seconds in a test cell: the engine spins up, the nozzle closes, the afterburner lights.',
    tags: 'jet engine turbofan film video render Blender Cycles 4K flame shock waves',
    go: 'Watch the film', color: '#ff7a3c',
    cover: { still: 'works/ignition/cover.jpg', stillBig: 'works/ignition/cover-4k.jpg', loop: 'works/ignition/cover.mp4', big: 'works/ignition/cover-4k.mp4', at: '62% 50%' },
  },
  {
    id: 'engine', kind: 'machines', title: 'Engine 01', date: '2026-12',
    line: 'A jet engine that doesn’t exist, in 220 parts. Light it, pull it apart, cut it open.',
    tags: 'jet turbofan afterburner nozzle exploded view cutaway blueprint interactive 3D Blender Three.js',
    go: 'Take it apart', color: '#f5a21b',
    cover: { still: 'works/engine/cover.jpg', stillBig: 'works/engine/cover-4k.jpg', loop: 'works/engine/cover.mp4', big: 'works/engine/cover-4k.mp4', tallStill: 'works/engine/cover-tall.jpg', tallLoop: 'works/engine/cover-tall.mp4' },
  },
  {
    id: 'kenroku-en', kind: 'places', title: 'Kenroku-en', date: '2026-12',
    line: 'A garden in Kanazawa, Japan, on a clear November morning. Walk around the pond and over both bridges.',
    tags: 'Kenrokuen Japanese garden autumn maple pine lantern teahouse walk interactive 3D Three.js',
    go: 'Walk in', color: '#e2633a',
    cover: { still: 'works/kenroku-en/img/kotoji.webp', loop: 'works/kenroku-en/img/walk.mp4', big: 'works/kenroku-en/img/walk-big.mp4', at: '66% 60%' },
  },
];
