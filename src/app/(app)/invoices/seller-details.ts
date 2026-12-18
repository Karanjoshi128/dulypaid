import type { Workspace } from "@prisma/client";
import type { SellerDetails } from "./finish-details";

/** The workspace fields the invoice form's "Finish your invoice details" step needs. */
export function sellerDetails(ws: Workspace): SellerDetails {
  return {
    name: ws.name,
    legalName: ws.legalName ?? "",
    pan: ws.pan ?? "",
    addressLine1: ws.addressLine1 ?? "",
    city: ws.city ?? "",
    pincode: ws.pincode ?? "",
    stateCode: ws.stateCode ?? "",
    gstRegistered: ws.gstRegistered,
    gstin: ws.gstin ?? "",
    hasPayout: Boolean((ws.bankAccountNumber && ws.bankIfsc) || ws.upiId),
  };
}
