/* Varsayılan ayarlar. Paneldeki "Canlı form ve QR ayarları" bunların üstüne yazar (yalnızca o tarayıcıda).
 * formUrl: ekrandaki QR'ın açacağı çekiliş formu (herkese açık link).
 * syncUrl bilerek boş: Apps Script adresi isim listesini verdiği için herkese açık repoya konmaz,
 * sunum bilgisayarında panele bir kez yapıştırılır. */
window.BTE_CONFIG = {
  formUrl: "https://docs.google.com/forms/d/1P6O2nestuv0Ruy3P26bSNu2YdkiJeqK9kh38xnQ0w_Y/viewform",
  syncUrl: "",
  syncEveryMs: 12000,
};
