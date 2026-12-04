# Beyond the Experience · Sürpriz Çekiliş

IEEE Atılım CS'in Beyond the Experience etkinliğindeki sürpriz çekiliş için projeksiyona yansıtılan çark.

Canlı adres: https://taylannaktas.github.io/beyond-the-experience-cekilis/

## Kullanım

1. Google Forms › **Yanıtlar** › ⋮ › **Yanıtları indir (.csv)** ile katılım formunun yanıtlarını indirin.
2. Siteyi açın, **Katılımcılar** panelinde (P tuşu) CSV'yi sürükleyip bırakın. İsim sütunu otomatik seçilir; önizlemeden kontrol edip **Listeye ekle**'ye basın. Aynı isim iki kez eklenmez.
3. Gerekirse kutuya ad soyad yazıp Enter'la tek tek kişi ekleyin; listeden ✕ ile çıkarın.
4. **F** ile tam ekrana geçin, **ÇEVİR** ya da **Boşluk** ile çarkı çevirin.
5. Kazanan salonda yoksa **Salonda yok, yeniden çek**: kişi listeden çıkar ve çark yeniden döner.

Kısayollar: `Boşluk` çevir · `F` tam ekran · `P` panel · `Esc` kapat.

## Gizlilik

Katılımcı listesi yalnızca çekilişi yapan bilgisayarın tarayıcısında (localStorage) tutulur; hiçbir sunucuya gönderilmez, repoda kişisel veri yok. İş bitince paneldeki **Listeyi temizle** ile silin.

## Teknik

Derleme adımı olmayan statik site (`index.html`, `style.css`, `app.js`). Kazanan `crypto.getRandomValues` ile tarafsız seçilir, çark o dilime durur. Renkler, yazı tipleri ve motifler Drive'daki Beyond the Experience tasarımlarından (ReadMe › Tasarım dili) alındı.
