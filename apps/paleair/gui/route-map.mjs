// Latitude, longitude. OurAirports airport reference points (see scripts/sources.cjs).
const airports = new Map(Object.entries({
  BOS: [42.36197, -71.0079], DEN: [39.860027, -104.673792], EWR: [40.6894, -74.170545],
  FRA: [50.026706, 8.55835], GJT: [39.126663, -108.529387], ICT: [37.650314, -97.428583],
  LAX: [33.942501, -118.407997], ORD: [41.9786, -87.9048], PDX: [45.588699, -122.598],
  SFO: [37.619806, -122.374821], STL: [38.748697, -90.370003],
}));

// Illustrative positions for PaleAir's fictional airports, chosen for their
// time zones and the regional settings in photos.json. Never used for timing.
const illustrative = new Map(Object.entries({
  HBC: [40.8, -111.9], PNR: [44.3, -122.4], CPM: [38.5, -123.1], RDF: [35.2, -111.6],
  CVL: [43.7, -92.1], GLN: [38.5, -96.6], LKS: [46.8, -92.1], SBY: [44.4, -68.5],
  MRK: [40.2, -76.3], NBR: [41.4, -76.8], ALV: [37.7, -8.7], ICL: [37.8, -25.5],
}));

// Fit the two endpoints inside a 480 x 300 viewport of the original NASA
// geographic raster. Reserve room above each pin for its label. Clamp the
// crop to the image even for routes near a coast or across the Atlantic.
export function routeMap(origin, destination) {
  const point = (code) => airports.get(code) || illustrative.get(code);
  const a = point(origin), b = point(destination);
  if (!a || !b || origin === destination) return null;
  const atlantic = Math.max(a[1], b[1]) > -55;
  const [west, south, east, north] = atlantic ? [-130, 15, 20, 90] : [-135, 20, -55, 60];
  const width = Math.max(10, Math.abs(a[1] - b[1]) * 1.28, Math.abs(a[0] - b[0]) * 3.9);
  const height = Math.min(width * 0.48, north - south);
  const left = Math.max(west, Math.min((a[1] + b[1] - width) / 2, east - width));
  const top = Math.min(north, Math.max((a[0] + b[0]) / 2 + height * 0.56, south + height));
  const x = (lon) => (lon - left) * 480 / width;
  const y = (lat) => (top - lat) * 300 / height;
  const pin = ([lat, lon]) => ({ x: x(lon), y: y(lat) });
  return {
    file: atlantic ? 'atlantic.jpg' : 'us.jpg',
    image: { x: x(west), y: y(north), width: x(east) - x(west), height: y(south) - y(north) },
    from: pin(a), to: pin(b),
  };
}
