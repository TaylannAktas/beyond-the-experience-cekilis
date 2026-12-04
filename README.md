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

## Ekranda QR + canlı senkron

Ekranda bir QR kartı ("KATIL") çıkar; okutan çekiliş formunu açar, formu dolduranlar 10–15 saniye içinde çarka düşer.

1. **Formu yayınlayın:** Forms › sağ üst **Yayınla**, yanıtlayanlar: *Bağlantıya sahip herkes*. Ayarlar › Yanıtlar'da "giriş gerekir / 1 yanıtla sınırla" kapalı olsun.
2. **QR linki:** `config.js` › `formUrl`. Daha kolay okunan bir QR için Gönder › 🔗 › *URL'yi kısalt* ile alınan `forms.gle/...` linkini panel › *Canlı form ve QR ayarları* › **Form linki**'ne yapıştırıp Kaydet.
3. **Yanıt tablosu:** Forms › Yanıtlar › *E-Tablolar'da bağla*.
4. **Apps Script:** Tabloda Uzantılar › Apps Script › [`apps-script/Kod.gs`](apps-script/Kod.gs) içeriğini yapıştırıp kaydedin › Dağıt › Yeni dağıtım › *Web uygulaması* (Yürüt: Ben, Erişim: Herkes) › izin verin › `…/exec` adresini kopyalayın.
5. Panel › **Canlı senkron adresi**'ne yapıştırıp Kaydet. Başlığın yanında yeşil **● CANLI** görünür.

Davranış:
- Senkron yalnızca **ekler**, hiçbir zaman silmez. Bağlantı koparsa gösterge **BAĞLANTI YOK** olur, mevcut liste aynen kalır; Excel yükleme ve elle ekleme yedek olarak çalışır.
- ✕ ile çıkarılan ya da "Salonda yok" denen kişi senkronla **geri eklenmez** (elle yeniden eklenebilir).
- Çark dönerken ve kazanan ekranı açıkken liste değişmez; bekleyen yeni yanıtlar kapatınca eklenir.
- `Q` tuşu QR'ı gizler/gösterir (kayıtları kapattığınızda).
- Apps Script yalnızca ad-soyad sütununu döndürür; e-posta, telefon gibi alanlar dışarı çıkmaz. Adres repoya konmaz, sunum bilgisayarının tarayıcısında saklanır.

## Gizlilik

Katılımcı listesi yalnızca çekilişi yapan bilgisayarın tarayıcısında (localStorage) tutulur; hiçbir sunucuya gönderilmez, repoda kişisel veri yok. İş bitince paneldeki **Listeyi temizle** ile silin.

## Teknik

Derleme adımı olmayan statik site (`index.html`, `style.css`, `app.js`). Kazanan `crypto.getRandomValues` ile tarafsız seçilir, çark o dilime durur. Renkler, yazı tipleri ve motifler Drive'daki Beyond the Experience tasarımlarından (ReadMe › Tasarım dili) alındı.
