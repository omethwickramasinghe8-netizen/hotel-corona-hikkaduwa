import type { SiteSettings } from './types'

export const hotel = {
  name: 'Hotel Corona Hikkaduwa',
  shortName: 'Hotel Corona',
  siteUrl: 'https://www.hotelcoronahikkaduwa.lk',
  beachDistance: '70 m',
  address: 'Narigama Pathana Wewalgoda Road, Hikkaduwa 80240, Sri Lanka',
  phonePrimary: '+94 76 971 6121',
  phoneSecondary: '+94 77 080 5462',
  phonePrimaryRaw: '+94769716121',
  phoneSecondaryRaw: '+94770805462',
  checkIn: '11:00',
  checkOut: '11:00',
  rating: 9.8,
  reviewCount: 6,
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Hotel+Corona+Hikkaduwa',
  bookingUrl: 'https://www.booking.com/hotel/lk/corona.en-gb.html',
  tripadvisorUrl: 'https://www.tripadvisor.com/Hotel_Review-g304134-d9796549-Reviews-Hotel_Corona_Hikkaduwa-Hikkaduwa_Galle_District_Southern_Province.html',
  tripUrl: 'https://www.trip.com/hotels/hikkaduwa-hotel-detail-9837516/hotel-corona-hikkaduwa/',
  agodaUrl: 'https://www.agoda.com/hotel-corona-hikkaduwa_3/hotel/hikkaduwa-lk.html',
  priceReference: {
    amount: 5964,
    currency: 'LKR',
    source: 'Online travel listings',
    checkedAt: '2026-11-30',
    note: 'Reference starting rate observed online. Room type, dates and availability change the final price.',
    checkUrl: 'https://www.booking.com/hotel/lk/corona.en-gb.html',
  },
}

export const defaultSiteSettings: SiteSettings = {
  heroTitle: 'A slower kind of stay,',
  heroAccent: 'minutes from the sea.',
  heroDescription: 'Comfortable rooms, warm Sri Lankan hospitality and Narigama Beach just a short walk away. Your easy Hikkaduwa escape starts here.',
  heroImage: '/images/hotel4.jpg',
  welcomeText: 'Tucked along Narigama Pathana Wewalgoda Road, Hotel Corona is a relaxed, family-run base for beach days, village wandering and easy adventures along Sri Lanka’s south coast. Every room is air-conditioned with a private bathroom, and the apartment adds a living area and kitchenette.',
  announcement: '',
  contactEmail: 'stay@hotelcoronahikkaduwa.lk',
  checkIn: '11:00',
  checkOut: '11:00',
  gallery: [
    { id: 'garden', src: '/images/hotel4.jpg', title: 'Garden & terrace' },
    { id: 'queen', src: '/images/hotel1.jpg', title: 'Deluxe Queen Room' },
    { id: 'apartment', src: '/images/hotel5.jpg', title: 'Deluxe Apartment' },
    { id: 'welcome', src: '/images/hotel2.jpg', title: 'A warm Hikkaduwa welcome' },
    { id: 'details', src: '/images/hotel3.jpg', title: 'Room details' },
  ],
  updatedAt: '2026-11-30T00:00:00.000Z',
}

export const rooms = [
  {
    id: 'deluxe-queen',
    name: 'Deluxe Queen Room',
    tagline: 'A calm, comfortable retreat',
    description: 'A bright, air-conditioned room with a king bed, private bathroom and thoughtful touches for an easy Hikkaduwa stay.',
    image: '/images/hotel1.jpg',
    gallery: ['/images/hotel1.jpg', '/images/hotel3.jpg', '/images/hotel4.jpg'],
    size: 36,
    maxGuests: 2,
    bed: '1 king bed',
    rate: 9500,
    inventory: 4,
    active: true,
    features: ['Air conditioning', 'Private bathroom', 'Garden view', 'Free Wi-Fi', 'Seating area', 'Daily housekeeping'],
  },
  {
    id: 'deluxe-apartment',
    name: 'Deluxe Apartment',
    tagline: 'More space to make yourself at home',
    description: 'A spacious one-bedroom apartment with a living area and private kitchen facilities—ideal for longer, slower stays.',
    image: '/images/hotel5.jpg',
    gallery: ['/images/hotel5.jpg', '/images/hotel3.jpg', '/images/hotel2.jpg'],
    size: 38,
    maxGuests: 2,
    bed: '1 king bed + living room',
    rate: 12500,
    inventory: 2,
    active: true,
    features: ['Air conditioning', 'Private kitchenette', 'Living room', 'Private bathroom', 'Garden view', 'Free Wi-Fi'],
  },
]

