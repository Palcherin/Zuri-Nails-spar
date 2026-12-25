// Client copy of the salon menu and gallery looks, so the inspo pages work without the API.
// Keep in step with server/src/data/catalog.js until the API serves this.

export const CATEGORIES = [
  { id: 'nails', name: 'Nails' },
  { id: 'lashes', name: 'Lashes' },
  { id: 'makeup', name: 'Makeup' },
  { id: 'brows', name: 'Brows' },
  { id: 'packages', name: 'Packages' },
];

export const SERVICES = [
  { id: 'cmani', cat: 'nails', name: 'Classic manicure', min: 30, price: 1000, note: 'Shape, cuticle care and polish' },
  { id: 'gmani', cat: 'nails', name: 'Gel polish manicure', min: 45, price: 1500, note: 'Long-wear colour with a glossy finish' },
  { id: 'cpedi', cat: 'nails', name: 'Classic pedicure', min: 50, price: 1500, note: 'Soak, scrub, shape and polish' },
  { id: 'gpedi', cat: 'nails', name: 'Gel pedicure', min: 60, price: 2500, note: 'Pedicure with gel polish' },
  { id: 'grem', cat: 'nails', name: 'Gel removal', min: 20, price: 500, note: 'Gentle soak-off, no scraping' },
  { id: 'build', cat: 'nails', name: 'Builder gel extensions', min: 90, price: 3000, note: 'Tips and builder gel in your shape' },
  { id: 'acryl', cat: 'nails', name: 'Acrylic full set', min: 105, price: 3500, note: 'Sculpted length and strength' },
  { id: 'sculpt', cat: 'nails', name: 'Nail sculpting', min: 120, price: 5000, note: 'Fully custom shape and structure' },
  { id: 'art', cat: 'nails', name: 'Nail art, per set', min: 30, price: 800, note: 'Add to any nail service. Bring a photo.' },
  { id: 'lclass', cat: 'lashes', name: 'Classic lash set', min: 90, price: 3500, note: 'One extension per natural lash' },
  { id: 'lhyb', cat: 'lashes', name: 'Hybrid lash set', min: 105, price: 4500, note: 'Mix of classic and volume fans' },
  { id: 'lvol', cat: 'lashes', name: 'Volume lash set', min: 120, price: 5500, note: 'Fuller, fluffier fans' },
  { id: 'llift', cat: 'lashes', name: 'Lash lift and tint', min: 60, price: 3000, note: 'Curl and colour for your own lashes' },
  { id: 'lref', cat: 'lashes', name: 'Lash refill', min: 60, price: 2500, note: 'Within three weeks of your last set' },
  { id: 'msoft', cat: 'makeup', name: 'Soft glam makeup', min: 60, price: 3500, note: 'Skin-first, event ready' },
  { id: 'mfull', cat: 'makeup', name: 'Full glam makeup', min: 75, price: 5000, note: 'Defined eyes, contour, lashes included' },
  { id: 'mtrial', cat: 'makeup', name: 'Bridal makeup trial', min: 90, price: 4500, note: 'Test your look before the day' },
  { id: 'mbride', cat: 'makeup', name: 'Bridal day makeup', min: 120, price: 12000, note: 'Includes touch-up kit' },
  { id: 'bshape', cat: 'brows', name: 'Brow shape and tint', min: 30, price: 1500, note: 'Shaped to your face, tinted to match' },
  { id: 'blam', cat: 'brows', name: 'Brow lamination', min: 45, price: 3000, note: 'Set brushed-up, fuller brows' },
  { id: 'pgirls', cat: 'packages', name: "Girls' day", min: 150, price: 4800, note: 'Gel manicure, gel pedicure and brow shape and tint' },
  { id: 'pbride', cat: 'packages', name: 'Bride day', min: 330, price: 21000, note: 'Bridal makeup, classic lashes, gel manicure and gel pedicure' },
];

// An artist can take a booking only if they cover every category in it.
export const ARTISTS = [
  { id: 'amani', name: 'Amani', role: 'Senior nail artist', cats: ['nails', 'packages'], bio: 'Sculpted sets, chrome and fine hand-painted art.' },
  { id: 'njeri', name: 'Njeri', role: 'Nail and brow artist', cats: ['nails', 'brows'], bio: 'Gel pedicures, French tips and brow shaping.' },
  { id: 'wanjiru', name: 'Wanjiru', role: 'Lash and brow artist', cats: ['lashes', 'brows'], bio: 'Classic to volume sets, lifts and lamination.' },
  { id: 'faith', name: 'Faith', role: 'Makeup artist', cats: ['makeup', 'lashes', 'packages'], bio: 'Bridal trials, event glam and everyday polish.' },
];

export const OCCASIONS = [
  { id: 'everyday', name: 'Everyday' },
  { id: 'work', name: 'Work' },
  { id: 'party', name: 'Party' },
  { id: 'bridal', name: 'Bridal' },
  { id: 'holiday', name: 'Holiday' },
];

