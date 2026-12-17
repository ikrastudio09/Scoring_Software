// Sponsors and organisers: ONE list, read by the viewer's launch loader (filled in at build time by
// apps/viewer/vite.config.js) and the public Sponsors page (apps/viewer/src/pages/Sponsors.jsx).
//
// To add or update a partner, edit this file only:
//   1. Put the official logo file (supplied by the partner — never a recreated or downloaded copy)
//      in apps/viewer/public/brand/partners/, e.g. title-sponsor.webp (PNG/SVG/WebP; transparent
//      background, ~600 px wide is plenty).
//   2. Set `logo` to its path, e.g. 'brand/partners/title-sponsor.webp', and fill in `name`.
// Until `logo` is set, a neutral placeholder showing the designation and name is displayed.
// Then rebuild the viewer (the loader is static HTML generated at build time).

/** Display order of sponsor designations (unknown designations are listed after these). */
export const SPONSOR_DESIGNATIONS = Object.freeze([
  'Title Sponsor',
  'Powered By',
  'Associate Sponsor',
  'Co-Sponsor',
  'Official Partner',
  'Supporting Partner',
]);

/**
 * Commercial sponsors.
 * id           stable key (also the suggested logo file name)
 * name         as the sponsor wants it written; null = not announced yet
 * designation  one of SPONSOR_DESIGNATIONS (or another label)
 * logo         path inside the viewer's public folder; null = placeholder
 * url          optional website
 * onLoader     shown on the launch loader ("… presents")
 */
export const SPONSORS = Object.freeze([
  { id: 'title-sponsor', name: 'Novatech Super Speciality Hospital', designation: 'Title Sponsor', logo: 'brand/partners/Chopde.jpeg', url: null, onLoader: true },
  { id: 'co-sponsor', name: 'Zanvar Group', designation: 'Co-Sponsor', logo: 'brand/partners/zanvar.jpeg', url: null},
  { id: 'co-sponsor', name: 'Yashpoly', designation: 'Co-Sponsor', logo: 'brand/partners/yashpoly.jpeg', url: null},
  { id: 'co-sponsor', name: 'AAVP Group', designation: 'Co-Sponsor', logo: 'brand/partners/aavp.jpeg', url: null},
  { id: 'co-sponsor', name: 'SONA', designation: 'Co-Sponsor', logo: 'brand/partners/sona.jpeg', url: null},
  { id: 'co-sponsor', name: 'Bank of Baroda', designation: 'Co-Sponsor', logo: 'brand/partners/bob.jpeg', url: null},
  { id: 'supporting-sponsor', name: 'iKRA Studio', designation: 'Supporting Sponsor', logo: 'brand/partners/iKRA.jpeg', url: null},
  { id: 'supporting-sponsor', name: 'Majlekar Cold Storage', designation: 'Supporting Sponsor', logo: 'brand/partners/Majalekar.jpg', url: null},
]);

/** Organisers: shown apart from commercial sponsors. */
export const ORGANISERS = Object.freeze([
  { id: 'maheshwari-yuva-sanghatan', name: 'Maheshwari Yuva Sanghatan', designation: 'Organised By', logo: 'brand/partners/maheshwari-yuva-sanghatan.webp', url: null, onLoader: true },
]);

/** Sponsors sorted by designation order, then as listed. */
export function sortedSponsors(list = SPONSORS) {
  const rank = (d) => {
    const i = SPONSOR_DESIGNATIONS.indexOf(d);
    return i < 0 ? SPONSOR_DESIGNATIONS.length : i;
  };
  return list.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s.designation) - rank(b.s.designation) || a.i - b.i).map((x) => x.s);
}

/** The partners on the launch loader: the title sponsor(s) first, then the organiser(s). */
export function loaderPartners() {
  return [
    ...sortedSponsors().filter((s) => s.onLoader).map((s) => ({ ...s, type: 'sponsor' })),
    ...ORGANISERS.filter((o) => o.onLoader).map((o) => ({ ...o, type: 'organiser' })),
  ];
}

/** Text for a partner without an announced name. */
export const partnerName = (p) => p.name || 'To be announced';
