// Partner logos for the /live page, served by the NIUM website (nium.org.in, "Partnerships").
// If the website replaces a file, update its address here; until then the name shows instead.
const at = (path: string) => `https://nium.org.in/__l5e/assets-v1/${path}`;

export type Partner = { name: string; logo: string; /** White artwork that needs a dark tile behind it. */ dark?: boolean };

export const PARTNERS: Partner[] = [
  { name: "NIUA, New Delhi", logo: at("c93363ed-8988-4bf1-843a-9f62f15c0af7/niua.png"), dark: true },
  { name: "TISS", logo: at("e44f057a-1c1d-47df-bded-9c0050530d6b/tiss.png") },
  { name: "RCUES Hyderabad", logo: at("8b4615ab-94ef-466f-9902-9ea1ee578666/rcues.jpg") },
  { name: "HUDCO", logo: at("b16ade0d-71a8-43cd-a970-00b882791879/hudco.png") },
  { name: "NIT Calicut", logo: at("c1c771dc-1801-41fe-9539-22b838f4e7d2/nitc.png") },
  { name: "UNICEF", logo: at("1414b553-e810-4a35-a91e-3df8aa3ad642/unicef.png") },
  { name: "Bordeaux Métropole", logo: at("f3f7edda-da26-4b94-a144-f87425987b65/bordeaux.jpg") },
  { name: "World Monuments Fund", logo: at("6cb81d7c-6aca-4e68-a096-0ed171184e68/wmf.png") },
  { name: "AKTC", logo: at("3265a3e5-ebe0-48dd-a0b5-1e3c8eeea010/aktc.jpg") },
  { name: "ASI", logo: at("623dcb96-c73a-478f-a243-297fd6534aa6/asi.jpg") },
  { name: "QQSUDA", logo: at("ec9c7a4e-9377-4121-a9b1-65f955d37398/qqsuda.jpg") },
  // Kept with the app (public/logos), as the NIUM website has none of these.
  { name: "KfW", logo: "/logos/kfw.svg" },
  { name: "World Bank", logo: "/logos/world-bank.svg" },
  { name: "IIIT Hyderabad", logo: "/logos/iiit.jpg" },
  { name: "University of Hyderabad", logo: "/logos/uoh.png" },
  { name: "JNAFAU", logo: "/logos/jnafau.png" },
];

/** Clients whose logo is not in the honeycomb picture below. */
export const MORE_CLIENTS: Partner[] = [{ name: "Musi Riverfront Development Authority", logo: "/logos/musi.png" }];

/** The listed logos and the uploaded ones; an upload under a listed name takes that one's place. */
export function withUploads(listed: Partner[], uploads: Partner[]) {
  const same = (a: Partner, b: Partner) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
  return [...listed.map((p) => uploads.find((u) => same(u, p)) ?? p), ...uploads.filter((u) => !listed.some((p) => same(u, p)))];
}

/**
 * The website publishes its client logos as one honeycomb picture, so each is cut out of it by
 * the centre of its cell (in units where the picture is 1000 wide). `bottom` trims a cell early.
 */
export const CLIENTS_PICTURE = { src: at("0029be0b-eb1c-457d-8e1c-6bff06da50f0/nium-clients.png"), width: 1000, height: (1000 * 547) / 787 };
export const CLIENTS: { name: string; x: number; y: number; bottom?: number }[] = [
  { name: "Government of Telangana", x: 338, y: 130 },
  { name: "Government of Andhra Pradesh", x: 504, y: 227 },
  { name: "CDMA, Telangana", x: 671, y: 323 },
  { name: "HMDA", x: 338, y: 323 },
  { name: "GHMC", x: 338, y: 516 },
  { name: "HMWSSB", x: 171, y: 613, bottom: 45 },
  { name: "Hyderabad Growth Corridor", x: 504, y: 420 },
  { name: "DTCP, Telangana", x: 671, y: 516 },
  { name: "GIZ", x: 171, y: 420 },
];
