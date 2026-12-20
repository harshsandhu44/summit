export type Mountain = {
  id: string; name: string; lat: number; lon: number
  sizeKm: number // side of the square crop
  height: number // official, metres
  range: string; country: string
}

export const mountains: Mountain[] = [
  { id: 'everest', name: 'Everest', lat: 27.9881, lon: 86.925, sizeKm: 14, height: 8849, range: 'Himalaya', country: 'Nepal / China' },
  { id: 'k2', name: 'K2', lat: 35.8808, lon: 76.5151, sizeKm: 14, height: 8611, range: 'Karakoram', country: 'Pakistan / China' },
  { id: 'matterhorn', name: 'Matterhorn', lat: 45.9763, lon: 7.6586, sizeKm: 8, height: 4478, range: 'Pennine Alps', country: 'Switzerland / Italy' },
  { id: 'mont-blanc', name: 'Mont Blanc', lat: 45.8326, lon: 6.8652, sizeKm: 16, height: 4806, range: 'Graian Alps', country: 'France / Italy' },
  { id: 'fuji', name: 'Fuji', lat: 35.3606, lon: 138.7274, sizeKm: 22, height: 3776, range: 'Fuji Volcanic Zone', country: 'Japan' },
  { id: 'kilimanjaro', name: 'Kilimanjaro', lat: -3.0758, lon: 37.3533, sizeKm: 45, height: 5895, range: 'Eastern Rift', country: 'Tanzania' },
  { id: 'denali', name: 'Denali', lat: 63.0695, lon: -151.0074, sizeKm: 25, height: 6190, range: 'Alaska Range', country: 'United States' },
  { id: 'rainier', name: 'Rainier', lat: 46.8523, lon: -121.7603, sizeKm: 22, height: 4392, range: 'Cascade Range', country: 'United States' },
]
