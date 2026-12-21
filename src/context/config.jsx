// Brand theme per deployment: VITE_BRAND=teal (HOPE / Serenity, the default) or
// VITE_BRAND=blue (the original template blue).
const BRAND_THEMES = { teal: 'HOPE_TEAL_THEME', blue: 'BLUE_THEME' };
const brand = (import.meta.env.VITE_BRAND || 'teal').toLowerCase();

// Organization named in the Section 2 consent and policy forms, per deployment:
// VITE_ORG_NAME (full name) and VITE_ORG_SHORT_NAME (as in "Holliday's staff").
// Defaults keep the current wording. Changing them changes the text clients
// sign, so treat a change like any other change to the legal wording.
const envText = (value, fallback) => (typeof value === 'string' && value.trim() ? value.trim() : fallback);
export const ORG_NAME = envText(import.meta.env.VITE_ORG_NAME, "Holliday's Helping Hands");
export const ORG_SHORT_NAME = envText(import.meta.env.VITE_ORG_SHORT_NAME, "Holliday's");

const config = {
    activeDir: 'ltr', // This can be ltr or rtl
    activeMode: 'light', // This can be light or dark
    activeTheme: BRAND_THEMES[brand] || 'HOPE_TEAL_THEME', // HOPE_TEAL_THEME, BLUE_THEME, GREEN_THEME, AQUA_THEME, PURPLE_THEME, CYAN_THEME, ORANGE_THEME
    activeLayout: 'vertical', // This can be vertical or horizontal
    isLayout: 'boxed', // This can be full or boxed
    isSidebarHover: false,
    isCollapse: 'full-sidebar',
    isLanguage: 'en',
    isCardShadow: true,
    isMobileSidebar: false,
    isHorizontal: false,
    isBorderRadius: 10,
    sidebarWidth: 256,
    miniSidebarWidth: 75,
    topbarHeight: 64,
};

export default config;
