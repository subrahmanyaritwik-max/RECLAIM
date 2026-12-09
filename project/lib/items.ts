export const CATEGORIES = [
  'Bags',
  'Electronics',
  'ID & Cards',
  'Bottles',
  'Chargers',
  'Stationery',
  'Keys',
  'Accessories',
] as const

export type Category = (typeof CATEGORIES)[number]

export const LOCATIONS = [
  'Main Library',
  'Student Union',
  'Science Building',
  'Engineering Hall',
  'Sports Centre',
  'Campus Café',
  'Lecture Theatre A',
  'Residence Halls',
] as const

export type CampusLocation = (typeof LOCATIONS)[number]

export type ItemStatus = 'found' | 'lost'

export type Item = {
  id: string
  title: string
  category: Category
  status: ItemStatus
  location: CampusLocation
  locationDetail: string
  reportedAt: string
  description: string
  image: string
  /** Sample records shipped with the frontend. Real reports will come from the API. */
  isDemo: true
}

export const DEMO_ITEMS: Item[] = [
  {
    id: 'demo-black-backpack',
    title: 'Black Backpack',
    category: 'Bags',
    status: 'found',
    location: 'Main Library',
    locationDetail: 'Level 2 quiet study, near the window desks',
    reportedAt: '2026-12-08T15:20:00Z',
    description:
      'Plain black backpack with a padded laptop sleeve. Contains a few textbooks. Handed in at the library front desk.',
    image: '/images/items/backpack.jpg',
    isDemo: true,
  },
  {
    id: 'demo-wireless-earbuds',
    title: 'Wireless Earbuds',
    category: 'Electronics',
    status: 'found',
    location: 'Sports Centre',
    locationDetail: 'Changing rooms, bench by the lockers',
    reportedAt: '2026-12-08T09:45:00Z',
    description: 'White wireless earbuds in a charging case. Both earbuds present. Case has a small scratch on the lid.',
    image: '/images/items/earbuds.jpg',
    isDemo: true,
  },
  {
    id: 'demo-student-id',
    title: 'Student ID Card',
    category: 'ID & Cards',
    status: 'found',
    location: 'Student Union',
    locationDetail: 'Ground floor, next to the vending machines',
    reportedAt: '2026-12-07T18:10:00Z',
    description:
      'University ID card on a navy lanyard. Personal details are hidden — the owner will be asked to confirm their name and student number.',
    image: '/images/items/student-id.jpg',
    isDemo: true,
  },
  {
    id: 'demo-water-bottle',
    title: 'Water Bottle',
    category: 'Bottles',
    status: 'found',
    location: 'Lecture Theatre A',
    locationDetail: 'Row F, left aisle',
    reportedAt: '2026-12-07T11:30:00Z',
    description: 'Navy insulated steel bottle with several stickers on the side. Approx. 750ml.',
    image: '/images/items/water-bottle.jpg',
    isDemo: true,
  },
  {
    id: 'demo-laptop-charger',
    title: 'Laptop Charger',
    category: 'Chargers',
    status: 'found',
    location: 'Engineering Hall',
    locationDetail: 'Computer lab 3.14, under desk 12',
    reportedAt: '2026-12-06T16:05:00Z',
    description: 'White USB-C laptop charger with a 2m cable. Left plugged in at the end of a lab session.',
    image: '/images/items/charger.jpg',
    isDemo: true,
  },
  {
    id: 'demo-notebook',
    title: 'Notebook',
    category: 'Stationery',
    status: 'found',
    location: 'Campus Café',
    locationDetail: 'Table by the entrance',
    reportedAt: '2026-12-06T13:40:00Z',
    description: 'Dark green A5 spiral notebook with handwritten lecture notes. A pen was clipped to the cover.',
    image: '/images/items/notebook.jpg',
    isDemo: true,
  },
  {
    id: 'demo-house-keys',
    title: 'House Keys with Blue Tag',
    category: 'Keys',
    status: 'lost',
    location: 'Residence Halls',
    locationDetail: 'Somewhere between Block C and the bus stop',
    reportedAt: '2026-12-08T21:15:00Z',
    description: 'Three keys on a silver ring with a small blue fabric tag. Lost on the walk back from the evening shuttle.',
    image: '/images/items/keys.jpg',
    isDemo: true,
  },
  {
    id: 'demo-smartphone',
    title: 'Smartphone in Clear Case',
    category: 'Electronics',
    status: 'lost',
    location: 'Science Building',
    locationDetail: 'Possibly lab 1.02 or the ground floor corridor',
    reportedAt: '2026-12-07T14:50:00Z',
    description: 'Black smartphone in a clear case with a transit card tucked inside. Lock screen shows a mountain photo.',
    image: '/images/items/phone.jpg',
    isDemo: true,
  },
  {
    id: 'demo-glasses',
    title: 'Tortoiseshell Glasses',
    category: 'Accessories',
    status: 'lost',
    location: 'Main Library',
    locationDetail: 'Level 1 group study rooms',
    reportedAt: '2026-12-05T10:25:00Z',
    description: 'Prescription glasses with tortoiseshell frames, in a soft grey case.',
    image: '/images/items/glasses.jpg',
    isDemo: true,
  },
]

export function getItem(id: string) {
  return DEMO_ITEMS.find((item) => item.id === id)
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
})

export function formatDate(iso: string) {
  return dateFormatter.format(new Date(iso))
}

export function formatDateTime(iso: string) {
  return `${dateTimeFormatter.format(new Date(iso))} UTC`
}
