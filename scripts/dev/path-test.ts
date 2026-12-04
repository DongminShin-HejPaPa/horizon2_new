import { loadWorld, isLand, nearestSea } from '../../src/map/geo';
import { findPath, pathLengthKm } from '../../src/map/path';
const t0 = performance.now();
await loadWorld();
console.log('world ms', (performance.now() - t0).toFixed(0));
const tests: [string, number, number, number, number][] = [
  ['Lisbon->Venice', -9.3, 38.65, 12.4, 45.35],
  ['Lisbon->Calicut', -9.3, 38.65, 75.7, 11.25],
  ['London->Istanbul', 0.8, 51.45, 29.0, 41.0],
  ['Seville->Havana', -6.4, 36.8, -82.4, 23.2],
  ['Malacca->Nagasaki', 102.25, 2.15, 129.8, 32.7],
  ['Panama->Manila (wrap)', -79.5, 8.9, 120.9, 14.55],
  ['Lisbon->Lima via Magellan', -9.3, 38.65, -77.2, -12.05],
  ['Copenhagen->Lubeck', 12.65, 55.6, 10.9, 54.0],
];
for (const [n, a, b, c, d] of tests) {
  const t = performance.now();
  const p = findPath(a, b, c, d);
  console.log(n, p ? `${p.length} pts ${pathLengthKm(p).toFixed(0)} km` : 'NO PATH', (performance.now() - t).toFixed(0) + 'ms');
}
console.log('lisbon land?', isLand(-9.15, 38.7), nearestSea(-9.15, 38.7));
