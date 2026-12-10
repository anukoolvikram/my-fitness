import { Dumbbell, House, TrendingUp, User, UtensilsCrossed } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/workout", label: "Workout", icon: Dumbbell },
  { href: "/diet", label: "Diet", icon: UtensilsCrossed },
  { href: "/progress", label: "Progress", icon: TrendingUp },
  { href: "/profile", label: "Profile", icon: User },
] as const;
