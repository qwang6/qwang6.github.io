/* Everything on this site is listed here. To add a work:
   1. make a folder works/<id>/ with a cover picture (and, if there is one, a short silent loop) and a page.js;
   2. add one entry below. Newest or best first: the first entry fills the opening screen.
   cover: still + loop (1920 wide) are enough; stillBig + big (4K) are used on large and high-density screens, tallStill + tallLoop on phones.
   The menu builds itself from the kinds that have at least one work, so an empty kind never shows. */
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
    id: 'engine', kind: 'machines', title: 'Engine 01',
    line: 'A jet engine that doesn’t exist, in 220 parts. Light it, pull it apart, cut it open.',
    go: 'Take it apart', color: '#f5a21b',
    cover: { still: 'works/engine/cover.jpg', stillBig: 'works/engine/cover-4k.jpg', loop: 'works/engine/cover.mp4', big: 'works/engine/cover-4k.mp4', tallStill: 'works/engine/cover-tall.jpg', tallLoop: 'works/engine/cover-tall.mp4' },
  },
  {
    id: 'shiba-mech', kind: 'prints', title: 'Shiba mech',
    line: 'A Shiba at the controls of a moon-walking mech. 87 printed parts, each in a single color.',
    go: 'Take it apart', color: '#5b7dff',
    cover: { still: 'works/shiba-mech/cover.jpg', tallStill: 'works/shiba-mech/cover-tall.jpg', at: '50% 40%' },
  },
  {
    id: 'kenroku-en', kind: 'places', title: 'Kenroku-en',
    line: 'A garden in Kanazawa, Japan, on a clear November morning. Walk around the pond and over both bridges.',
    go: 'Walk in', color: '#e2633a',
    cover: { still: 'works/kenroku-en/img/kotoji.webp', loop: 'works/kenroku-en/img/walk.mp4', big: 'works/kenroku-en/img/walk-big.mp4', at: '66% 60%' },
  },
  {
    id: 'ignition', kind: 'animation', title: 'Ignition',
    line: 'Ten seconds in a test cell: the engine spins up, the nozzle closes, the afterburner lights.',
    go: 'Watch the film', color: '#ff7a3c',
    cover: { still: 'works/ignition/cover.jpg', stillBig: 'works/ignition/cover-4k.jpg', loop: 'works/ignition/cover.mp4', big: 'works/ignition/cover-4k.mp4', at: '62% 50%' },
  },
];
