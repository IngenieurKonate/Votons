import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messageErreur } from "../src/services/erreurs";

// Faux fil de calcul : on décide de ce qu'il répond
let fils;
class FauxFil {
  constructor() {
    fils.push(this);
    this.terminate = vi.fn();
    this.postMessage = vi.fn();
  }
}

let prouverVote;
beforeEach(async () => {
  fils = [];
  vi.stubGlobal("Worker", FauxFil);
  vi.resetModules();
  ({ prouverVote } = await import("../src/services/preuves"));
});
afterEach(() => vi.unstubAllGlobals());

test("un fil de calcul qui ne se charge pas donne une erreur, puis un nouvel essai est possible", async () => {
  const essai = prouverVote({});
  fils[0].onerror({});
  await expect(essai).rejects.toThrow("CalculIndisponible");
  expect(fils[0].terminate).toHaveBeenCalled();
  expect(messageErreur("CalculIndisponible")).toMatch(/ne répond plus/);

  prouverVote({}).catch(() => {});
  expect(fils).toHaveLength(2);
});

test("un fichier non téléchargé n'est pas confondu avec une preuve impossible", async () => {
  const reseau = prouverVote({});
  const { numero } = fils[0].postMessage.mock.calls[0][0];
  fils[0].onmessage({ data: { numero, erreur: "Failed to fetch" } });
  await expect(reseau).rejects.toThrow("CalculIndisponible");

  const fausse = prouverVote({});
  fils[0].onmessage({ data: { numero: numero + 1, erreur: "Assert Failed" } });
  await expect(fausse).rejects.toThrow("PreuveImpossible");
});
