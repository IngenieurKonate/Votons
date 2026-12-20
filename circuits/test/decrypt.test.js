const { expect } = require("chai");
const { init, compile, accepts } = require("./helpers");

describe("Circuit de dechiffrement (une part)", function () {
  let V, circuit, sk, pk, c1;
  before(async () => {
    V = await init();
    circuit = await compile("decrypt.circom");
    ({ sk, pk } = V.keygen());
    c1 = V.mul(V.G, V.randScalar());
  });
  const input = (o = {}) => {
    const d = V.partialDecrypt(sk, c1);
    return { c1, pk, d, sk, ...o };
  };

  it("accepte une part honnete", async () => expect(await accepts(circuit, input())).to.equal(true));
  it("refuse une part D falsifiee", async () =>
    expect(await accepts(circuit, input({ d: V.add(V.partialDecrypt(sk, c1), V.G) }))).to.equal(false));
  it("refuse un autre secret que celui lie a la cle publique", async () =>
    expect(await accepts(circuit, input({ sk: V.randScalar() }))).to.equal(false));
  it("refuse une cle publique qui n'est pas celle du scrutateur", async () =>
    expect(await accepts(circuit, input({ pk: V.keygen().pk }))).to.equal(false));
  it("refuse un C1 different de celui du total", async () => {
    const other = V.mul(V.G, V.randScalar());
    expect(await accepts(circuit, input({ d: V.partialDecrypt(sk, other) }))).to.equal(false);
  });
  it("refuse sk >= 2^251 (hors plage)", async () =>
    expect(await accepts(circuit, input({ sk: (1n << 251n) + sk }))).to.equal(false));
});