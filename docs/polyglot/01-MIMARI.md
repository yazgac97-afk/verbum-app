# Mimari

## İlke: tek motor, çok akademi

- Uygulama hâlâ tek dosyalık vanilla ES modül uygulaması (esbuild → `dist/index.html`). React/Flutter'a geçilmedi.
- Dört dil akademisi tek bir motoru paylaşır: `src/modules/la.js` (temel, kelime, dil bilgisi, çekim, cümle), `la-skills.js` (dinleme, dikte, telaffuz, konuşma, çeviri, okuma), `la-more.js` (deyim, etimoloji, kültür, profesyonel, retorik, pratik, seviye sınavı, profesör, tekrar, defter, gelişim, ayarlar, AI ders üretici).
- Akademiye özgü olan şey içeriktir (`src/packs/*.mjs`), AI profesör kişiliğidir (`PERSONA`) ve çekim motoru kurallarıdır (`src/academies/conj.js`). Akademiler yalnız yeniden adlandırılmış kopyalar değildir.

## Rotalar

| Rota | Ekran |
|---|---|
| `#/la/<en|fr|it|es>/<bölüm>/<öğe>` | Dil akademisi |
| `#/poly/<home|compare|romance|falsefriends|etym|professor|packs>` | Polyglot Academy |
| `#/pro/<phrases|compare|studio>` | Professional Language Academy |
| `#/review/lang/<kod>`, `#/review/deck/<deste>` | Dil ya da desteye göre FSRS tekrarı |

Mevcut rota adlarının hiçbiri değişmedi.

## Veri modeli (şema değişikliği yok)

IndexedDB sürümü değişmedi (v2); yeni store eklenmedi. Yeni veriler mevcut store'lara yeni türlerle yazılır:

| Veri | Yer | Anahtar |
|---|---|---|
| Akademi profili (seviye, kaynağı, günlük hedef, duraklatma, açıklama dili, bölge, son ekran, sınav sonucu) | `kv` | `profile:<akademi>` |
| Anlam düzeyinde kelime durumu (new / learning / known, favori, `countedOn`) | `sessions` (kind `wordstate`) | `ws:<dil>:<lemma>#<anlam>` |
| Hata kaydı (kategori, öğe, ayrıntı, zaman) | `sessions` (kind `mistake`) | `mis_…` |
| Tamamlanan dersler | `kv` | `la:<dil>:gdone` |
| AI ile üretilmiş dersler | `kv` | `la:<dil>:ailessons` |
| Kartlar | `cards` | `card.lang` + `card.extra.sub` (vocab, grammar, conj, expr, listen, translate, personal) |

Ayarlara eklenen alanlar (`academy`, `voice.byLang`, `sidebar.closedGroups`) varsayılanlarla derin birleştirme ile gelir; mevcut ayarların hiçbiri değişmez. Sürüm değişince v0.2'den beri var olan "yükseltme öncesi anlık görüntü" (`backup:0.5.0`) otomatik alınır.

## Dil tercihleri birbirinden bağımsız

- **Arayüz dili**: `settings.lang` (TR/EN) — akademi değiştirmek bunu asla değiştirmez.
- **Çalışma dili**: `settings.academy`.
- **Açıklama dili**: her akademinin profilinde (`tr`, hedef dil, iki dilli, `en`) — AI profesör, konuşma ve ders üretici kullanır.
- **Çeviri yönü**: Çeviri Laboratuvarı'nda TR → hedef / hedef → TR.
- **İspanyolca bölge**: `es-ES` (vosotros, distinción), `es-419` (ustedes, seseo IPA, voseo tabloları), `mixed`.

## Gezinme

- Çekmecede VERBUM logosunun hemen altında akademi seçici: kod rozeti, ad, yerel ad, seviye ve günlük ilerleme; açılır listede sekiz akademi, seçili olan işaretli; klavye ile (↑ ↓ Esc) gezilebilir.
- Menü araması, katlanabilir gruplar (durum kalıcı), akademiye özgü gruplar en üstte, sonra Favoriler / Son açılanlar / genel gruplar. Liste kendi içinde kayar, alt bilgi görünür kalır.
- Akademi değişince önceki akademideki son ekran saklanır ve yeni akademide en son kalınan ekrana dönülür.
- Mobil alt sekmeler akademiye göre değişir (dil akademisinde: Bugün / Kelime / Dersler / Pratik / AI).
- Akademi vurgu rengi (`--academy`) yalnız rozet, başlık çizgisi ve küçük vurgularda kullanılır; tema renkleri değişmez.

## İçerik paketleri

- `src/packs/*.mjs` ve `*.json` derleme sırasında `<script type="application/json" id="vpack-…">` olarak gömülür; yalnız ilgili akademi ilk açıldığında ayrıştırılır (tembel yükleme).
- Dil Paketi Merkezi her paketin gerçek boyutunu, sayılarını, sürümünü ve kaynağını gösterir. Bir paketi kapatmak yalnız içeriği gizler; kartlar, kelime durumları, notlar ve geçmiş silinmez.

## Ses

- Tek bir paylaşılan oynatıcı: aynı anda yalnız bir ses çalar, sayfa değişince durur; 0.5×–2× hız, cümleye atlama, cümle döngüsü, metin ve çeviri göster/gizle.
- Her yerde "Sentetik ses · İnsan kaydı değildir" etiketi gösterilir. Masaüstünde tarayıcının sesleri, APK'da Android TextToSpeech köprüsü kullanılır.