export const amenities = [
  { icon: 'wifi', title: 'Free Wi-Fi', text: 'Stay connected throughout the property.' },
  { icon: 'snowflake', title: 'Air conditioning', text: 'Cool, comfortable rooms after a day in the sun.' },
  { icon: 'kitchen', title: 'Kitchen facilities', text: 'Fridge, stovetop, kettle and kitchenware.' },
  { icon: 'bath', title: 'Private bathrooms', text: 'Shower, hairdryer, bathrobe and free toiletries.' },
  { icon: 'leaf', title: 'Garden & terrace', text: 'Quiet outdoor spaces to unwind.' },
  { icon: 'clock', title: '24-hour front desk', text: 'Friendly help whenever you need it.' },
  { icon: 'luggage', title: 'Luggage storage', text: 'Drop your bags before or after check-in.' },
  { icon: 'tour', title: 'Tour assistance', text: 'Local tips and sightseeing arrangements.' },
]

export const attractions = [
  { name: 'Narigama Beach', distance: '70 m', type: 'Beach', description: 'A relaxed stretch of sand for sunsets, swimming and slow mornings.' },
  { name: 'Wewala Beach', distance: '510 m', type: 'Beach', description: 'A quieter local beach close to cafés and the village.' },
  { name: "Muraena’s Reef", distance: '750 m', type: 'Dive site', description: 'A popular nearby spot for diving and snorkelling.' },
  { name: 'Meditation Art Gallery', distance: '680 m', type: 'Culture', description: 'A small creative stop worth discovering on foot.' },
  { name: 'Hikkaduwa Beach', distance: '1 km', type: 'Beach', description: 'The lively heart of Hikkaduwa, with restaurants and beach life.' },
  { name: 'Seenigama Beach', distance: '3.7 km', type: 'Beach', description: 'A peaceful coastal escape a short tuk-tuk ride away.' },
  { name: 'Galle Fort', distance: '17 km', type: 'Heritage', description: 'Historic ramparts, cafés and golden-hour ocean views.' },
]

export const reviews = [
  {
    quote: 'Probably the cleanest and best-equipped accommodation I have stayed at in Sri Lanka.',
    name: 'Scott',
    country: 'United Kingdom',
    score: '10.0',
  },
  {
    quote: 'The best offer with air conditioning in terms of price and quality. Friendly hostess.',
    name: 'Oleg',
    country: 'Russia',
    score: '10.0',
  },
  {
    quote: 'Very comfortable, clean room with kitchen. Excellent location, only a few minutes walk to the beach.',
    name: 'Surgery',
    country: 'Sri Lanka',
    score: '10.0',
  },
  {
    quote: 'Nice place to spend the vacation. The big room with kitchen is wonderful. The location is perfect.',
    name: 'Surgery',
    country: 'Sri Lanka',
    score: '10.0',
  },
]

export const faqs = [
  {
    question: 'How far is Hotel Corona from the beach?',
    answer: 'Hotel Corona is approximately 70 metres from Narigama Beach and about 1 kilometre from Hikkaduwa Beach. Both are easy to reach on foot.',
  },
  {
    question: 'What time is check-in and check-out?',
    answer: 'Check-in is from 11:00 to 23:00 and check-out is from 06:00 to 11:00. Early arrival or late departure can be requested directly with the hotel, subject to availability.',
  },
  {
    question: 'Do the rooms have air conditioning and private bathrooms?',
    answer: 'Yes. All rooms have air conditioning and a private bathroom with a shower, hairdryer, bathrobe and free toiletries.',
  },
  {
    question: 'Is kitchen facilities available?',
    answer: 'Yes. Guests can use kitchen facilities including a refrigerator, stovetop, electric kettle, kitchenware and toaster. The Deluxe Apartment includes a private kitchenette and living room.',
  },
  {
    question: 'Do you offer airport transfers?',
    answer: 'Airport shuttle service is listed for an additional charge. Please contact the hotel before arrival so the team can confirm availability, timing and the fare.',
  },
  {
    question: 'Is breakfast included?',
    answer: 'Breakfast arrangements can vary by rate and availability. Please confirm with the hotel when booking; several restaurants are located approximately 100 metres away.',
  },
  {
    question: 'Is parking available?',
    answer: 'On-site parking is not listed. Please contact the hotel if you are arriving by car so the team can advise on the nearest available option.',
  },
  {
    question: 'What is your cancellation policy?',
    answer: 'Direct reservation requests can be cancelled from your guest account before confirmation. Once confirmed, please call the hotel directly so the team can apply the appropriate terms to your stay.',
  },
  {
    question: 'Are children and pets allowed?',
    answer: 'Children older than 4 are welcome. Cots and extra beds are not available, and pets are not allowed. Smoking, parties and events are not permitted.',
  },
]

export const formatLKR = (value: number) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(value)
