// Cover photo lookup for the recommended-places module.
// The nine sample destinations ship with one curated photo each under
// `public/destinations/<id>.jpg`; sources and licences are listed in
// `public/destinations/ATTRIBUTION.md`. Keeping the lookup here means the
// data file stays free of asset paths and the API can swap in real URLs later.
export function destinationCover(id: string): string {
  return `/destinations/${id}.jpg`;
}
