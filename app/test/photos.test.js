import { readdirSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { creerElectionsFictives } from "../src/services/donneesFictives";
import { exempleTetouan } from "../src/services/exempleTetouan";
import { cadrer } from "../src/services/image";
import { garderPhotos, initiales, nomPhoto, oublierPhotos, trouverPhoto } from "../src/services/photos";

describe("nom du fichier de la photo", () => {
  it.each([
    ["Yassine A.", "yassine-a"],
    ["Leïla F.", "leila-f"],
    ["  Jean-Marc   D'Alger ", "jean-marc-d-alger"],
    ["", ""],
  ])("%j devient %j", (nom, attendu) => expect(nomPhoto(nom)).toBe(attendu));
});

describe("photo d'un candidat", () => {
  it("se trouve même si les majuscules, les accents ou les espaces changent", () => {
    expect(trouverPhoto("Leïla F.")).toMatch(/leila-f/);
    expect(trouverPhoto(" LEILA f ")).toBe(trouverPhoto("Leïla F."));
  });

  it.each(["Vote blanc", "Équipe Atlas", "", "constructor"])("n'existe pas pour %j", (nom) =>
    expect(trouverPhoto(nom)).toBeUndefined(),
  );

  it("existe pour chaque personne des exemples", () => {
    const noms = [creerElectionsFictives(), exempleTetouan()].flat().flatMap((e) => e.candidats);
    const personnes = noms.filter((nom) => nom !== "Vote blanc" && !nom.startsWith("Équipe"));
    expect(personnes.filter((nom) => !trouverPhoto(nom))).toEqual([]);
  });

  it("a toujours un nom de fichier que le site peut retrouver", () => {
    const fichiers = readdirSync(new URL("../src/photos", import.meta.url));
    const noms = fichiers.filter((f) => !f.endsWith(".md")).map((f) => f.replace(/\.\w+$/, ""));
    expect(noms.filter((nom) => nomPhoto(nom) !== nom)).toEqual([]);
  });
});

describe("photos choisies par l'admin", () => {
  afterEach(oublierPhotos);

  it("sont gardées pour le bon candidat, même si d'autres n'en ont pas", () => {
    garderPhotos(["Ali", "Béa", "Chadi"], [undefined, "photo-bea"]);
    expect(["Ali", "Béa", "Chadi"].map(trouverPhoto)).toEqual([undefined, "photo-bea", undefined]);
  });

  it("passent avant celle du dossier, qui revient quand on les oublie", () => {
    const duDossier = trouverPhoto("Salma T.");
    garderPhotos(["Salma T."], ["nouvelle"]);
    expect(trouverPhoto("Salma T.")).toBe("nouvelle");
    oublierPhotos();
    expect(trouverPhoto("Salma T.")).toBe(duDossier);
  });

  it("s'ajoutent à celles des élections précédentes", () => {
    garderPhotos(["Ali"], ["a"]);
    garderPhotos(["Béa"], ["b"]);
    expect([trouverPhoto("Ali"), trouverPhoto("Béa")]).toEqual(["a", "b"]);
  });
});

describe("cadrage de la photo", () => {
  it.each([
    [400, 300, { x: 50, y: 0, cote: 300 }],
    [300, 400, { x: 0, y: 50, cote: 300 }],
    [200, 200, { x: 0, y: 0, cote: 200 }],
  ])("garde le centre d'une image %i x %i", (l, h, attendu) =>
    expect(cadrer(l, h)).toEqual(attendu),
  );
});

describe("initiales", () => {
  it.each([
    ["Équipe Atlas", "ÉA"],
    ["Salma", "S"],
    ["Jean Paul Martin", "JP"],
    ["", ""],
  ])("%j donne %j", (nom, attendu) => expect(initiales(nom)).toBe(attendu));
});
