import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Haber kökeni",
  "page.description": "Hangi haberlerin bağımsız, hangilerinin birbirinin kopyası olduğunu görün.",
  "page.intro":
    "On alan adında yeniden yayımlanan tek bir ajans haberi, on ayrı teyit gibi görünür. Bu görünüm, bağımsız haberciliği onun kopyalarından ayırır, her gruplama kararının gerekçesini kaydeder ve kanıtın zayıf olduğu yerde belirsizliği korur. Haber ajanının zaten ürettiği kanıta yapı kazandırır; hiçbir puanı değiştirmez ve teyit garantisi vermez.",

  "status.loading": "Haber kökeni analiz ediliyor.",
  "status.failed": "Analiz başarısız oldu: {message}",
  "status.ready": "Köken hazır. {articles} makalede {count} haber. Kapsam durumu: {state}.",

  "state.idle":
    "Yüklü makale kanıtı yok. Hangi haberlerin bağımsız, hangilerinin birbirinin kopyası olduğunu görmek için bu paneli bir haber ajanı sonucundan açın.",
  "state.loading": "Haber kökeni analiz ediliyor…",
  "error.title": "Makale kanıtı analiz edilemedi.",
  "error.network": "Analiz isteği tamamlanamadı.",

  "summary.heading": "{articles} içinden {stories}",
  "count.stories": "{count} haber",
  "count.articles": "{count} makale",
  "count.independentOutlets": "{count} bağımsız yayın organı",
  "count.copies": "{count} kopya",
  "count.unknown": "{count} bilinmiyor",
  "summary.observedAt": "Gözlem zamanı: {time}",
  "summary.coverage": "Kapsam: {state}. {note}",
  "summary.scoreUnchanged":
    "Bu görünüm, haber ajanının zaten ürettiği kanıta incelenebilir bir köken bilgisi ekler. Hiçbir haber puanını değiştirmez ve bir teyit garantisi değildir.",
  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.empty": "boş",

  "clusters.heading": "Haber kökenleri",
  "clusters.hint": "Her üyeyi ve oraya yerleştirilme gerekçesini görmek için bir köken seçin.",
  "clusters.empty": "Makale kanıtı sağlanmadığı için gösterilecek bir köken yok.",
  "clusters.unknownRole": "bilinmiyor",
  "clusters.unknownOutlet": "bilinmeyen yayın organı",
  "clusters.similarity": "benzerlik {value}",
  "clusters.providerId": "sağlayıcı kimliği {id}",

  "clusterState.corroborated": "Bağımsız olarak teyit edildi",
  "clusterState.single_outlet": "Tek yayın organı",
  "clusterState.syndication_only": "Yalnızca yeniden yayım",
  "clusterState.indeterminate": "Belirsiz",

  "reason.same_canonical_url": "Aynı kanonik URL",
  "reason.declared_syndication": "Beyan edilen yeniden yayım",
  "reason.exact_text_match": "Aynı metin",
  "reason.near_duplicate_text": "Neredeyse aynı metin",
  "reason.distinct_reporting": "Ayrı habercilik",
  "reason.insufficient_text": "Çok az metin",

  "role.independent": "bağımsız",
  "role.syndicated_copy": "yeniden yayımlanan kopya",
  "role.same_outlet_repeat": "aynı yayın organının tekrarı",
  "role.unknown_provenance": "kaynağı bilinmiyor",

  "corroboration.heading": "Bağımsız habercilik",
  "corroboration.empty": "Bağımsız habercilik açısından değerlendirilecek bir köken yok.",
  "corroboration.caption":
    "Köken başına bağımsız habercilik. Bir kopya bağımsız sayısını asla artırmaz ve kaynağı bilinmeyen bir haber asla bağımsız varsayılmaz.",
  "corroboration.story": "Haber",
  "corroboration.articles": "Makaleler",
  "corroboration.independentOutlets": "Bağımsız yayın organları",
  "corroboration.unknownProvenance": "Kaynağı bilinmeyen",
  "corroboration.assessment": "Değerlendirme",
  "corroborationState.corroborated": "Teyit edildi",
  "corroborationState.single_outlet": "Tek yayın organı",
  "corroborationState.syndication_only": "Yalnızca yeniden yayım",
  "corroborationState.indeterminate": "Belirsiz",

  "timeline.heading": "İddia kronolojisi",
  "timeline.empty": "Kronolojiye yerleştirilecek makale kanıtı yok.",
  "timelineKind.event": "Olay zamanı",
  "timelineKind.publication": "Yayın zamanı",
  "timelineKind.unknown": "Yerleştirilemiyor",
  "timeline.noTimestamp": "Kullanılabilir zaman damgası yok",
  "timeline.correction": "Düzeltme",

  "evidence.heading": "Makale kanıtı",
  "evidence.empty": "Gösterilecek makale kanıtı yok.",
  "evidence.caption": "Aynen korunan özgün kanıt. URL'ler bağlantı olarak değil, metin olarak gösterilir.",
  "evidence.article": "Makale",
  "evidence.outlet": "Yayın organı",
  "evidence.role": "Rol",
  "evidence.language": "Dil",
  "evidence.references": "Referanslar",
  "evidence.attributesTo": "{source} kaynağına atfediyor",
  "evidence.undeclared": "beyan edilmemiş",
  "evidence.tokens": "{count} token",
  "evidence.provider": "sağlayıcı {id}",
  "evidence.noUrl": "Kullanılabilir web URL'si yok",
  "evidence.corrects": "{id} makalesini düzeltiyor",
} satisfies Translation<typeof en>;
