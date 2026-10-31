/** Transfer details supplied by the couple; PayID registration is not verified. These are
 * public UI details; the disclosure is not an access-control boundary. */
export interface WishingWellDetails {
  readonly accountName?: string;
  readonly bsb?: string;
  readonly accountNumber?: string;
  readonly payId?: string;
}

export const wishingWellDetails: WishingWellDetails = {
  accountName: "Kevin Nguyen",
  bsb: "670864",
  accountNumber: "10387307",
  payId: "0421606978",
};

export async function copyGiftDetail(label: string, value: string, clipboard: Pick<Clipboard, "writeText"> | undefined): Promise<string> {
  if (!clipboard) return `Copy isn’t available in this browser. Please select and copy the ${label.toLowerCase()} manually.`;
  try {
    await clipboard.writeText(value);
    return `${label} copied.`;
  } catch {
    return `Couldn’t copy the ${label.toLowerCase()}. Please select and copy it manually.`;
  }
}
