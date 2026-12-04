// Generates the synthetic Pix receipts used by the receipt validation tests (real text PDFs, like bank apps).
// Run: node scripts/generate-receipt-fixtures.cjs   (needs Playwright with Chromium)
const { chromium } = require("playwright");
const path = require("node:path");

const OUT = path.join(__dirname, "../packages/infra/test/fixtures/receipts");

const receipt = ({ amount, date, receiver, key, payer, txid, bank = "Banco Exemplo" }) => `
<html><body style="font-family:Arial,sans-serif;padding:32px;color:#222">
  <h2 style="margin:0">Comprovante de transferência</h2>
  <p>${bank}</p>
  <p>Data da transferência: ${date}</p>
  <p>Valor</p>
  <p style="font-size:28px;font-weight:bold">R$ ${amount}</p>
  <p>Tipo de transferência</p><p>Pix</p>
  <h3>Destino</h3>
  <p>Nome</p><p>${receiver}</p>
  <p>Chave Pix</p><p>${key}</p>
  <p>Instituição</p><p>BCO EXEMPLO S.A.</p>
  <h3>Origem</h3>
  <p>Nome</p><p>${payer}</p>
  <p>ID da transação:</p><p>${txid}</p>
  <p style="color:#c00;font-size:11px">Documento fictício para testes do Freguesia</p>
</body></html>`;

const base = {
  amount: "47,80",
  date: "04/12/2026 às 12:41",
  receiver: "Ana Souza",
  key: "+55 31 98888-1234",
  payer: "Maria Aparecida da Silva",
  txid: "E18236120202612041241s0123456789",
};

const FIXTURES = {
  "pix-ok.pdf": base,
  "pix-wrong-amount.pdf": { ...base, amount: "40,00", txid: "E18236120202612041241s0000000001" },
  "pix-other-receiver.pdf": { ...base, receiver: "Carlos Pereira", key: "carlos@example.com", txid: "E18236120202612041241s0000000002" },
  "pix-future-date.pdf": { ...base, date: "10/01/2027 às 09:00", txid: "E18236120202701100900s0000000003" },
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, data] of Object.entries(FIXTURES)) {
    await page.setContent(receipt(data));
    await page.pdf({ path: path.join(OUT, name), format: "A5", printBackground: true });
    console.log("wrote", name);
  }
  // An image receipt (needs AI to be read)
  await page.setViewportSize({ width: 360, height: 560 });
  await page.setContent(receipt(base).replace("padding:32px", "padding:16px;font-size:13px"));
  await page.screenshot({ path: path.join(OUT, "pix-ok.png") });
  console.log("wrote pix-ok.png");
  await browser.close();
})();
