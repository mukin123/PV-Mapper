// The test field: ~330 m x 330 m (10.9 ha) near Stara Zagora, Bulgaria, as WGS84 GeoJSON.
const RING = [[25.0, 42.5], [25.004, 42.5], [25.004, 42.503], [25.0, 42.503], [25.0, 42.5]];
const FIELD = JSON.stringify({
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: { name: 'Тест' }, geometry: { type: 'Polygon', coordinates: [RING] } }],
});
module.exports = { RING, FIELD };
