import { afterEach, describe, expect, test, vi } from "vitest";
import { changerReseau, trouverMetaMask } from "../src/services/metamask";
import { LOCAL, SEPOLIA } from "../src/services/reseaux";
import { FauxMetaMask, fausseFenetre } from "./fauxMetaMask";

const COMPTE_A = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
const COMPTE_B = "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359";

describe("trouverMetaMask", () => {
  test("choisit MetaMask, même si un autre wallet a pris window.ethereum", async () => {
    const metamask = new FauxMetaMask();
    const autre = { isMetaMask: true };
    const fenetre = fausseFenetre({ "com.autre": autre, "io.metamask": metamask }, autre);
    expect(await trouverMetaMask(fenetre)).toBe(metamask);
  });

  test("accepte une ancienne version qui ne s'annonce pas", async () => {
    const metamask = new FauxMetaMask();
    expect(await trouverMetaMask(fausseFenetre({}, metamask))).toBe(metamask);
  });

  test("le dit si MetaMask n'est pas installé", async () => {
    await expect(trouverMetaMask(fausseFenetre())).rejects.toThrow("MetaMaskAbsent");
  });
});

describe("changerReseau", () => {
  test("passe sur un réseau connu sans l'ajouter", async () => {
    const metamask = new FauxMetaMask({ reseau: 1 });
    await changerReseau(metamask, SEPOLIA);
    expect(metamask.reseau).toBe(SEPOLIA);
    expect(metamask.demandes).toEqual(["wallet_switchEthereumChain"]);
  });

  test("ajoute le réseau local s'il est inconnu", async () => {
    const metamask = new FauxMetaMask();
    await changerReseau(metamask, LOCAL);
    expect(metamask.reseau).toBe(LOCAL);
  });

  test("ne cherche pas à ajouter le réseau après un refus", async () => {
    const metamask = new FauxMetaMask({ reseau: 1 });
    metamask.refus.wallet_switchEthereumChain = { code: 4001 };
    await expect(changerReseau(metamask, SEPOLIA)).rejects.toThrow("DemandeRefusee");
    expect(metamask.demandes).toHaveLength(1);
  });
});

describe("compte", () => {
  let fenetre;

  // Recharge le site dans une fenêtre, comme un rafraîchissement de la page
  async function ouvrirSite(metamask, memeFenetre) {
    fenetre = memeFenetre ?? fausseFenetre(metamask ? { "io.metamask": metamask } : {});
    vi.stubGlobal("window", fenetre);
    vi.resetModules();
    return import("../src/services/compte");
  }
  afterEach(() => vi.unstubAllGlobals());

  test("se connecte et met l'adresse sous sa forme officielle", async () => {
    const site = await ouvrirSite(new FauxMetaMask({ comptes: [COMPTE_A.toLowerCase()] }));
    await site.connecterMetaMask();
    expect(site.lireSession()).toEqual({ mode: "metamask", compte: COMPTE_A, reseau: SEPOLIA });
  });

  test.each([
    [4001, "DemandeRefusee"],
    [-32002, "DemandeEnAttente"],
    [-1, "ErreurMetaMask"],
  ])("erreur %i de MetaMask : reste en mode essai", async (code, nom) => {
    const metamask = new FauxMetaMask();
    metamask.refus.eth_requestAccounts = { code };
    const site = await ouvrirSite(metamask);
    await expect(site.connecterMetaMask()).rejects.toThrow(nom);
    expect(site.lireSession().mode).toBe("essai");
  });

  test("suit les changements de compte et de réseau", async () => {
    const metamask = new FauxMetaMask({ comptes: [COMPTE_A] });
    const site = await ouvrirSite(metamask);
    await site.connecterMetaMask();
    metamask.ecouteurs.accountsChanged([COMPTE_B.toLowerCase()]);
    metamask.ecouteurs.chainChanged("0x1");
    expect(site.lireSession()).toMatchObject({ compte: COMPTE_B, reseau: 1 });
    metamask.ecouteurs.accountsChanged([]); // déconnecté depuis l'extension
    expect(site.compteActif()).toBeNull();
  });

  test("en mode essai, MetaMask ne change plus le compte", async () => {
    const metamask = new FauxMetaMask({ comptes: [COMPTE_A] });
    const site = await ouvrirSite(metamask);
    await site.connecterMetaMask();
    site.revenirEssai();
    site.utiliserCompte(COMPTE_B);
    metamask.ecouteurs.accountsChanged([COMPTE_A]);
    expect(site.lireSession()).toMatchObject({ mode: "essai", compte: COMPTE_B });
  });

  test("après un rechargement, reprend la connexion sans ouvrir MetaMask", async () => {
    const metamask = new FauxMetaMask({ comptes: [COMPTE_A] });
    await (await ouvrirSite(metamask)).connecterMetaMask();
    metamask.demandes = [];
    const site = await ouvrirSite(metamask, fenetre);
    await site.reprendre();
    expect(site.compteActif()).toBe(COMPTE_A);
    expect(metamask.demandes).toEqual(["eth_accounts", "eth_chainId"]);
  });

  test("sans connexion précédente, ne demande rien à MetaMask", async () => {
    const metamask = new FauxMetaMask({ comptes: [COMPTE_A] });
    const site = await ouvrirSite(metamask);
    await site.reprendre();
    expect(metamask.demandes).toEqual([]);
    expect(site.lireSession().mode).toBe("essai");
  });
});
