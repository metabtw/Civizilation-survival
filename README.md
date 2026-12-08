# Ötüken · Bozkırın Yükselişi

Göktürk bozkırında geçen dikey bir mobil tarayıcı roguelite’ı. At sırtından sürü dalgalarını karşıla, orduna birlikler kat, Kurultay’da karar ver ve sefer ganimetleriyle başkentini büyüt.

![Ötüken, hükümdarın gözünden savaş](docs/sefer.webp)

## Oyna

[Canlı demoyu tarayıcıda aç](https://metabtw.github.io/Civizilation-survival/)

Python 3 ile depo dizininde `python -m http.server 3000` çalıştır ve [localhost:3000](http://localhost:3000) adresini aç. İlk ziyaret 20 saniyelik oynanabilir bir sürüşle başlar. `#baskent` bağlantısı doğrudan başkent ekranını açar.

- `W/S` ile ilerle veya geri çekil, `A/D` ile dön, `Q/E` ile yana hareket et. Dokunmatik ekranda yukarı veya aşağı sürükle, dönmek için yana sürükle.
- `V` veya kamera düğmesiyle taktik görünüme geç. Taktik görünümde sürükleme ve yön tuşları sekiz yönlü hareket sağlar.
- Tam sefer 20 dakika sürer. Kara Börü 48. saniyede sahaya çıkar. Her seferde üç Kurultay kararı açılır ve her kararda üç seçenek sunulur. Uyumlu birlikler birlikte alındığında sinerji açılır. Komutanların zayıflıkları savaş sırasında can göstergesinin altında yazılır.
- Günlük sefer 5 dakika, haftalık meydan okuma 8 dakika sürer. UTC’ye göre belirlenen tohum, Bumin Kağan ve standart başlangıç koşulları kullanılır. Skor tablosu bu tarayıcıya aittir.

## Yayın paketi

- **GitHub Pages** için kaynak `main` dalının kök dizinidir. `.nojekyll` dosyası statik varlıkların olduğu gibi servis edilmesini sağlar.
- **Tek dosya** için `python scripts/build-offline.py` çalıştır. Oluşan `Otuken.html` doğrudan açılır. itch.io için `python scripts/build-offline.py --itch` çalıştır. Oluşan ZIP’in kökünde `index.html` bulunur.
- **PWA** sürümü, HTTPS’de ilk yüklemesini tamamladıktan sonra çevrimdışı açılabilir. Yeni yayında `sw.js` önbellek sürümünü güncelle.

Ölçüm sayaçları yereldir. Ayarlar’dan anonim toplamlar JSON olarak indirilebilir. Dosya açılışları, ilk sürüşü, başlayan ve biten seferleri, galibiyetleri, seviye atlamalarını, satın alımları ve çıkış dakikalarını içerir.

## Geliştirme

`node --test tests/rules.test.mjs` komutuyla kural testlerini çalıştır. `data.json` medeniyet ve denge verilerinin, `rules.js` tohumlu akış ve ilerleme kurallarının, `sim.js` çarpışma ızgarası ve nesne havuzlarının kaynağıdır. `camera.js` perspektif kamerasını, `share.js` dikey paylaşım görselini, `profile.js` kayıt doğrulama ve geçişini içerir. `battle.js` seferin oyun ve arayüz akışını bir araya getirir.

## İçerik sırası

1. Demodan gelen ilk sefer ve dalga verisiyle dengeyi ayarla.
2. İlk içerik ayında Hunlar için atlı hareket ve akın sistemini hedefle.
3. Sonraki içerik ayında Selçuklular için kervan ve ikmal sistemi geliştir. Osmanlı mevcut sürümde oynanabilir.