// Gallery looks. The client draws each one from these values; swap in photos by adding an `image` field later.
export const LOOKS = {
  nails: [
    { id: 'n1', name: 'Milk Bath', shape: 'almond', finish: 'glossy', colors: ['#F2DFD8'], occ: 'everyday', svc: 'build', artist: 'amani' },
    { id: 'n2', name: 'Nairobi Sunset', shape: 'coffin', finish: 'ombre', colors: ['#E8603C', '#F7B64B'], occ: 'party', svc: 'acryl', artist: 'amani' },
    { id: 'n3', name: 'Chrome Veil', shape: 'almond', finish: 'chrome', colors: ['#C9CDD8'], occ: 'party', svc: 'build', artist: 'amani' },
    { id: 'n4', name: 'Clean French', shape: 'square', finish: 'french', colors: ['#F4DDD4', '#FFFFFF'], occ: 'bridal', svc: 'gmani', artist: 'njeri' },
    { id: 'n5', name: 'Jacaranda', shape: 'round', finish: 'glossy', colors: ['#8C6BB1', '#B79AD3', '#8C6BB1', '#B79AD3', '#8C6BB1'], occ: 'everyday', svc: 'gmani', artist: 'njeri' },
    { id: 'n6', name: 'Black Tea', shape: 'coffin', finish: 'matte', colors: ['#2B2326'], occ: 'party', svc: 'acryl', artist: 'amani' },
    { id: 'n7', name: 'Gold Dust', shape: 'square', finish: 'glitter', colors: ['#6B1F3A'], occ: 'holiday', svc: 'gmani', artist: 'njeri' },
    { id: 'n8', name: 'Sage Garden', shape: 'almond', finish: 'glossy', colors: ['#9DB59B', '#C9D8C5', '#9DB59B', '#C9D8C5', '#9DB59B'], occ: 'work', svc: 'build', artist: 'amani' },
    { id: 'n9', name: "Cat's Eye Berry", shape: 'almond', finish: 'cateye', colors: ['#8E1F4A'], occ: 'party', svc: 'build', artist: 'amani' },
    { id: 'n10', name: 'Rose Hour', shape: 'round', finish: 'ombre', colors: ['#F2BCC8', '#FAE8EA'], occ: 'bridal', svc: 'gmani', artist: 'njeri' },
    { id: 'n11', name: 'Cobalt Pop', shape: 'square', finish: 'glossy', colors: ['#2B52C6'], occ: 'holiday', svc: 'gmani', artist: 'njeri' },
    { id: 'n12', name: 'Savannah Sand', shape: 'coffin', finish: 'matte', colors: ['#CDB49A', '#B89B7F', '#CDB49A', '#B89B7F', '#CDB49A'], occ: 'work', svc: 'acryl', artist: 'amani' },
  ],
  lashes: [
    { id: 'l1', name: 'Natural Fringe', style: 'Classic', len: 0.75, count: 15, curl: 0.3, shape: 'even', occ: 'everyday', svc: 'lclass', artist: 'wanjiru' },
    { id: 'l2', name: 'Doll Eye', style: 'Hybrid', len: 0.95, count: 20, curl: 0.55, shape: 'center', occ: 'party', svc: 'lhyb', artist: 'wanjiru' },
    { id: 'l3', name: 'Cat Wisp', style: 'Volume', len: 1, count: 24, curl: 0.5, shape: 'outer', occ: 'party', svc: 'lvol', artist: 'wanjiru' },
    { id: 'l4', name: 'Soft Lift', style: 'Lift and tint', len: 0.6, count: 14, curl: 0.8, shape: 'even', occ: 'work', svc: 'llift', artist: 'wanjiru' },
    { id: 'l5', name: 'Bridal Flutter', style: 'Hybrid', len: 0.85, count: 22, curl: 0.45, shape: 'center', occ: 'bridal', svc: 'lhyb', artist: 'wanjiru' },
  ],
  makeup: [
    { id: 'm1', name: 'Soft Glam', colors: ['#C9967E', '#E3B9A2', '#E8A59B', '#B5545F'], occ: 'everyday', svc: 'msoft', artist: 'faith' },
    { id: 'm2', name: 'Full Glam', colors: ['#3A2433', '#8E4A5E', '#D98494', '#9B1B3F'], occ: 'party', svc: 'mfull', artist: 'faith' },
    { id: 'm3', name: 'Bridal Glow', colors: ['#D8B79F', '#F0D6C3', '#F0B8B0', '#C96B77'], occ: 'bridal', svc: 'mbride', artist: 'faith' },
    { id: 'm4', name: 'Office Fresh', colors: ['#B8A090', '#D6C2B2', '#E6B4A8', '#B96A62'], occ: 'work', svc: 'msoft', artist: 'faith' },
    { id: 'm5', name: 'Golden Hour', colors: ['#B8782F', '#E2B160', '#EBA588', '#C25B4B'], occ: 'holiday', svc: 'mfull', artist: 'faith' },
  ],
};

export const serviceById = new Map(SERVICES.map((s) => [s.id, s]));
export const artistById = new Map(ARTISTS.map((a) => [a.id, a]));
export const lookById = new Map(Object.values(LOOKS).flat().map((l) => [l.id, l]));