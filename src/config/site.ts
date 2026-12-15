export interface NavItem {
  label: string;
  href: string;
}

/**
 * Temporary text-based brand configuration until company name and logo are finalized.
 */
export const siteConfig = {
  brandName: "NCET Exam Portal",
  brandTagline: "Computer-Based Mock Testing Platform",
  brandStatusNote: "NCET (4-Year ITEP) · CBT Preparation",
  description:
    "Focused online computer-based mock examination platform for NCET (National Common Entrance Test) aspirants in India, built with timed CBT simulation, server-verified evaluation, and detailed explanations.",
  supportEmail: "support@ncet-portal.example",
  primaryNav: [
    { label: "Mock Tests", href: "/mock-tests" },
    { label: "Practice", href: "/practice" },
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
  ] satisfies NavItem[],
  footerNav: {
    platform: [
      { label: "Home", href: "/" },
      { label: "Explore Mock Tests", href: "/mock-tests" },
      { label: "Topic Practice", href: "/practice" },
      { label: "About the Platform", href: "/about" },
      { label: "Contact & Support", href: "/contact" },
    ] satisfies NavItem[],
    account: [
      { label: "Student Sign In", href: "/login" },
      { label: "Student Registration", href: "/register" },
      { label: "My Bookmarks", href: "/bookmarks" },
    ] satisfies NavItem[],
  },
} as const;

