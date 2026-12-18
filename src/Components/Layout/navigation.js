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
  { label: "How it works", to: "/features" },
  { label: "Analyse", to: "/analysis" },
  { label: "Contact", to: "/contact" }
];

export const SIDEBAR_NAV_ITEMS = [
  { label: "Lookbook", to: "/dashboard", icon: FiGrid },
  { label: "Latest result", to: "/results", icon: FiDroplet },
  { label: "New analysis", to: "/analysis", icon: FiCamera },
  { label: "Stylist", action: "open-chat", icon: FiMessageCircle },
  { label: "Profile", to: "/user-profile", icon: FiUser }
];

// Stylist has no route yet: it opens the existing chatbot (see openChat).
export const MOBILE_NAV_ITEMS = [
  { label: "Lookbook", to: "/dashboard", icon: FiGrid },
  { label: "Analyse", to: "/analysis", icon: FiCamera },
  { label: "Results", to: "/results", icon: FiDroplet },
  { label: "Stylist", action: "open-chat", icon: FiMessageCircle },
  { label: "Profile", to: "/user-profile", icon: FiUser }
];

// Event understood by ChatWindow to open the existing Fashion Adviser.
export const OPEN_CHAT_EVENT = "angelic:open-chat";

export const openChat = () => {
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT));
};
