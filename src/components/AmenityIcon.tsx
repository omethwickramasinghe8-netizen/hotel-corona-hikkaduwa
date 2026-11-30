import { Bath, Clock3, CookingPot, Leaf, Luggage, Map, Snowflake, Wifi } from 'lucide-react'

const icons = {
  wifi: Wifi,
  snowflake: Snowflake,
  kitchen: CookingPot,
  bath: Bath,
  leaf: Leaf,
  clock: Clock3,
  luggage: Luggage,
  tour: Map,
}

export function AmenityIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = icons[name as keyof typeof icons] ?? Map
  return <Icon size={size} strokeWidth={1.7} />
}
