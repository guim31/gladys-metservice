// -----------------------------------------------------------------------------
// The towns and cities MetService publishes a local forecast for, with the
// coordinates sent to the Point Forecast API (town centre, two decimals, about
// 1 km: a forecast model cell is 4 km wide).
//
// The `id` is part of the device external id: it is forever. Add towns, never
// rename one. The manifest `towns` options list the same ids, in the same
// order (test/manifest.test.js checks it).
// -----------------------------------------------------------------------------

export const TOWNS = [
  { id: 'kaitaia', label: 'Kaitaia', latitude: -35.11, longitude: 173.26 },
  { id: 'whangarei', label: 'Whangārei', latitude: -35.73, longitude: 174.32 },
  { id: 'dargaville', label: 'Dargaville', latitude: -35.94, longitude: 173.87 },
  { id: 'auckland', label: 'Auckland', latitude: -36.85, longitude: 174.76 },
  { id: 'thames', label: 'Thames', latitude: -37.14, longitude: 175.54 },
  { id: 'hamilton', label: 'Hamilton', latitude: -37.79, longitude: 175.28 },
  { id: 'tauranga', label: 'Tauranga', latitude: -37.69, longitude: 176.17 },
  { id: 'whakatane', label: 'Whakatāne', latitude: -37.95, longitude: 176.99 },
  { id: 'rotorua', label: 'Rotorua', latitude: -38.14, longitude: 176.25 },
  { id: 'tokoroa', label: 'Tokoroa', latitude: -38.22, longitude: 175.87 },
  { id: 'te-kuiti', label: 'Te Kūiti', latitude: -38.33, longitude: 175.16 },
  { id: 'taupo', label: 'Taupō', latitude: -38.69, longitude: 176.07 },
  { id: 'taumarunui', label: 'Taumarunui', latitude: -38.88, longitude: 175.26 },
  { id: 'gisborne', label: 'Gisborne', latitude: -38.66, longitude: 178.02 },
  { id: 'wairoa', label: 'Wairoa', latitude: -39.03, longitude: 177.42 },
  { id: 'new-plymouth', label: 'New Plymouth', latitude: -39.06, longitude: 174.08 },
  { id: 'hawera', label: 'Hāwera', latitude: -39.59, longitude: 174.28 },
  { id: 'napier', label: 'Napier', latitude: -39.49, longitude: 176.91 },
  { id: 'hastings', label: 'Hastings', latitude: -39.64, longitude: 176.84 },
  { id: 'whanganui', label: 'Whanganui', latitude: -39.93, longitude: 175.05 },
  { id: 'dannevirke', label: 'Dannevirke', latitude: -40.21, longitude: 176.1 },
  { id: 'palmerston-north', label: 'Palmerston North', latitude: -40.35, longitude: 175.61 },
  { id: 'levin', label: 'Levin', latitude: -40.62, longitude: 175.29 },
  { id: 'paraparaumu', label: 'Paraparaumu', latitude: -40.91, longitude: 175.01 },
  { id: 'masterton', label: 'Masterton', latitude: -40.95, longitude: 175.66 },
  { id: 'wellington', label: 'Wellington', latitude: -41.29, longitude: 174.78 },
  { id: 'nelson', label: 'Nelson', latitude: -41.27, longitude: 173.28 },
  { id: 'blenheim', label: 'Blenheim', latitude: -41.51, longitude: 173.96 },
  { id: 'westport', label: 'Westport', latitude: -41.75, longitude: 171.6 },
  { id: 'kaikoura', label: 'Kaikōura', latitude: -42.4, longitude: 173.68 },
  { id: 'greymouth', label: 'Greymouth', latitude: -42.45, longitude: 171.21 },
  { id: 'hokitika', label: 'Hokitika', latitude: -42.72, longitude: 170.97 },
  { id: 'christchurch', label: 'Christchurch', latitude: -43.53, longitude: 172.64 },
  { id: 'ashburton', label: 'Ashburton', latitude: -43.9, longitude: 171.75 },
  { id: 'timaru', label: 'Timaru', latitude: -44.4, longitude: 171.25 },
  { id: 'oamaru', label: 'Ōamaru', latitude: -45.1, longitude: 170.97 },
  { id: 'wanaka', label: 'Wānaka', latitude: -44.7, longitude: 169.13 },
  { id: 'queenstown', label: 'Queenstown', latitude: -45.03, longitude: 168.66 },
  { id: 'alexandra', label: 'Alexandra', latitude: -45.25, longitude: 169.39 },
  { id: 'te-anau', label: 'Te Anau', latitude: -45.41, longitude: 167.72 },
  { id: 'dunedin', label: 'Dunedin', latitude: -45.87, longitude: 170.5 },
  { id: 'gore', label: 'Gore', latitude: -46.1, longitude: 168.94 },
  { id: 'invercargill', label: 'Invercargill', latitude: -46.41, longitude: 168.35 },
];

const BY_ID = new Map(TOWNS.map((town) => [town.id, town]));

/** @returns {object|null} */
export const townById = (id) => BY_ID.get(id) ?? null;
