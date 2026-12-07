# Ötüken · Bozkırın Yükselişi

Göktürk Kağanlığı ile başlayan, dikey 9:16 ekran için geliştirilmiş bir hayatta kalma ve başkent kurma oyunu. Seferler 20 dakika sürer. Dokunmatik sürükleme ve klavye desteklenir. Başkent ilerlemesi tarayıcıda saklanır.

## Yerel çalıştırma

Python 3 ile depo dizininde bir sunucu başlat:

```sh
python -m http.server 3000
```

Tarayıcıda [localhost:3000](http://localhost:3000) adresini aç.

Tek dosyalık çevrimdışı sürümü oluşturmak için `python scripts/build-offline.py` komutunu çalıştır ve oluşan `Otuken.html` dosyasını aç.

## Kaynaklar

- `app.js` başkent, sefer hazırlığı ve kayıt akışını yönetir.
- `battle.js` hareket, formasyonlar, savaş, boss ganimetleri ve sefer ilerlemesini yönetir.
- `data.json` medeniyetleri, birlikleri, eşyaları, dalgaları ve Kurultay kararlarını tanımlar.
- `visuals.js`, `settlement.js` ve `sound.js` görselleri, yerleşim haritasını ve sesi yönetir. İstemci varlıkları `assets/` dizininde bulunur.
