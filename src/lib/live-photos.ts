// Pictures for the /live page that are already published on the NIUM website (nium.org.in), with its
// titles and dates. They load from there; one that the website removes is simply left out. Photos
// uploaded under "Audits & reports" are shown ahead of these.
const site = (file: string) => `https://nium.org.in/assets/${file}`;
const at = (path: string) => `https://nium.org.in/__l5e/assets-v1/${path}`;
// Pictures added in the website's own admin. The token is part of the picture's public address there.
const up = (path: string) => `https://ximxwazfuzqeiitmuwyp.supabase.co/storage/v1/object/sign/posters/${path}`;

/** `date` is a day (YYYY-MM-DD); `when` is the website's own wording, which may be a period. */
export type Picture = { src: string; title: string; date?: string | null; when?: string };

export const AGREEMENT_PHOTOS: Picture[] = [
  { src: at("2735f7ec-13a0-4cb8-948d-e53ddb1a460b/unh-signing.jpg"), title: "Cooperation Agreement signing ceremony: Municipal Administration & UN-Habitat", date: "2026-10-08" },
  { src: at("0f2dc8d8-9f2a-4c89-8abb-580b13be6892/unh-exchange.jpg"), title: "Exchange of the Municipal Administration & UN-Habitat agreement", date: "2026-10-08" },
  { src: at("8f8fee8e-1860-4b8c-801c-a4d63311319d/unh-group-2.jpg"), title: "Municipal Administration & UN-Habitat Cooperation Agreement", date: "2026-10-08" },
];

