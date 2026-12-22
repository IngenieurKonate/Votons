import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { creerApp } from "../app.js";
import { ErreurRelayeur } from "../demande.js";
import { demande, SITE } from "./exemples.js";

// Vrai serveur web, mais l'envoi à la blockchain est remplacé
let serveur, adresse, envoyer, sorties;
beforeEach(async () => {
  envoyer = vi.fn(async () => "0xabc");
  sorties = ["log", "info", "warn", "error"].map((nom) =>
    vi.spyOn(console, nom).mockImplementation(() => {}),
  );
  serveur = creerApp({ envoyer, sites: [SITE] }).listen(0);
  await new Promise((pret) => serveur.once("listening", pret));
  adresse = `http://127.0.0.1:${serveur.address().port}`;
});
afterEach(() => {
  serveur.close();
  vi.restoreAllMocks();
});

async function poster(corps, entetes) {
  const reponse = await fetch(`${adresse}/votes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: SITE, ...entetes },
    body: typeof corps === "string" ? corps : JSON.stringify(corps),
  });
  return { statut: reponse.status, corps: await reponse.json(), entetes: reponse.headers };
}

test("200 : renvoie le numéro de transaction", async () => {
  const r = await poster(demande());
  expect(r).toMatchObject({ statut: 200, corps: { transaction: "0xabc" } });
  expect(r.entetes.get("access-control-allow-origin")).toBe(SITE);
  expect(envoyer.mock.calls[0][0].nullifier).toBe(42n);
});

test.each([
  ["des données fausses", {}],
  ["un JSON illisible", "{oups"],
  ["une demande trop grosse", demande({ nullifier: "1".repeat(30_000) })],
])("400 : %s", async (_, corps) => {
  expect(await poster(corps)).toMatchObject({ statut: 400, corps: { erreur: "DemandeInvalide" } });
  expect(envoyer).not.toHaveBeenCalled();
});

test.each([{ Origin: "https://autre-site.com" }, { Origin: "" }])(
  "400 : refuse une demande qui ne vient pas de notre site (%o)",
  async (entetes) => {
    expect((await poster(demande(), entetes)).statut).toBe(400);
    expect(envoyer).not.toHaveBeenCalled();
  },
);

test("409 : renvoie le nom de l'erreur du contrat", async () => {
  envoyer.mockRejectedValue(new ErreurRelayeur(409, "DoubleVote"));
  expect(await poster(demande())).toMatchObject({ statut: 409, corps: { erreur: "DoubleVote" } });
});

test("503 : réseau en panne, sans donner de détail au site", async () => {
  envoyer.mockRejectedValue(new Error("connexion à http://cle-secrete refusée"));
  expect(await poster(demande())).toMatchObject({
    statut: 503,
    corps: { erreur: "ReseauIndisponible" },
  });
});

test("n'écrit rien quand un vote est accepté ou refusé", async () => {
  await poster(demande());
  envoyer.mockRejectedValue(new ErreurRelayeur(409, "DoubleVote"));
  await poster(demande());
  await poster({});
  for (const sortie of sorties) expect(sortie).not.toHaveBeenCalled();
});

test("GET / répond, pour réveiller le serveur", async () => {
  expect(await (await fetch(adresse)).json()).toEqual({ etat: "pret" });
});
