import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Peg sapması çalışma alanı",
  "page.description": "Gözlemlenen peg sapmalarını beyan edilen hedefe ve referans para birimine göre inceleyin.",
  "page.intro":
    "Bir sabit varlığın <em>kendi beyan edilen peg'inden</em>, yani kaynağı belirtilmiş bir referans para birimi ile hedef değerden gözlemlenen sapmalarını inceler. Kulağa sabit gelen bir sembol beyan sayılmaz; beyanı olmayan bir varlık da varsayılan bir dolara göre ölçülmez, tanımsız olarak listelenir. Gözlemler doğası gereği seyrektir; bu yüzden gözlemlenmeyen aralıkların üzerinden çizgi geçirilmez, bu aralıklar adlarıyla belirtilir.",

  "status.loading": "Peg gözlemleri analiz ediliyor.",
  "status.failed": "Analiz başarısız oldu: {message}",
  "status.ready": "Analiz hazır. {total} varlıktan {analysed} tanesi analiz edildi. Kapsam durumu: {state}.",

  "state.idle":
    "Yüklü bir gözlem serisi yok. Sınırlı bir zaman aralığındaki peg sapmalarını incelemek için bu çalışma alanını portföy kartından açın.",
  "state.loading": "Peg gözlemleri analiz ediliyor…",
  "error.title": "Gözlemler analiz edilemedi.",
  "error.network": "Analiz isteği tamamlanamadı.",

  "reportCoverageState.complete": "tam",
  "reportCoverageState.partial": "kısmi",
  "reportCoverageState.empty": "boş",

  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.unavailable": "kullanılamıyor",

  "notDerivable": "Hesaplanamıyor",
  "notObserved": "Gözlemlenmedi",
  "bps": "{bps} bps",

  "declaration.heading": "Peg beyan edin",

  "form.network": "Ağ",
  "form.networkPlaceholder": "stellar-pubnet",
  "form.symbol": "Sembol",
  "form.symbolPlaceholder": "EURC",
  "form.issuer": "İhraççı veya sözleşme (isteğe bağlı)",
  "form.referenceCurrency": "Referans para birimi",
  "form.referenceCurrencyPlaceholder": "EUR",
  "form.targetValue": "Birim başına hedef değer",
  "form.provenance": "Bu hedefin kaynağı",
  "form.submit": "Peg'i beyan et ve analiz et",
  "form.submitting": "Analiz ediliyor…",
  "form.hint":
    "Kulağa sabit gelen bir sembol beyan sayılmaz. Beyan edilen bir peg'i olmayan varlık, varsayılan bir dolarlık hedefe göre ölçülmez; tanımsız olarak listelenir.",
  "form.errorIdentity": "Varlığı tanımlamak için hem ağ hem de sembol gereklidir.",
  "form.errorReferenceCurrency": "Referans para birimi gereklidir. Bu özellik ABD doları varsaymaz.",
  "form.errorTargetValue": "Negatif olmayan bir ondalık sayı olarak hedef değer gereklidir. Hedefin 1 olduğu varsayılmaz.",

  "provenance.issuer_disclosure": "İhraççı açıklaması",
  "provenance.prospectus": "İzahname",
  "provenance.protocol_documentation": "Protokol dokümantasyonu",
  "provenance.operator_declared": "Operatör beyanı",

  "assets.heading": "Varlıklar",
  "assets.label": "Varlık",
  "assets.target": "Hedef {target} {currency}",

  "definition.heading": "{symbol} · hedef {target} {currency}",
  "definition.summary": "Zaman aralığı {start} – {end} · eşik {threshold} bps · gözlemlenen en kötü sapma {worst}",
  "definition.worstNotDerivable": "hesaplanamıyor",

  "chart.heading": "Zaman içinde sapma",
  "chart.note": "Dekoratiftir. Çizgiler gözlemlenmeyen aralıklarda kesilir; her değer aşağıdaki tablolarda yer alır.",
  "chart.empty":
    "Bu zaman aralığındaki hiçbir gözlem referans para birimine dönüştürülemedi; bu nedenle çizilecek bir sapma yok.",
  "chart.thresholdAbove": "+{bps} bps",
  "chart.thresholdBelow": "-{bps} bps",

  "episodes.heading": "Eşik dönemleri",
  "episodes.empty":
    "Bu zaman aralığındaki hiçbir gözlem beyan edilen hedeften {bps} baz puan uzaklığa ulaşmadı. Bu, peg'in gözlemlenmeyen aralıklarda korunduğunun garantisi değildir.",
  "episodes.caption":
    "Bir gözlemin hedeften {bps} bps veya daha uzakta olduğu dönemler. Sınırlar gözlemlenen noktalardır, asla enterpolasyonla hesaplanmaz.",
  "episodes.started": "Başlangıç",
  "episodes.recovered": "Toparlanma",
  "episodes.observedDuration": "Gözlemlenen süre",
  "episodes.peak": "Tepe",
  "episodes.confidence": "Güven",
  "episodes.directionAndCount": "{direction} · {count} gözlem",
  "episodes.durationHoursMinutes": "{hours} sa {minutes} dk",
  "episodes.durationMinutes": "{minutes} dk",
  "episodes.lowerBound": "alt sınır",
  "episodes.recoveryUnobserved": "Toparlanma gözlemlenmedi",
  "episodes.spansGap": "Boşluk içeriyor",
  "episodes.fullyObserved": "Tamamen gözlemlendi",

  "direction.above_target": "Hedefin üzerinde",
  "direction.below_target": "Hedefin altında",

  "observations.heading": "Gözlemler",
  "observations.caption": "Dönüştürülemeyenler dahil, zaman aralığındaki her gözlem.",
  "observations.observedAt": "Gözlem zamanı",
  "observations.rawPrice": "Ham fiyat",
  "observations.inCurrency": "{currency} cinsinden",
  "observations.deviation": "Sapma",
  "observations.source": "Kaynak",
  "observations.stale": "güncel değil",
  "observations.notConvertible": "Dönüştürülemiyor",

  "coverage.heading": "Gözlem kapsamı",
  "coverage.observations": "Gözlemler",
  "coverage.convertedOf": "{total} gözlemden {converted} tanesi dönüştürüldü",
  "coverage.staleDuplicate": "Güncel olmayan / yinelenen zaman damgaları",
  "coverage.gaps": "Boşluklar",
  "coverage.gapsWithLongest": "{count} · en uzunu {seconds} sn",
  "coverage.windowObserved": "Zaman aralığının gözlemlenen kısmı",
  "coverage.unobservedIntervals": "Gözlemlenmeyen aralıklar ({count})",
  "coverage.undefinedAssets": "Beyan edilen peg'i olmayan varlıklar ({count})",
} satisfies Translation<typeof en>;
