import { expect, test, vi } from "vitest";
import { traduire } from "../src/services/contratReel";

// Ce qu'ethers rend quand le contrat refuse une transaction : le code du refus, sans son nom
const refus = (data) => Object.assign(new Error("execution reverted"), { code: "CALL_EXCEPTION", data, revert: null });

test.each([
  ["0x7bbf19b4", "ClesManquantes"],
  ["0x707f7152", "NonAutorise"],
  ["0xb1c93eed", "MauvaiseEtape"],
])("le refus %s du contrat devient %s, et pas une panne de réseau", (data, nom) => {
  expect(traduire(refus(data)).message).toBe(nom);
});

test("une vraie panne reste une panne", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(traduire(Object.assign(new Error("timeout"), { code: "TIMEOUT" })).message).toBe("ReseauIndisponible");
  expect(traduire(refus("0x12345678")).message).toBe("ReseauIndisponible");
});
