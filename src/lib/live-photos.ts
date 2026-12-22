// Pictures for the /live page that are already published on the NIUM website (nium.org.in).
// They load from there; one that the website removes is simply left out. Photos uploaded under
// "Audits & reports" are shown ahead of these.
const at = (path: string) => `https://nium.org.in/__l5e/assets-v1/${path}`;

export type Picture = { src: string; title: string; date?: string | null };

export const AGREEMENT_PHOTOS: Picture[] = [
  { src: at("2735f7ec-13a0-4cb8-948d-e53ddb1a460b/unh-signing.jpg"), title: "Cooperation Agreement signing ceremony: Municipal Administration & UN-Habitat", date: "2026-10-08" },
  { src: at("0f2dc8d8-9f2a-4c89-8abb-580b13be6892/unh-exchange.jpg"), title: "Exchange of the Municipal Administration & UN-Habitat agreement", date: "2026-10-08" },
  { src: at("8f8fee8e-1860-4b8c-801c-a4d63311319d/unh-group-2.jpg"), title: "Municipal Administration & UN-Habitat Cooperation Agreement", date: "2026-10-08" },
];

export const EVENT_PHOTOS: Picture[] = [
  { src: at("9061bbaf-c103-4db0-a02a-90587b092821/cm-model.jpg"), title: "Hon’ble Chief Minister inspects the model of the proposed NIUM campus at Bharat Future City" },
  { src: at("729aaa90-ec7e-46d1-ba45-25c006545496/madam_1.jpg"), title: "Women Mayors and Chairpersons programme" },
  { src: at("c33d1476-97c3-492b-8ca2-2426dc9bca47/used-water-3.jpg"), title: "Workshop on safe and sustainable reuse of treated used water in Telangana" },
  { src: at("458f5cf2-8172-4acd-b9a3-4e66a212b8de/unh-memento.jpg"), title: "UN-Habitat delegation" },
  { src: at("d2f04346-8807-4de0-abc4-bff21c011fc2/world-bank-13oct.jpg"), title: "World Bank meeting reviewing Telangana urban infrastructure" },
  { src: at("e6553afa-18f6-447d-845a-89a4281749d2/madam_2.jpg"), title: "Lamp lighting at a capacity building programme" },
  { src: at("83aa2a36-0234-4482-9edd-49a8be3da656/cm-welcome.jpg"), title: "Foundation stone laying ceremony of NIUM at Bharat Future City" },
  { src: at("d333e08f-fb0c-4e48-91fd-274af9645f25/used-water-1.jpg"), title: "Treated used water reuse workshop" },
  { src: at("f6f3c39c-1cc3-4588-bf0e-719c7824f0f2/ward-officers-batch4.jpg"), title: "Capacity building programme for Ward Officers, Batch 4" },
  { src: at("d7bad23b-2b52-4cb8-b3de-6735f60350bc/ward-members-31jul.jpg"), title: "Training programme for Ward Members" },
  { src: at("dbb2d29f-b56a-49de-a908-a4a3fb6f0c29/used-water-2.jpg"), title: "Treated used water reuse workshop: inaugural session" },
  { src: at("63e7c6ce-6d47-4bbd-9c64-f5c789e5885b/world-bank-tutjp.jpg"), title: "World Bank meeting on the Telangana Urban Transformation and Jobs Programme" },
  { src: at("405bbd97-aec0-4211-8979-8fe6f8a4ecad/ward-officers-batch2.jpg"), title: "Capacity building programme for Ward Officers, Batch 2" },
  { src: at("037a5e2a-fcdd-4c11-8ae7-fb6a724fa853/ucf-raipur.jpg"), title: "Address to partners and neighbouring states on the Urban Challenge Fund, Nawa Raipur" },
  { src: at("aaa9b766-5724-442d-8e3f-740f8865a34b/happy-sundays.png"), title: "Happy Sundays: Achampet, Kothur & Manuguru" },
];
