import { describe, expect, it } from "vitest";
import { copyGiftDetail, wishingWellDetails } from "../src/module/wedding/wishing-well.config";

describe("wishing well", () => {
  it("uses the couple’s supplied transfer details as strings", () => {
    expect(wishingWellDetails).toEqual({
      accountName: "Kevin Nguyen",
      bsb: "670864",
      accountNumber: "10387307",
      payId: "0421606978",
    });
  });

  it("copies the mobile PayID with its leading zero intact", async () => {
    const copied: string[] = [];
    await copyGiftDetail("PayID", wishingWellDetails.payId!, {
      writeText: async (value) => { copied.push(value); },
    });
    expect(copied).toEqual(["0421606978"]);
  });

  it("reports successful copying only after the clipboard resolves", async () => {
    const copied: string[] = [];
    const result = await copyGiftDetail("Account name", "Example name", {
      writeText: async (value) => { copied.push(value); },
    });
    expect(copied).toEqual(["Example name"]);
    expect(result).toBe("Account name copied.");
  });

  it("offers manual copying when clipboard access is unsupported", async () => {
    expect(await copyGiftDetail("BSB", "test value", undefined)).toContain("Please select and copy");
  });

  it("handles rejected clipboard access without claiming success", async () => {
    const result = await copyGiftDetail("Account number", "test value", {
      writeText: async () => { throw new Error("Permission denied"); },
    });
    expect(result).toContain("Couldn’t copy");
    expect(result).toContain("manually");
  });
});
