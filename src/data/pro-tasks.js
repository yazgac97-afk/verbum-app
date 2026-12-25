// Professional correspondence tasks — editorial, entirely fictional (no real firms, people or prices).
// Each task gives an incoming message and asks for the same reply in up to three forms: a formal email,
// a short desk/chat message and a Turkish version. `keep` lists facts every answer must carry (any one
// spelling of each group counts); `add` lists what the reply itself must introduce; `noCommit` means the
// reply must not promise more than the situation allows. Nothing is ever sent anywhere.
export const PRO_KINDS = {
  request: ['Talep', 'Request'], negotiate: ['Pazarlık', 'Negotiation'], counter: ['Karşı teklif', 'Counter-offer'],
  decline: ['Kibar ret', 'Polite decline'], confirm: ['Teyit', 'Confirmation'], uncertain: ['Belirsizlik', 'Uncertainty'],
};
const INDICATIVE = ['indicative', 'indicatif', 'indicativo', 'gösterge', 'bağlayıcı olmayan', 'bağlayıcı değil', 'bilgi amaçlı', 'non-binding', 'non binding'];
export const PRO_TASKS = [
  { id: 'quote-refresh', kind: 'request', lang: 'en', from: 'Arden Securities (kurgusal)',
    msg: 'Could you refresh the quote for 5,000 shares? Indicative only.',
    task: ['Karşı taraftan 5.000 adet için güncel fiyat iste; fiyatın yalnızca gösterge (bağlayıcı olmayan) olduğunu koru.', 'Ask the counterparty for an updated price for 5,000 shares; keep that the price is indicative (non-binding) only.'],
    keep: [['5,000', '5.000', '5000', '5 000'], INDICATIVE], add: [], noCommit: true },
  { id: 'counter-bid', kind: 'counter', lang: 'en', from: 'Kestrel Markets (kurgusal)',
    msg: 'We can do 2.15 for 10m, valid until 15:00 London.',
    task: ['10 milyonluk tutarı ve 15:00 Londra süresini koruyarak 2.10’dan karşı teklif ver.', 'Counter at 2.10, keeping the 10m size and the 15:00 London deadline.'],
    keep: [['10m', '10 m', '10mn', '10 million', '10 milyon', '10.000.000', '10,000,000'], ['15:00', '15.00', '3pm', '3 pm'], ['london', 'londra']], add: [['2.10', '2,10']], noCommit: false },
  { id: 'block-decline', kind: 'decline', lang: 'en', from: 'Halden Partners (kurgusal)',
    msg: 'Can you take the full 250k block at last?',
    task: ['250 binlik bloğun tamamını almayı kibarca reddet; son fiyattan 100 bin alabileceğini öner.', 'Politely decline the full 250k block; offer to take 100k at last instead.'],
    keep: [['250k', '250 k', '250,000', '250.000', '250 bin']], add: [['100k', '100 k', '100,000', '100.000', '100 bin']], noCommit: false },
  { id: 'trade-confirm', kind: 'confirm', lang: 'en', from: 'Marlow Brokerage (kurgusal)',
    msg: 'Please confirm: you sell 1,200 lots at 34.50, settlement T+2.',
    task: ['İşlemi teyit et: satış, 1.200 lot, 34,50, T+2 takas — hiçbirini değiştirmeden.', 'Confirm the trade: sell, 1,200 lots, 34.50, T+2 settlement — without changing any of them.'],
    keep: [['1,200', '1.200', '1200'], ['34.50', '34,50'], ['t+2'], ['sell', 'sale', 'selling', 'satış', 'sattı', 'satıyor']], add: [], noCommit: false },
  { id: 'close-friday', kind: 'uncertain', lang: 'en', from: 'Corran Advisory (kurgusal)',
    msg: 'Will the deal close by Friday?',
    task: ['Cuma’ya kadar kapanışı garanti edemediğini dürüstçe söyle; ne zaman net bilgi vereceğini belirt. Söz verme.', 'Say honestly that you cannot guarantee closing by Friday; say when you will have clarity. Do not promise.'],
    keep: [['friday', 'cuma', 'vendredi', 'venerdì', 'viernes']], add: [], noCommit: true },
  { id: 'fee-negotiation', kind: 'negotiate', lang: 'en', from: 'Wexford Capital (kurgusal)',
    msg: 'Our fee is 25 bp, non-negotiable.',
    task: ['25 baz puanı kabul etmeden, ilişkiyi koruyarak 20 baz puan için nazikçe pazarlık et.', 'Without accepting 25 bp, push politely for 20 bp while protecting the relationship.'],
    keep: [['25 bp', '25bp', '25 bps', '25 baz puan', '25 baz']], add: [['20 bp', '20bp', '20 bps', '20 baz puan', '20 baz']], noCommit: false },
  { id: 'docs-extension', kind: 'request', lang: 'en', from: 'Linden Legal (kurgusal)',
    msg: 'We need the signed documents by 17 March.',
    task: ['17 Mart tarihini anladığını göster ve 20 Mart’a kadar ek süre iste.', 'Acknowledge the 17 March date and ask for an extension to 20 March.'],
    keep: [['17 march', 'march 17', '17 mart', '17/03', '17.03']], add: [['20 march', 'march 20', '20 mart', '20/03', '20.03']], noCommit: true },
  { id: 'fr-indicatif', kind: 'request', lang: 'fr', from: 'Banque Varenne (fictive)',
    msg: 'Pourriez-vous nous confirmer le prix indicatif pour 3 000 titres ?',
    task: ['3.000 adet için fiyatın yalnızca gösterge olduğunu koruyarak yanıt ver; henüz kesin fiyat verme.', 'Reply for 3,000 shares keeping that the price is indicative only; do not give a firm price yet.'],
    keep: [['3 000', '3,000', '3.000', '3000'], INDICATIVE], add: [], noCommit: true },
];
export const PRO_FORMS = [
  ['email', ['Resmî e-posta', 'Formal email'], ['Selamlama, tek konu, net talep, kapanış.', 'Greeting, one subject, a clear ask, sign-off.']],
  ['desk', ['Masa mesajı', 'Desk message'], ['Kısa ve net: en çok 200 karakter.', 'Short and clear: 200 characters at most.']],
  ['tr', ['Türkçe', 'Turkish'], ['Aynı içerik, doğal Türkçe iş dilinde.', 'The same content in natural Turkish business language.']],
];
