/**
 * Beyond the Experience · çekiliş çarkı canlı senkronu
 *
 * Formun YANIT TABLOSUNA (Google E-Tablolar) bağlı çalışır ve dışarıya YALNIZCA
 * ad-soyad listesini verir. E-posta, telefon gibi diğer sütunlar hiçbir zaman gönderilmez.
 *
 * Kurulum (bir kez):
 *  1. Form › Yanıtlar › "E-Tablolar'da bağla" ile yanıt tablosu oluşturun.
 *  2. Tabloda Uzantılar › Apps Script. Açılan Kod.gs'nin içeriğini silip bu dosyayı yapıştırın, kaydedin.
 *  3. Dağıt › Yeni dağıtım › tür: Web uygulaması
 *       Şu kullanıcı olarak yürüt: Ben
 *       Erişimi olanlar: Herkes
 *     › Dağıt › (izin ekranında hesabınızı seçip izin verin) › Web uygulaması URL'sini kopyalayın (…/exec).
 *  4. Çekiliş sitesinde Katılımcılar paneli › "Canlı form ve QR ayarları" › Canlı senkron adresi'ne yapıştırıp Kaydet.
 *
 * Kodu değiştirirseniz: Dağıt › Dağıtımları yönet › kalem › Sürüm: Yeni sürüm › Dağıt (URL aynı kalır).
 */

// Tek soruda ad soyad (öncelikli).
var FULL = [/ad[ıi]?(n[ıi]z)?\s*[-\/,]?\s*(ve\s+)?soyad/i, /isim\s*soyisim/i, /full\s*name|name\s*surname/i];
// Ayrı "Ad" ve "Soyad" soruları varsa birleştirilir.
var FIRST = /^(ad|adı|adınız|isim|isminiz|first\s*name)\s*\??\s*\*?$/i;
var LAST = /(soyad|soyisim|surname|last\s*name)/i;
// Hiçbiri yoksa bu sözcükleri içeren ilk sütun.
var LOOSE = /(isim|ad[ıi]|name)/i;
var EXCLUDE = /(e-?posta|mail|zaman|timestamp|telefon|numara|bölüm|sınıf)/i;

function doGet() {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    var values = sheet.getDataRange().getDisplayValues();
    if (values.length < 2) return json_({ names: [], count: 0, updated: new Date().toISOString() });
    var header = values[0].map(function (h) { return String(h).trim(); });
    var rows = values.slice(1);

    var find = function (re, skipLast) {
      for (var i = 0; i < header.length; i++) {
        var h = header[i];
        if (EXCLUDE.test(h)) continue;
        if (skipLast && LAST.test(h)) continue;
        if (re.test(h)) return i;
      }
      return -1;
    };
    var col = -1;
    for (var p = 0; p < FULL.length && col < 0; p++) col = find(FULL[p], false);
    var first = col < 0 ? find(FIRST, true) : -1;
    var last = col < 0 ? find(LAST, false) : -1;

    var names;
    if (first >= 0 && last >= 0) {
      names = rows.map(function (r) { return (String(r[first]) + ' ' + String(r[last])).trim(); });
    } else {
      if (col < 0) col = first >= 0 ? first : find(LOOSE, true);
      if (col < 0) col = header.length > 1 ? 1 : 0; // Google Forms'ta 1. sütun zaman damgasıdır
      names = rows.map(function (r) { return String(r[col]).trim(); });
    }
    names = names.filter(function (n) { return n.length > 0; });
    return json_({ names: names, count: names.length, updated: new Date().toISOString() });
  } catch (e) {
    return json_({ error: String(e && e.message || e) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