// Photographs, from the website's Gallery of Events. The first ones also fill the slideshow at the top.
export const EVENT_PHOTOS: Picture[] = [
  { src: at("9061bbaf-c103-4db0-a02a-90587b092821/cm-model.jpg"), title: "Hon’ble Chief Minister inspects the model of the proposed NIUM campus at Bharat Future City", when: "20 Nov 2026" },
  { src: at("2317db95-8f1a-41ab-9725-45cdf2819930/cm-presentation.jpg"), title: "Hon’ble Chief Minister reviews the NIUM campus development presentation at Bharat Future City", when: "20 Nov 2026" },
  { src: at("83aa2a36-0234-4482-9edd-49a8be3da656/cm-welcome.jpg"), title: "Foundation stone laying ceremony of NIUM at Bharat Future City", when: "20 Nov 2026" },
  { src: at("e052d0c8-d626-40c1-acba-dc55e6f5fae1/gedsi-workshop-december.jpg"), title: "Financing & Institutionalising GEDSI: From Policy to Practice", when: "14 Dec 2026" },
  { src: at("ebb460bc-b248-42dd-94fb-fdcfc459ae8b/gedsi-workshop-group-december.jpg"), title: "GEDSI Consultative Workshop: participants", when: "14 Dec 2026" },
  { src: at("86379d8a-b8c2-4906-95ad-f422c22b9658/municipal-finance-workshop-december.jpg"), title: "Workshop on Market Based Financing & Telangana Municipal Finance Academy", when: "18 Dec 2026" },
  { src: up("slider/73a75518-afdf-441b-afcd-a1e16e816827.jpeg?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3NsaWRlci83M2E3NTUxOC1hZmRmLTQ0MWItYWZjZC1hMWUxNmU4MTY4MjcuanBlZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTUyNDU3OTksImV4cCI6MjExMDYwNTc5OX0.aIcZOUaxHqQ9xNupIpDAOGzyKCiL6HQ3jXfrI4EX2uY"), title: "Workshop on DPR preparation and drafting ToRs, in collaboration with the World Bank", when: "12–13 Nov 2026" },
  { src: at("458f5cf2-8172-4acd-b9a3-4e66a212b8de/unh-memento.jpg"), title: "UN-Habitat delegation", when: "8 Oct 2026" },
  { src: at("73be8fe7-30e0-4d96-9633-70af6e9bad6c/municipal-finance-address-december.jpg"), title: "Address at the Workshop on Market Based Financing & Telangana Municipal Finance Academy", when: "18 Dec 2026" },
  { src: at("cdad6a64-f102-4387-a7bf-6f042704baa2/unh-group-1.jpg"), title: "Officials and team at the UN-Habitat agreement signing", when: "8 Oct 2026" },
  { src: at("c33d1476-97c3-492b-8ca2-2426dc9bca47/used-water-3.jpg"), title: "Workshop on safe and sustainable reuse of treated used water in Telangana", when: "21 Sep 2026" },
  { src: at("d333e08f-fb0c-4e48-91fd-274af9645f25/used-water-1.jpg"), title: "Treated used water reuse workshop", when: "21 Sep 2026" },
  { src: at("dbb2d29f-b56a-49de-a908-a4a3fb6f0c29/used-water-2.jpg"), title: "Treated used water reuse workshop: inaugural session", when: "21 Sep 2026" },
  { src: at("991d47e5-d696-48d1-9f7d-5345a41aecae/ucf-workshop.jpg"), title: "Capacity building workshop on the Urban Challenge Fund" },
  { src: at("f84263c1-7c72-4ba2-879d-9df6c7d65dd1/parvat-manthan.jpg"), title: "Knowledge exchange with delegates from the Indian Himalayan Region under Parvat Manthan, organised by NIUA" },
  { src: at("729aaa90-ec7e-46d1-ba45-25c006545496/madam_1.jpg"), title: "Women Mayors and Chairpersons programme: participants at NIUM", when: "30 Apr 2026" },
  { src: at("e6553afa-18f6-447d-845a-89a4281749d2/madam_2.jpg"), title: "Lamp lighting at a capacity building programme", when: "30 Apr 2026" },
  { src: site("gallery-park-visit-Z3_bqQ5R.jpeg"), title: "Field visit: urban green spaces" },
  { src: site("gallery-hudco-D0HvLi5I.jpeg"), title: "HUDCO 56th Foundation Day recognition" },
  { src: site("event-conclave-BrzwqEdK.jpg"), title: "Hyderabad Policy Conclave" },
  { src: site("event-policy-8xK-tGpR.jpg"), title: "Policy roundtable" },
  { src: site("gallery-meeting-3-CeFGixPs.jpeg"), title: "International delegation roundtable" },
  { src: site("gallery-meeting-2-CxXmWX0e.jpeg"), title: "Strategic consultation session" },
  { src: site("gallery-meeting-4-D8tjVJpr.jpeg"), title: "Cross-sector working group convening" },
];

