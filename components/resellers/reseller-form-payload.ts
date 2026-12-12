import { FieldValues } from "react-hook-form";

const RESELLER_IMAGE_KEYS = ["avatar", "nid_front", "nid_back"] as const;

/**
 * What the reseller form sends. Images upload on their own. The edit form has no
 * password field, so it never sends a password: a value loaded with the record would
 * otherwise go back to the API and replace the reseller's login password.
 */
export function resellerFormPayload(values: FieldValues, mode: "create" | "edit"): FieldValues {
    const payload = { ...values };
    for (const key of RESELLER_IMAGE_KEYS) {
        delete payload[key];
    }
    delete payload.nid;
    if (mode === "edit") delete payload.password;
    return payload;
}
