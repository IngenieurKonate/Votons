import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { creerInterroger, creerSuivi, etatSuivant } from "../src/services/lecture";

const attendre = (ms) => new Promise((fin) => setTimeout(fin, ms));
const jamais = () => new Promise(() => {});
const lireNom = (service) => service();

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("choix du service", () => {
  test("le premier service suffit quand il répond", async () => {
    const secours = vi.fn(async () => "secours");
    expect(await creerInterroger([async () => "premier", secours])(lireNom)).toBe("premier");
    expect(secours).not.toHaveBeenCalled();
  });

  test("un service muet est abandonné après la limite, puis le secours répond", async () => {
    const lecture = creerInterroger([jamais, async () => "secours"], 8000)(lireNom);
    let reponse;
    lecture.then((r) => (reponse = r));
    await vi.advanceTimersByTimeAsync(7999);
    expect(reponse).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(reponse).toBe("secours");
  });

  test("on garde le service qui a répondu, sans attendre l'autre à chaque lecture", async () => {
    const enPanne = vi.fn(async () => {
      throw new Error("429 trop de demandes");
    });
    const interroger = creerInterroger([enPanne, async () => "secours"]);
    await interroger(lireNom);
    expect(await interroger(lireNom)).toBe("secours");
    expect(enPanne).toHaveBeenCalledTimes(1);
  });

  test("deux services muets donnent une erreur claire, jamais une attente sans fin", async () => {
    const lecture = expect(creerInterroger([jamais, jamais], 8000)(lireNom)).rejects.toThrow("ReseauIndisponible");
    await vi.advanceTimersByTimeAsync(16_000);
    await lecture;
  });

  test.each([
    ["une erreur de Votons", new Error("ElectionInconnue")],
    ["un refus du contrat", Object.assign(new Error("refus"), { code: "CALL_EXCEPTION", revert: { name: "PartsManquantes" } })],
  ])("%s est une réponse : le secours n'est pas appelé", async (_, erreur) => {
    const secours = vi.fn();
    const refus = async () => {
      throw erreur;
    };
    await expect(creerInterroger([refus, secours])(lireNom)).rejects.toBe(erreur);
    expect(secours).not.toHaveBeenCalled();
  });
});

describe("suivi d'une lecture", () => {
  // Le bug vu en ligne : chaque relecture jetait la précédente, et la page chargeait sans fin
  test("une lecture plus lente que les relectures est quand même affichée", async () => {
    const lire = vi.fn(async () => {
      await attendre(10_000);
      return "élection";
    });
    const publier = vi.fn();
    const { demander } = creerSuivi(lire, publier);
    demander();
    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(4000);
      demander({ minuterie: true });
    }
    expect(publier).toHaveBeenCalledWith({ donnees: "élection" });
  });

  test("jamais deux lectures à la fois", async () => {
    let enCours = 0;
    let maximum = 0;
    const { demander } = creerSuivi(async () => {
      maximum = Math.max(maximum, ++enCours);
      await attendre(5000);
      enCours--;
    }, () => {});
    for (let i = 0; i < 10; i++) {
      demander({ minuterie: i % 2 === 0 });
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(maximum).toBe(1);
  });

  test("un changement pendant une lecture relance une lecture juste après", async () => {
    let etape = 1;
    const publier = vi.fn();
    const { demander } = creerSuivi(async () => {
      const lue = etape;
      await attendre(1000);
      return lue;
    }, publier);
    demander();
    await vi.advanceTimersByTimeAsync(500);
    etape = 2;
    demander();
    await vi.advanceTimersByTimeAsync(2000);
    expect(publier.mock.calls).toEqual([[{ donnees: 1 }], [{ donnees: 2 }]]);
  });

  test("après une erreur, la relecture suivante fonctionne", async () => {
    const lire = vi.fn().mockRejectedValueOnce(new Error("ReseauIndisponible")).mockResolvedValue("élection");
    const publier = vi.fn();
    const { demander } = creerSuivi(lire, publier);
    await demander();
    await demander({ minuterie: true });
    expect(publier.mock.calls).toEqual([[{ erreur: "ReseauIndisponible" }], [{ donnees: "élection" }]]);
  });

  test("une page fermée ne reçoit plus rien", async () => {
    const publier = vi.fn();
    const { demander, arreter } = creerSuivi(async () => attendre(1000), publier);
    demander();
    arreter();
    await vi.advanceTimersByTimeAsync(2000);
    expect(publier).not.toHaveBeenCalled();
  });
});

describe("ce que la page affiche", () => {
  const affiche = { cle: 1, donnees: "élection" };

  test("une relecture en panne garde les données à l'écran", () => {
    expect(etatSuivant(affiche, 1, { erreur: "ReseauIndisponible" })).toBe(affiche);
  });

  test("une première lecture en panne montre l'erreur", () => {
    expect(etatSuivant({ cle: 1 }, 1, { erreur: "ReseauIndisponible" })).toEqual({ cle: 1, erreur: "ReseauIndisponible" });
  });

  test("les données d'une autre élection ne restent jamais", () => {
    expect(etatSuivant(affiche, 2, { erreur: "ReseauIndisponible" })).toEqual({ cle: 2, erreur: "ReseauIndisponible" });
  });
});
