// Teste l'envoi sur une vraie blockchain locale (Hardhat), avec de faux contrats.
import { fileURLToPath } from "node:url";
import {
  BrowserProvider,
  ContractFactory,
  JsonRpcProvider,
  keccak256,
  AbiCoder,
  Network,
  Wallet,
} from "ethers";
import { beforeAll, beforeEach, expect, test } from "vitest";
import { lireDemande } from "../demande.js";
import { creerEnvoi } from "../envoi.js";
import { demande } from "./exemples.js";

let hre, provider, banque, wallet, election, factory, envoyer;

beforeAll(async () => {
  process.env.HARDHAT_CONFIG = fileURLToPath(new URL("hardhat.config.cjs", import.meta.url));
  hre = (await import("hardhat")).default;
  await hre.run("compile", { quiet: true });
  provider = new BrowserProvider(hre.network.provider, undefined, { cacheTimeout: -1 });
  provider.pollingInterval = 20;
  banque = await provider.getSigner(0);
}, 120_000);

async function deployer(nom) {
  const { abi, bytecode } = await hre.artifacts.readArtifact(nom);
  const contrat = await new ContractFactory(abi, bytecode, banque).deploy();
  return contrat.waitForDeployment();
}

beforeEach(async () => {
  await hre.network.provider.send("evm_setAutomine", [true]);
  election = await deployer("FausseElection");
  factory = await deployer("FausseFactory");
  await (await factory.ajouter(election)).wait();
  wallet = Wallet.createRandom(provider);
  await (await banque.sendTransaction({ to: wallet.address, value: 10n ** 18n })).wait();
  envoyer = creerEnvoi({ wallet, factory: await factory.getAddress() });
});

const vote = async (changements) =>
  lireDemande(demande({ election: await election.getAddress(), ...changements }));
const nombreTransactions = () => provider.getTransactionCount(wallet.address);

test("le contrat reçoit la preuve et le bulletin dans le bon ordre", async () => {
  const v = await vote();
  const transaction = await envoyer(v);
  expect((await provider.getTransactionReceipt(transaction)).status).toBe(1);

  const recu = keccak256(
    AbiCoder.defaultAbiCoder().encode(
      ["tuple(uint256[2], uint256[2][2], uint256[2])", "uint256", "uint256[4][10]"],
      [[v.preuve.a, v.preuve.b, v.preuve.c], v.nullifier, v.bulletin],
    ),
  );
  expect(await election.dernierVote()).toBe(recu);
});

test("un vote refusé ne coûte rien et donne le nom de l'erreur", async () => {
  await envoyer(await vote());
  const solde = await provider.getBalance(wallet.address);

  await expect(envoyer(await vote())).rejects.toMatchObject({ statut: 409, message: "DoubleVote" });
  const { preuve } = demande();
  await expect(
    envoyer(await vote({ nullifier: "43", preuve: { ...preuve, a: ["1", "3"] } })),
  ).rejects.toMatchObject({ statut: 409, message: "PreuveInvalide" });
  await expect(envoyer(await vote({ nullifier: "999" }))).rejects.toMatchObject({
    statut: 409,
    message: "VoteRefuse",
  });

  expect(await provider.getBalance(wallet.address)).toBe(solde);
  expect(await election.nombreVotes()).toBe(1n);
});

test("refuse une élection qui ne vient pas de notre factory", async () => {
  const etrangere = await deployer("FausseElection");
  await expect(
    envoyer(await vote({ election: await etrangere.getAddress() })),
  ).rejects.toMatchObject({ statut: 400, message: "DemandeInvalide" });
  expect(await nombreTransactions()).toBe(0);
});

test("10 votes en même temps passent tous", async () => {
  // Comme sur Sepolia : les transactions attendent le prochain bloc
  await hre.network.provider.send("evm_setAutomine", [false]);
  await hre.network.provider.send("evm_setIntervalMining", [100]);
  try {
    const votes = await Promise.all(
      Array.from({ length: 10 }, (_, i) => vote({ nullifier: String(i + 1) })),
    );
    const transactions = await Promise.all(votes.map(envoyer));
    expect(new Set(transactions).size).toBe(10);
    expect(await election.nombreVotes()).toBe(10n);
  } finally {
    await hre.network.provider.send("evm_setIntervalMining", [0]);
  }
});

test("le même vote envoyé deux fois en même temps n'est payé qu'une fois", async () => {
  const v = await vote();
  const [premier, second] = await Promise.allSettled([envoyer(v), envoyer(v)]);
  expect(premier.status).toBe("fulfilled");
  expect(second.reason).toMatchObject({ statut: 409, message: "DoubleVote" });
  expect(await nombreTransactions()).toBe(1);
});

test("plus d'ETH : l'erreur n'est pas présentée comme un refus du contrat", async () => {
  const pauvre = creerEnvoi({
    wallet: Wallet.createRandom(provider),
    factory: await factory.getAddress(),
  });
  const erreur = await pauvre(await vote()).catch((e) => e);
  expect(erreur).toBeInstanceOf(Error);
  expect(erreur.statut).toBeUndefined(); // le serveur répond alors 503
});

test("blockchain injoignable : échoue vite, sans attendre sans fin", async () => {
  const mort = new JsonRpcProvider("http://127.0.0.1:1", 31337, {
    staticNetwork: Network.from(31337),
  });
  const enPanne = creerEnvoi({
    wallet: Wallet.createRandom(mort),
    factory: await factory.getAddress(),
  });
  const erreur = await enPanne(await vote()).catch((e) => e);
  expect(erreur).toBeInstanceOf(Error);
  expect(erreur.statut).toBeUndefined();
  mort.destroy();
});
