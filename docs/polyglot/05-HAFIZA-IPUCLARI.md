# Hafıza ipuçları ve hafıza zincirleri (v0.5.1)

## Neden bu yöntem
Kelime–anlam çiftleri için seçilen yöntem **anahtar kelime yöntemidir** (Atkinson & Raugh, Stanford, 1975). İki adımlıdır: yabancı kelime, kulağa benzeyen tanıdık bir kelimeye bağlanır (ses bağı); bu tanıdık kelime de bir zihinsel görüntüyle anlama bağlanır (görüntü bağı). Rusça kelime deneyinde bu yöntemle çalışan grup %72 doğru yaptı, kontrol grubu %46 (Atkinson & Raugh, 1975, Technical Report 237).

Kaynaklar:
- https://escholarship.org/uc/item/5gb7g0zc (Atkinson & Raugh, 1975)
- https://suppescorpus.stanford.edu/sites/g/files/sbiybj32751/files/media/file/imsss_224.pdf (Raugh & Atkinson, 1974)

## Kart başına ipucu
- Kart kaydedilince (ayar açıksa ve AI yapılandırılmışsa) arka planda bir ipucu yazılır: **ses köprüsü** (benzeyen yaygın Türkçe kelime), **ses benzerliği**, **tek bir canlı sahne**. Köken notu yalnız yerleşik olduğu kesinse eklenir ve "doğrulanmadı" diye gösterilir.
- Doğrulama: ses köprüsü boş olamaz; sahne en az 20 karakter olmalı ve ses köprüsünü içermeli (içermiyorsa bağ kurulmamıştır). Geçersiz yanıt bir kez yeniden istenir; yine geçersizse hiçbir şey kaydedilmez.
- Tekrar ekranı: kartın önünde yalnız **ses köprüsü** ipucu açılabilir (cevabı vermeden hatırlamayı tetikler); kart çevrilince tam ipucu, kaynağı (AI ipucu / Senin ipucun) ile görünür. Yeniden üret, düzenle, kaldır.
- AI olmadan da kendi ipucunu yazabilirsin.
- Var olan kartlar için: Tekrar → Hafıza zincirleri → "Eksik ipuçlarını üret" (ilerleme ve durdurma ile).
- Ayarlar → Öğrenme → "Yeni kelime kartlarına hafıza ipucu yaz" anahtarıyla otomatik üretim kapatılabilir.

## Hafıza zinciri
- Son 7 günün kelime kartlarından 2–10 kelime seçilir (bugünkiler önceden seçili gelir; 3–8 önerilir). AI her kelimeyi sırayla içeren, her sahnenin bir sonrakine bağlandığı kısa bir hikâye yazar; kartın kendi ipucu görüntüsü varsa onu kullanır. Her kelimenin hikâyede tam olarak geçtiği doğrulanır.
- İstersen zinciri kendin yazarsın.
- "Zinciri yürü": hikâye kelimeler boş bırakılarak gösterilir, her boşluğa doğru kelime yazılır (aksan hatası ayrı gösterilir).
- Zincire bağlanan kartın arka yüzünde "Zincirini aç" bağlantısı çıkar.

## Veri
- İpucu: `card.extra.mnemo = { keyword, sound, image, etym, src: 'ai'|'user', at }`. Zincir: `sessions` deposunda `kind: 'mchain'`; kartta `extra.chain`. Şema değişikliği yok; FSRS planı ve geçmiş etkilenmez (not verme, ekranda açıkken eklenen ipucunu korur).

## Testler
`tools/mnemo_tests.py` — 23/23.