// Event posters, from the website's Events section, newest first.
export const EVENT_POSTERS: Picture[] = [
  { src: up("whats-on/71961e30-1543-48e6-9d44-9bcb0f5191f7.png?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uLzcxOTYxZTMwLTE1NDMtNDhlNi05ZDQ0LTliY2IwZjUxOTFmNy5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk4MDIxNTgwLCJleHAiOjIxMTMzODE1ODB9.Z1lOZo7gHgGIDi0DB-41QnwDFJ1A28kV0-Ls9zZoyck"), title: "Master class: reuse of treated waste water", when: "21 Dec 2026" },
  { src: up("whats-on/fbef1c21-4adc-4e8d-886f-95e7b0475562.png?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uL2ZiZWYxYzIxLTRhZGMtNGU4ZC04ODZmLTk1ZTdiMDQ3NTU2Mi5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3OTI1MTgxLCJleHAiOjIxMTMyODUxODF9.enzGhybL02509JymgowgadBAew89cd2OAy5jxviJe6E"), title: "Workshop on Market Based Financing & Telangana Municipal Finance Academy", when: "18 Dec 2026" },
  { src: up("whats-on/ec4f8a61-e3c1-40e1-b854-6ae991464028.png?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uL2VjNGY4YTYxLWUzYzEtNDBlMS1iODU0LTZhZTk5MTQ2NDAyOC5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3OTI1MzkyLCJleHAiOjIxMTMyODUzOTJ9.55RLwfRGNotSsO_JiEA7rFqrznQzbHTkFbxYbd4JX_o"), title: "GEDSI matrix for urban projects, CDMA Telangana", when: "14 Dec 2026" },
  { src: up("whats-on/f6b7a4be-39bf-4f69-b5a1-7b963af3f5a0.png?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uL2Y2YjdhNGJlLTM5YmYtNGY2OS1iNWExLTdiOTYzYWYzZjVhMC5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3OTI1MjY1LCJleHAiOjIxMTMyODUyNjV9.IgTEnRmEftAzrpYeNcuuAN37Lw_khfkFUcLsuX2f2Og"), title: "Telangana Urban GEDSI Framework: multi-stakeholder consultative workshop", when: "14 Dec 2026" },
  { src: up("whats-on/d5edf506-22f3-429c-83f3-5f4522963941.png?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uL2Q1ZWRmNTA2LTIyZjMtNDI5Yy04M2YzLTVmNDUyMjk2Mzk0MS5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk2Mjg5Nzg3LCJleHAiOjIxMTE2NDk3ODd9.Fgu8cC5yI8qR2dy6N7vE7CtxhxTYkULxwy46xU2mb5A"), title: "Five-day residential training on citizen-centric urban governance for 54 Municipal Executive Officers from Bihar", when: "30 Nov – 4 Dec 2026" },
  { src: up("whats-on/41eaae72-e78f-46e7-a860-f230b366913a.png?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uLzQxZWFhZTcyLWU3OGYtNDZlNy1hODYwLWYyMzBiMzY2OTEzYS5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk2MjkwMTgzLCJleHAiOjIxMTE2NTAxODN9.-2i1o89pe2gxpLkd5ttEUMaWPljS6nSAVQR0rnbUtH8"), title: "Urban resilience and stakeholders consultation workshop on EAP projects, Mahabubnagar", when: "28 Nov 2026" },
  { src: up("whats-on/fa254278-8785-42e4-ac21-be358f72bbbd.jpeg?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uL2ZhMjU0Mjc4LTg3ODUtNDJlNC1hYzIxLWJlMzU4ZjcyYmJiZC5qcGVnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzkyNDc4NCwiZXhwIjoyMTEzMjg0Nzg0fQ.RGj8jpXnJFhjn1K8PhAVMf4PFdCBdMbJd1iSw4niFkU"), title: "Training and orientation session on urban circularity and solid waste management", when: "19 Nov 2026" },
  { src: up("whats-on/8a07f293-b873-4f3b-b8b8-e366fcb172da.jpeg?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uLzhhMDdmMjkzLWI4NzMtNGYzYi1iOGI4LWUzNjZmY2IxNzJkYS5qcGVnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NTY3MzY0MywiZXhwIjoyMTExMDMzNjQzfQ.yFWssPmStRr9z6VwaPD3He5jj98ohItctowCGPXuZHU"), title: "KfW’s mission to Telangana: draft agreements for T-CRUTI Phase 1", when: "18 Nov 2026" },
  { src: up("whats-on/bca43997-d054-4ad9-ba69-f28dbfed56dd.jpeg?token=eyJraWQiOiIxOGE0ZjYyOS1hYjRiLTRiNjUtOWViZi0yMWIzMjgwYTYyNTgiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJwb3N0ZXJzL3doYXRzLW9uL2JjYTQzOTk3LWQwNTQtNGFkOS1iYTY5LWYyOGRiZmVkNTZkZC5qcGVnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzkyNTA1MSwiZXhwIjoyMTEzMjg1MDUxfQ.6wNxthDE6P6L2TEm1tx4MEedn4-6IphL0LFNxhpp77A"), title: "Two-day workshop on DPR preparation, in collaboration with the World Bank", when: "12–13 Nov 2026" },
  { src: at("037a5e2a-fcdd-4c11-8ae7-fb6a724fa853/ucf-raipur.jpg"), title: "Address to partners and neighbouring states on the Urban Challenge Fund, Nawa Raipur", when: "21 Oct 2026" },
  { src: at("d2f04346-8807-4de0-abc4-bff21c011fc2/world-bank-13oct.jpg"), title: "World Bank meeting reviewing Telangana urban infrastructure", when: "13 Oct 2026" },
  { src: at("f6f3c39c-1cc3-4588-bf0e-719c7824f0f2/ward-officers-batch4.jpg"), title: "Capacity building programme for Ward Officers (Batch 4) on sanitation and solid waste management, RCUES, Osmania University", when: "12–14 Oct 2026" },
  { src: at("405bbd97-aec0-4211-8979-8fe6f8a4ecad/ward-officers-batch2.jpg"), title: "Capacity building programme for Ward Officers (Batch 2) on sanitation and solid waste management, RCUES, Osmania University", when: "29 Sep – 1 Oct 2026" },
  { src: at("63e7c6ce-6d47-4bbd-9c64-f5c789e5885b/world-bank-tutjp.jpg"), title: "World Bank meeting on the Telangana Urban Transformation and Jobs Programme", when: "15–23 Sep 2026" },
  { src: at("534b4d5d-d637-4be9-a1a0-6f95203eacbd/ward-officers-swm.png"), title: "Capacity building programme for Ward Officers on sanitation and solid waste management, RCUES, Osmania University", when: "21–23 Sep 2026" },
  { src: at("d7bad23b-2b52-4cb8-b3de-6735f60350bc/ward-members-31jul.jpg"), title: "Training programme for Ward Members, ESCI, Hyderabad", when: "31 Jul 2026" },
  { src: at("fe5b7ea1-8e63-4fe5-9b38-411dd52e7ecb/aiccc-prebid.png"), title: "Pre-bid meeting: selection of agency for AI-ICCC", when: "17 Jul 2026" },
  { src: at("73c2b2eb-a68d-4c5a-a359-b30bdb7b4f30/marammat.jpg"), title: "Marammat: Caring for Our City, repair café and roundtable", when: "13–14 Jul 2026" },
  { src: at("30d6c4e8-0395-4aad-8d00-8e96844dc0c2/urban_x_challenge.jpg"), title: "UrbanX Challenge Ideathon: Build Our Future Telangana", when: "12–13 Jun 2026" },
  { src: at("8cb13234-fe4b-4c20-aa8a-0012800c2bbb/urban_innovation_and_incubation.jpg"), title: "Urban Innovation and Incubation Center, a flagship initiative of NIUM", when: "Jun 2026" },
  { src: at("aaa9b766-5724-442d-8e3f-740f8865a34b/happy-sundays.png"), title: "Happy Sundays: Achampet, Kothur & Manuguru", when: "17 May 2026" },
  { src: at("b23b6b37-dce4-4e33-9620-af94d7be9534/happy_sundays_2.png"), title: "Happy Sundays: 12 Sundays, 13,000 citizens across ULBs", when: "May 2026" },
  { src: at("c2a59792-a5b6-48a6-84c3-46380c99b889/happy_sundays_1.jpg"), title: "Happy Sundays: Joyful Spaces, Active Citizens, Stronger Communities", when: "May 2026" },
  { src: at("8bf273d9-6b37-488a-a6b2-e93dd3b65f23/campaign_media_1778582611_fc5190.jpg"), title: "Orientation programme to ULBs on CITIIS 2.0", when: "May 2026" },
  { src: at("31587b09-a39c-47ca-b40e-759bb35c5cae/capacity_building_women.jpg"), title: "Capacity building for Women Mayors and Chairpersons in Telangana", when: "30 Apr – 1 May 2026" },
  { src: at("27c13cad-a8e2-4ca2-b9d5-5e18922ddc81/women-leaders.png"), title: "Empowering Women Leaders for Transformative Urban Governance", when: "30 Apr 2026" },
  { src: at("ceded940-8f40-4061-a3ec-4e4ac68b3cfe/prajapalana.jpg"), title: "Praja Palana – Pragathi Pranalika: 99 Days Action Plan", when: "6 Mar – 12 Jun 2026" },
];
