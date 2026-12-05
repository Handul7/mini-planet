import { readFileSync, writeFileSync } from 'node:fs';
import { serviceUrl, serviceDetails } from '../src/service-catalog.js';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function serviceDoors({ services, destinations = [] }) {
  const entries = [...destinations, ...Object.values(services)].flatMap(service => {
    const detail = serviceDetails(service);
    if (detail.status !== 'public' || !detail.url) return [];
    return [{ name: service.name, desc: service.shortDescription || service.desc,
      href: detail.url, mark: service.mark || '◇', address: new URL(detail.url).hostname }];
  });
  entries.push({ name: '에이전트 관제실', desc: '행성에 사는 여섯 에이전트의 작업과 결과', href: '?visit=agents', mark: '✧', address: 'Mini Planet' });
  return entries.map(({ name, desc, href, mark, address }) =>
    `<a class="service-door" href="${escape(href)}"><span class="door-mark" aria-hidden="true">${escape(mark)}</span><span class="door-copy"><small>${escape(address)}</small><strong>${escape(name)}</strong><span>${escape(desc)}</span></span><b aria-hidden="true">↗</b></a>`
  ).join('\n        ');
}

export function syncHomeDirectory(index, root) {
  const catalog = JSON.parse(readFileSync(new URL('config/services.json', root), 'utf8'));
  const html = readFileSync(index, 'utf8');
  const pattern = /<!-- service-doors:start -->[\s\S]*?<!-- service-doors:end -->/;
  if (!pattern.test(html)) throw new Error('Missing homepage directory');
  const pins = [...catalog.destinations, catalog.services.ludwig].map(entry => {
    const url = serviceDetails(entry).url;
    const house = entry.house || 'ludwig';
    if (!url || !['yul', 'jarvis', 'ludwig'].includes(house)) return '';
    return `<a class="map-door map-${house}" href="${escape(url)}" aria-label="${escape(entry.name)} 열기"><span>${escape(entry.name)}</span></a>`;
  }).join('\n          ');
  const map = html.replace(/<!-- map-doors:start -->[\s\S]*?<!-- map-doors:end -->/,
    () => `<!-- map-doors:start -->\n          ${pins}\n          <!-- map-doors:end -->`);
  writeFileSync(index, map.replace(pattern, () => `<!-- service-doors:start -->\n        ${serviceDoors(catalog)}\n        <!-- service-doors:end -->`));
}

export function labRedirect(root) {
  const config = JSON.parse(readFileSync(new URL('config/services.json', root), 'utf8'));
  const upstream = serviceUrl(config.services.ludwig.upstream);
  if (!upstream || upstream === config.services.ludwig.url) throw new Error('Invalid Local Lab destination');
  return { upstream, html: `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hermes Local Lab</title><meta http-equiv="refresh" content="0;url=${escape(upstream)}"><p><a href="${escape(upstream)}">Hermes Local Lab 열기</a></p></html>\n` };
}
