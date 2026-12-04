// Sea charts: bought in shops or given in the story. Reveals the area and the ports in it.
import { G } from './store';
import { CHART_AREAS } from './data/people';
import { PORTS } from './data/ports';
import { revealRect } from './systems/fog';

export function revealChart(id: string) {
  if (!G.items.includes(id)) G.items.push(id);
  for (const r of CHART_AREAS[id] ?? []) {
    revealRect(r[0], r[1], r[2], r[3]);
    for (const port of PORTS) {
      if (port.lon >= r[0] && port.lon <= r[2] && port.lat <= r[1] && port.lat >= r[3] && !G.knownPorts.includes(port.id)) G.knownPorts.push(port.id);
    }
  }
}
