// Flat sticker faces for the passport, critter list and map panel (drawn in a -60..60 box, like the original app).
// Placeholder art until the artist's real sticker designs are ready.

const eye = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="4.6" fill="#1E1714"/><circle cx="${x + 1.6}" cy="${y - 1.6}" r="1.5" fill="#fff"/>`;

export const STICKER_ART: Record<string, string> = {
  // Panty Master: grey chef rat with a chef's hat
  chef: `
    <circle cx="-25" cy="-12" r="14" fill="#9C939A"/><circle cx="-25" cy="-12" r="8" fill="#F2B8C6"/>
    <circle cx="25" cy="-12" r="14" fill="#9C939A"/><circle cx="25" cy="-12" r="8" fill="#F2B8C6"/>
    <ellipse cx="0" cy="6" rx="25" ry="23" fill="#9C939A"/>
    <ellipse cx="0" cy="18" rx="13" ry="10" fill="#EDE6E8"/>
    ${eye(-10, 2)}${eye(10, 2)}
    <circle cx="0" cy="13" r="4" fill="#E58FA5"/>
    <path d="M-6 15 L-26 11 M-6 17 L-26 19 M6 15 L26 11 M6 17 L26 19" stroke="#5E5559" stroke-width="1.2"/>
    <rect x="-16" y="-24" width="32" height="9" rx="2" fill="#FFFFFF" stroke="#D9D4D6"/>
    <circle cx="-11" cy="-31" r="9" fill="#FFFFFF"/><circle cx="0" cy="-36" r="10" fill="#FFFFFF"/><circle cx="11" cy="-31" r="9" fill="#FFFFFF"/>`,
  // Mr Log: sleepy beaver with swirly eyes, buck teeth and an espresso
  beaver: `
    <circle cx="-20" cy="-20" r="7" fill="#6E4630"/><circle cx="20" cy="-20" r="7" fill="#6E4630"/>
    <ellipse cx="0" cy="2" rx="27" ry="25" fill="#8B5A3C"/>
    <ellipse cx="0" cy="14" rx="15" ry="11" fill="#D9B48F"/>
    <circle cx="-11" cy="-4" r="6" fill="#fff" stroke="#3A2618" stroke-width="1.4"/><path d="M-11 -4 m-3 0 a3 3 0 1 1 3 3 a1.6 1.6 0 1 1 -1.4 -2" stroke="#3A2618" stroke-width="1.2" fill="none"/>
    <circle cx="11" cy="-4" r="6" fill="#fff" stroke="#3A2618" stroke-width="1.4"/><path d="M11 -4 m-3 0 a3 3 0 1 1 3 3 a1.6 1.6 0 1 1 -1.4 -2" stroke="#3A2618" stroke-width="1.2" fill="none"/>
    <ellipse cx="0" cy="8" rx="5.5" ry="4" fill="#2B1D16"/>
    <rect x="-4.5" y="15" width="4" height="7" rx="1" fill="#fff"/><rect x="0.5" y="15" width="4" height="7" rx="1" fill="#fff"/>
    <rect x="20" y="18" width="13" height="12" rx="2" fill="#FFFFFF" stroke="#C9B9A6"/><path d="M33 21 q5 3 0 6" stroke="#C9B9A6" stroke-width="2" fill="none"/>
    <path d="M24 14 q2 -4 0 -7 M29 14 q2 -4 0 -7" stroke="#B8A898" stroke-width="1.4" fill="none"/>`,
  // Mrs Brewer: orange critter with a flat cap and an eye patch
  brewer: `
    <path d="M-24 -10 L-20 -30 L-8 -18Z" fill="#D98E3A"/><path d="M24 -10 L20 -30 L8 -18Z" fill="#D98E3A"/>
    <ellipse cx="0" cy="4" rx="26" ry="24" fill="#D98E3A"/>
    <ellipse cx="0" cy="15" rx="14" ry="10" fill="#F7E1B5"/>
    <path d="M-26 -10 L26 4" stroke="#1E1714" stroke-width="2"/>
    <circle cx="-10" cy="0" r="7" fill="#1E1714"/>
    ${eye(10, 0)}
    <circle cx="0" cy="11" r="3.6" fill="#5A3417"/>
    <path d="M-5 17 q5 4 10 0" stroke="#5A3417" stroke-width="1.6" fill="none"/>
    <path d="M-24 -14 q24 -18 48 0 q-24 -4 -48 0Z" fill="#4A5A3A"/><path d="M-6 -15 q20 -2 34 6 q-18 2 -34 -6Z" fill="#3B4A2E"/>`,
  // Joetato: black and tan rottweiler pup with a pottery kiln hat
  rottie: `
    <ellipse cx="-26" cy="2" rx="9" ry="15" fill="#1F1A18" transform="rotate(18 -26 2)"/>
    <ellipse cx="26" cy="2" rx="9" ry="15" fill="#1F1A18" transform="rotate(-18 26 2)"/>
    <ellipse cx="0" cy="4" rx="25" ry="24" fill="#2B2422"/>
    <circle cx="-10" cy="-8" r="3" fill="#C98340"/><circle cx="10" cy="-8" r="3" fill="#C98340"/>
    <ellipse cx="0" cy="15" rx="14" ry="11" fill="#C98340"/>
    ${eye(-10, 0)}${eye(10, 0)}
    <ellipse cx="0" cy="10" rx="5" ry="3.6" fill="#120E0D"/>
    <path d="M-5 16 q5 4 10 0" stroke="#5A3417" stroke-width="1.6" fill="none"/>
    <ellipse cx="0" cy="22" rx="3.4" ry="4" fill="#F28AA0"/>
    <circle cx="-16" cy="16" r="2.4" fill="#4FA3E0"/><circle cx="17" cy="-2" r="2" fill="#F2C94C"/><circle cx="13" cy="20" r="1.8" fill="#E05A8A"/>
    <rect x="-13" y="-38" width="26" height="18" rx="6" fill="#C2774E"/><rect x="-5" y="-31" width="10" height="7" rx="1" fill="#5A3417"/>
    <rect x="2" y="-46" width="5" height="9" fill="#A35E3C"/>`,
  // Pip: the friendly orange trail critter
  pip: `
    <circle cx="-20" cy="-18" r="9" fill="#F28C38"/><circle cx="-20" cy="-18" r="4.5" fill="#FBD7A8"/>
    <circle cx="20" cy="-18" r="9" fill="#F28C38"/><circle cx="20" cy="-18" r="4.5" fill="#FBD7A8"/>
    <ellipse cx="0" cy="4" rx="26" ry="24" fill="#F28C38"/>
    <ellipse cx="0" cy="14" rx="15" ry="11" fill="#FBD7A8"/>
    ${eye(-10, 0)}${eye(10, 0)}
    <circle cx="0" cy="9" r="3.4" fill="#5A3417"/>
    <path d="M-6 14 q6 6 12 0" stroke="#5A3417" stroke-width="1.8" fill="none"/>
    <circle cx="-17" cy="10" r="3.4" fill="#F7A0A0" opacity=".7"/><circle cx="17" cy="10" r="3.4" fill="#F7A0A0" opacity=".7"/>`,
};

// critters added in the Impact tab get their first letter instead
export function letterArt(letter: string) {
  return `<text x="0" y="16" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="52" fill="#FFFFFF">${letter.replace(/[&<>"']/g, "")}</text>`;
}
