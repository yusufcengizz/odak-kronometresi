# Odak Kronometresi — Odak Sesi

Yusuf Cengiz'in MIT lisanslı [Odak Kronometresi](https://github.com/yusufcengizz/odak-kronometresi) projesinin bağımsız, müzikli geliştirme fork'u. Orijinal projeye ve orijinal siteye müdahale edilmemiştir.

[Canlı test sürümü](https://odak-kronometresi-test.vercel.app/) · [Orijinal proje açıklaması](README.original.md)

## Özellikler

- Serbest sayım, 25/50/90 dakika ve 25/5 Pomodoro döngüsü; ekranı açık tutma, tam ekran, klavye kısayolları ve oturum geçmişi.
- Derin Odak, Yaratıcı Akış, Sakinleş, Enerji ve Mola: her modda iki özgün enstrümantal parça (10 parça, 34:42).
- Tekrar etmeyen karışık sıra, önceki/sonraki, duraklatma, konum ve ses düzeyi; yumuşak parça geçişi.
- Kronometreyle müzik eşleştirme veya bağımsız oynatma.
- Kendi yetkili müzik dosyalarını geçici olarak seçili moda ekleyebilirsin; dosyalar cihazından çıkmaz.
- Oturum geçmişi ve tercihler tarayıcıda saklanır. Harici analitik, takip veya sunucu gerektirmez.

## Kullanım

Depoyu indirip `index.html` dosyasını aç. Alternatif olarak klasörde `python -m http.server 8000` çalıştır. Derleme veya kurulum gerektirmez. Müzik dosyaları `audio/` altında yer alır. Yeni yetkili müzikler için `tracks.js` manifestini güncelle.

| Tuş | İşlev |
| --- | --- |
| Boşluk | Başlat / duraklat |
| Enter (iş adı alanında) | Başlat |

iPhone'da adres çubuğunun görünmemesi için Paylaş > Ana Ekrana Ekle seçeneği kullanılabilir.

## Lisans

Kaynak kod [MIT](LICENSE) lisanslıdır; Yusuf Cengiz'in orijinal lisansı korunur. Müzik dosyalarının üretim kaynağı ve ayrı kullanım notu [MUSIC-PROVENANCE.md](MUSIC-PROVENANCE.md) dosyasında yer alır. MIT lisansı ses kayıtlarına otomatik olarak uygulanmaz.

Bu uygulama tıbbi veya bilimsel etki iddiası içermez.
