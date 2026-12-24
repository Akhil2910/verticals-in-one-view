import { describe, expect, it } from "vitest";
import { groupedPartners } from "./partners";

describe("partners on the live page", () => {
  it("come in the chosen order", () => {
    const groups = groupedPartners([]);
    expect(groups.map((g) => g.title)).toEqual(["Central Government", "Financial institutions", "Education institutes", "State Government", "International organisations"]);
    expect(groups[1]!.partners.map((p) => p.name)).toEqual(["HUDCO", "World Bank", "KfW"]);
    expect(groups.flatMap((g) => g.partners)).toHaveLength(16);
  });
  it("keep a replaced logo in its group and put new names last", () => {
    const groups = groupedPartners([{ name: "hudco", logo: "/a" }, { name: "New body", logo: "/b" }]);
    expect(groups[1]!.partners[0]!.logo).toBe("/a");
    expect(groups.at(-1)).toEqual({ title: "More partners", partners: [{ name: "New body", logo: "/b" }] });
  });
});
