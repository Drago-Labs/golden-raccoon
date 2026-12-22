import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Likidite derinliği çalışma alanı",
  "page.description": "Görünür derinliği, işlem büyüklüklerine göre fiyat etkisini ve kapsamın nerede bittiğini inceleyin.",
  "page.intro":
    "Bir fiyat teklifi, önerilen tek bir büyüklüğü anlatır. Bu çalışma alanı ise onun arkasındaki şekli gösterir: görünür derinliği, bir büyüklük merdiveni boyunca fiyat etkisini ve verinin tam olarak nerede bittiğini. Emir defteri ve sabit çarpım rakamları ayrı ayrı hesaplanır ve buna göre etiketlenir; modeli uygulanmamış bir platform da yaklaşık bir hesapla değil, olduğu gibi gösterilir. Yalnızca bilgi amaçlıdır: asla uygulanabilir bir fiyat teklifi oluşturmaz, rota seçmez ve işlem hazırlamaz.",

  "status.loading": "Platform derinliği analiz ediliyor.",
  "status.failed": "Analiz başarısız oldu: {message}",
  "status.ready": "Analiz {count} platform için hazır. Kapsam durumu: {state}.",

  "state.idle":
    "Yüklü bir platform anlık görüntüsü yok. Görünür derinliği ve işlem büyüklüklerine göre fiyat etkisini incelemek için bu çalışma alanını token tablosundan açın.",
  "state.loading": "Platform derinliği analiz ediliyor…",
  "error.title": "Likidite anlık görüntüsü analiz edilemedi.",
  "error.network": "Analiz isteği tamamlanamadı.",

  "venues.heading": "Platformlar ({count})",
  "venues.empty": "Platform anlık görüntüsü sağlanmadı.",
  "venues.label": "Platform",
  "venues.modelAndFee": "{model} · {feeBps} bps ücret",
  "venues.pairOnChain": "{chain} üzerinde {base}/{quote}",

  "model.orderbook": "Emir defteri",
  "model.constant_product": "Sabit çarpım",
  "model.unsupported_model": "Model uygulanmadı",

  "venueState.complete": "tam",
  "venueState.partial": "kısmi",
  "venueState.unavailable": "kullanılamıyor",

  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.empty": "boş",

  "snapshot.pair": "Parite",
  "snapshot.observed": "Gözlem zamanı",
  "snapshot.ledgerOrBlock": "ledger/blok {value}",
  "snapshot.noLedgerOrBlock": "ledger veya blok bildirilmedi",
  "snapshot.bestPrice": "En iyi görünür fiyat",
  "snapshot.visibleDepth": "Görünür derinlik",
  "snapshot.baseUnits": "{amount} {symbol} taban birimi",
  "notDerivable": "Hesaplanamıyor",

  "ladder.heading": "İşlem büyüklüğüne göre kapasite",
  "ladder.empty": "Bu platform için hiçbir büyüklük değerlendirilmedi.",
  "ladder.caption": "Yalnızca bu platformdaki, işlem büyüklüğüne göre kapasite. Platformlar arasında rotalama yapılmaz.",
  "ladder.size": "Büyüklük ({symbol})",
  "ladder.fillable": "Karşılanabilir",
  "ladder.quoteAmount": "{symbol} tutarı",
  "ladder.effectivePrice": "Efektif fiyat",
  "ladder.impact": "Etki",
  "ladder.impactBps": "{bps} bps",
  "ladder.status": "Durum",

  "rungStatus.filled": "Anlık görüntü karşılıyor",
  "rungStatus.partial": "Kısmen görünür",
  "rungStatus.insufficient_depth": "Görünür derinlik yok",
  "rungStatus.not_modelled": "Modellenmedi",

  "chart.heading": "Derinlik eğrisi",
  "chart.note": "Dekoratiftir. Çizilen her nokta, yukarıdaki tabloda bir satırdır.",
  "chart.empty": "Bu platform için çizilecek bir derinlik eğrisi yok.",

  "coverage.heading": "Kapsam ve varsayımlar",
  "coverage.informational":
    "Bu çalışma alanı bilgi amaçlıdır. Bir anlık görüntünün ne gösterdiğini bildirir; asla uygulanabilir bir fiyat teklifi oluşturmaz, rota seçmez ve işlem hazırlamaz.",
  "coverage.venues": "Platformlar",
  "coverage.modelledOf": "{total} platformdan {modelled} tanesi modellendi",
  "coverage.staleTruncatedUnsupported": "Güncel değil / kesilmiş / desteklenmiyor",
  "coverage.qualifications": "Bu platformun rakamları neden çekinceli",
  "coverage.assumptions": "Varsayımlar",
} satisfies Translation<typeof en>;
