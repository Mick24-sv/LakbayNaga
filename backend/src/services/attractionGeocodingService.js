const resultCache = new Map();
const pendingLookups = new Map();
let requestQueue = Promise.resolve();
let lastRequestAt = 0;

const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function lookup(name, area = '') {
  const query = [name, area, 'Naga City, Camarines Sur, Philippines'].filter(Boolean).join(', ');
  if (resultCache.has(query)) return resultCache.get(query);
  if (pendingLookups.has(query)) return pendingLookups.get(query);

  const pending = (async () => {
    const endpoint = process.env.GEOCODER_URL || 'https://nominatim.openstreetmap.org/search';
    const url = new URL(endpoint);
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '5');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('countrycodes', 'ph');

    const request = requestQueue.then(async () => {
      const wait = Math.max(0, 1000 - (Date.now() - lastRequestAt));
      if (wait) await pause(wait);
      lastRequestAt = Date.now();
      return fetch(url, {
        headers: {
          'User-Agent': process.env.GEOCODER_USER_AGENT || 'LakbayNaga/1.0',
          'Accept-Language': 'en',
        },
        signal: AbortSignal.timeout(5000),
      });
    });
    requestQueue = request.catch(() => {});

    const response = await request;
    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows)) return null;
    const nameTokens = normalize(name).split(/[^a-z0-9]+/).filter(token => token.length > 2);
    const match = rows.find(row => {
      const latitude = Number(row.lat);
      const longitude = Number(row.lon);
      const text = `${row.display_name || ''} ${JSON.stringify(row.address || {})}`.toLowerCase();
      const resultName = normalize(row.name || row.display_name?.split(',')[0]);
      const matchingTokens = nameTokens.filter(token => resultName.includes(token)).length;
      return Number.isFinite(latitude) && Number.isFinite(longitude) &&
        latitude >= 4 && latitude <= 22 && longitude >= 116 && longitude <= 128 &&
        text.includes('naga') && matchingTokens >= Math.min(2, nameTokens.length);
    });
    if (!match) return null;
    const result = { lat: Number(match.lat), lng: Number(match.lon) };
    resultCache.set(query, result);
    return result;
  })().finally(() => pendingLookups.delete(query));

  pendingLookups.set(query, pending);
  return pending;
}

// Resolve unresolved records once, persist the result, and reuse it for later
// itinerary generations. Admin-selected coordinates remain authoritative.
export async function resolveAttractionLocations(places, repository) {
  const resolved = [];
  for (const place of places) {
    if (place.published !== true || place.archived) {
      resolved.push(place);
      continue;
    }
    if (place.locationSource === 'manual' || place.locationSource === 'geocoder') {
      resolved.push(place);
      continue;
    }
    try {
      const location = await lookup(place.name, place.area);
      if (!location) {
        // Do not display an old approximate pin as if the lookup confirmed it.
        resolved.push({ ...place, lat: null, lng: null });
        continue;
      }
      const updated = { ...place, ...location, locationSource: 'geocoder' };
      await repository.put(updated);
      resolved.push(updated);
    } catch {
      // Keep itinerary generation available when the geocoder is unavailable.
      resolved.push({ ...place, lat: null, lng: null });
    }
  }
  return resolved;
}
