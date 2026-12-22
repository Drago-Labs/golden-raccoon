import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Kanıt kapsamı gezgini",
  "page.description":
    "Hangi iddiaların bağımsız kapsama sahip olduğunu, hangilerinin tek bir kaynak ailesine dayandığını görün.",
  "page.intro":
    "Bir rapor aynı anda bağlı, güncel olmayan, eksik ve çelişkili kanıtlar içerebilir. Bu gezgin bunları iki soruda toplar: hangi iddiaların gerçekten bağımsız bir dayanağı var ve görünürdeki hangi anlaşmazlıklar gerçekten kanıtlanabilir? Tek bir kaynak ailesini tekrarlamak teyit değildir; birimlerdeki ya da gözlem zaman aralıklarındaki bir fark da çelişki değildir.",

  "status.loading": "Kanıt kapsamı analiz ediliyor.",
  "status.failed": "Analiz başarısız oldu: {message}",
  "status.ready": "Analiz hazır. {total} iddiadan {corroborated} tanesi teyit edildi. Kapsam durumu: {state}.",

  "state.idle":
    "Yüklü rapor yok. Hangi iddiaların bağımsız kapsama sahip olduğunu, hangilerinin tek bir kaynak ailesine dayandığını görmek için bu gezgini bir kaynak anlık görüntüsü listesinden açın.",
  "state.loading": "Kanıt kapsamı analiz ediliyor…",
  "error.title": "Kanıt analiz edilemedi.",
  "error.network": "Analiz isteği tamamlanamadı.",

  "summary.report": "Rapor {id}",
  "summary.generatedAt": "Oluşturulma zamanı: {time}",
  "summary.coverage": "Kapsam: {state}. {note}",
  "summary.redacted":
    "Sunumdan önce {count} sağlayıcı veri yükü alanı çıkarıldı. Sağlayıcı veri yükleri filtrelenmez, tümüyle reddedilir.",
  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.empty": "boş",

  "claims.heading": "İddialar ({count})",
  "claims.empty": "Bu rapor hiçbir iddia içermediği için değerlendirilecek bir kapsam yok.",
  "claims.caption":
    "İddia başına kapsam. Bir iddianın teyit edilip edilmediğini gözlem sayısı değil, bağımsız aileler belirler.",
  "claims.claim": "İddia",
  "claims.independentFamilies": "Bağımsız aileler",
  "claims.observations": "Gözlemler",
  "claims.freshness": "Güncellik",
  "claims.coverage": "Kapsam",
  "claims.redundant": "{count} gözlem, sayılmış bir aileyi tekrarlıyor",
  "claims.connectedUnavailable": "{connected} bağlı · {unavailable} kullanılamıyor",
  "claims.freshStale": "{fresh} güncel · {stale} güncel değil",
  "claims.unknownAge": "{count} gözlemin yaşı bilinmiyor",
  "claimState.corroborated": "Teyit edildi",
  "claimState.single_family": "Tek kaynak ailesi",
  "claimState.incomparable": "Karşılaştırılamaz",
  "claimState.contradicted": "Çelişkili",
  "claimState.uncovered": "Kapsam dışı",

  "conflicts.heading": "Çelişkiler",
  "conflicts.empty":
    "Kanıtlanabilir bir çelişki bulunamadı. Bir çelişki; aynı varlığa ilişkin, aynı birimde, örtüşen zaman aralıklarını kapsayan iki yapılandırılmış değer gerektirir.",
  "conflicts.contradiction": "Çelişki",
  "conflicts.declined": "Yapılmayan karşılaştırmalar ({count})",
  "conflicts.declinedNote":
    "Bu çiftler birbirinden farklıdır, ancak bu fark bir anlaşmazlığı kanıtlamaz. Çelişki olarak sayılmazlar, uyum olarak da sayılmazlar.",
  "conflicts.noValue": "değer yok",
  "conflicts.freeText": "serbest metin",
  "reason.comparable": "Karşılaştırılabilir",
  "reason.different_identity": "Farklı varlık",
  "reason.different_unit": "Farklı birim",
  "reason.disjoint_windows": "Farklı zaman aralığı",
  "reason.unstructured_value": "Yapılandırılmamış",
  "reason.missing_timestamp": "Zamana yerleştirilemiyor",

  "families.heading": "Kaynak aileleri",
  "families.note":
    "Aileler beyan edilir, asla bir addan tahmin edilmez. Bir aile içindeki gözlemler, kaç tane olursa olsun bir kez sayılır.",
  "families.empty":
    "Bu rapor için hiçbir kaynak ailesi beyan edilmedi. Her kaynak tek başına değerlendirilir; bu da teyit almaz ve teyit vermez.",
  "families.members": "{count} üye",
  "families.standingAlone": "Tek başına duran kaynaklar ({count})",
  "families.noFamily": "{source} — bu kaynak için aile beyan edilmediğinden tek başına sayılır.",

  "timeline.heading": "Güncellik zaman çizelgesi",
  "timeline.empty": "Bu rapor, zaman çizelgesine yerleştirilecek hiçbir gözlem içermiyor.",
  "freshness.fresh": "güncel",
  "freshness.stale": "güncel değil",
  "freshness.unknown": "Yaşı bilinmiyor",
  "timeline.noTimestamp": "Zaman damgası bildirilmedi",
  "timeline.age": "{seconds} sn önce",
} satisfies Translation<typeof en>;
