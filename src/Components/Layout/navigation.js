import {
  FiCamera,
  FiDroplet,
  FiGrid,
  FiMessageCircle,
  FiUser
} from "react-icons/fi";

// Single source of navigation items for the public navbar, the sidebar and
// the mobile bottom navigation. Only existing routes are listed; Reports,
// Color Palette, AI Stylist pages, Wardrobe, Outfits and Shopping are hidden
// until they exist.

export const PUBLIC_NAV_ITEMS = [
  { label: "Home", to: "/" },
  { label: "How It Works", to: "/features" },
  { label: "Analyze", to: "/analysis" },
  { label: "Contact", to: "/contact" }
];

export const SIDEBAR_NAV_ITEMS = [
  { label: "Overview", to: "/dashboard", icon: FiGrid },
  { label: "My Analysis", to: "/results", icon: FiDroplet },
  { label: "New Analysis", to: "/analysis", icon: FiCamera }
];

// Stylist has no route yet: it opens the existing chatbot (see openChat).
export const MOBILE_NAV_ITEMS = [
  { label: "Overview", to: "/dashboard", icon: FiGrid },
  { label: "Analyze", to: "/analysis", icon: FiCamera },
  { label: "Results", to: "/results", icon: FiDroplet },
  { label: "Stylist", action: "open-chat", icon: FiMessageCircle },
  { label: "Profile", to: "/user-profile", icon: FiUser }
];

// Event understood by ChatWindow to open the existing Fashion Adviser.
export const OPEN_CHAT_EVENT = "angelic:open-chat";

export const openChat = () => {
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT));
};
