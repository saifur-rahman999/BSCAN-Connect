import { enMessages } from "@/i18n/messages/en";

export const primaryNavigation = [
  { href: "/support", label: enMessages.navigation.items.support },
  { href: "/opportunities", label: enMessages.navigation.items.opportunities },
  { href: "/organizations", label: enMessages.navigation.items.organizations },
  { href: "/referrals", label: enMessages.navigation.items.referrals },
  { href: "/applications", label: enMessages.navigation.items.applications },
  { href: "/saved", label: enMessages.navigation.items.saved },
  { href: "/notifications", label: enMessages.navigation.items.notifications },
  { href: "/profile", label: enMessages.navigation.items.profile },
] as const;
