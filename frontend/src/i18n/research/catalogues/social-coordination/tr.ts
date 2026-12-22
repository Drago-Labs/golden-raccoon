import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Sosyal örüntü çalışma alanı",
  "page.description":
    "Bir sosyal sıçramanın küçük bir grubun tekrarlanan mesajlarından oluşup oluşmadığını, yayımlanmış eşiklerle birlikte inceleyin.",
  "page.intro":
    "Toplu bir sosyal sinyal, bir sıçramanın yüz kişinin tepkisi mi yoksa aynı cümleyi yirmi beş kez paylaşan dört hesap mı olduğunu söyleyemez. Bu çalışma alanı, sağladığınız gözlemlerdeki tekrarı, eşzamanlılığı ve katılım yoğunlaşmasını ölçer, her işaretin arkasındaki eşiği yayımlar ve her ölçümün neyi ortaya koymadığını açıkça belirtir. Hiçbir hesabı bot olarak adlandırmaz, kimsenin kimliğini belirlemez ve hiçbir sosyal puanı değiştirmez.",

  "status.loading": "Gözlem örüntüleri analiz ediliyor.",
  "status.failed": "Analiz başarısız oldu: {message}",
  "status.ready": "Analiz hazır. Analiz edilebilir {analysed} gözlemden {count} bulgu. Kapsam durumu: {state}.",

  "state.idle":
    "Yüklü gözlem yok. Bir sıçramanın küçük bir grubun tekrarlanan mesajlarından oluşup oluşmadığını incelemek için bu çalışma alanını bir sosyal ajan sonucundan açın.",
  "state.loading": "Gözlem örüntüleri analiz ediliyor…",
  "error.title": "Gözlemler analiz edilemedi.",
  "error.network": "Analiz isteği tamamlanamadı.",

  "notice.measurement":
    "Aşağıdaki her şey, sağlanan gözlemlerin bir ölçümüdür. Otomasyonu, ortak bir operatörü ya da niyeti ortaya koymaz ve hiçbir hesap bot olarak tanımlanmaz. Sosyal puan ve öneri değişmez.",

  "findings.heading": "Bulgular ({count})",
  "findings.empty":
    "Hiçbir ölçüm yayımlanmış bir eşiği aşmadı. Bu, bu örneklem dışında hiçbir şey olmadığının kanıtı değildir.",
  "findings.measured": "Ölçüldü",
  "findings.insufficient": "Yetersiz kanıt",
  "findings.threshold": "Eşik:",
  "findings.limitation": "Bunu ortaya koymaz:",
  "findings.supporting": "{count} destekleyici gözlem",
  "kind.repeated_text": "tekrarlanan metin",
  "kind.synchronized_burst": "eşzamanlı sıçrama",
  "kind.participation_concentration": "katılım yoğunlaşması",

  "clusters.heading": "Tekrarlanan mesajlar",
  "clusters.empty":
    "Hiçbir mesaj grubu tekrar eşiğine ulaşmadı. Birçok hesabın aynı olayı kendi sözcükleriyle anlatması, organik bir sohbetin görünümüdür.",
  "matchKind.identical_text": "Aynı metin",
  "matchKind.near_identical_text": "Neredeyse aynı metin",
  "clusters.messages": "{count} mesaj",
  "clusters.distinctAuthors": "{count} farklı yazar",
  "clusters.span": "{seconds} sn aralık",
  "clusters.unknownAuthor": "bilinmiyor",
  "clusters.noTimestamp": "zaman damgası yok",

  "timeline.heading": "Zaman içindeki etkinlik",
  "timeline.empty": "Hiçbir gözlem okunabilir bir zaman damgası taşımadığı için gösterilecek bir zaman çizelgesi yok.",
  "timeline.caption": "{seconds} saniyelik zaman aralıklarındaki gözlem hacmi, medyan aralıkla karşılaştırılır.",
  "timeline.windowStarts": "Aralık başlangıcı",
  "timeline.observations": "Gözlemler",
  "timeline.distinctAuthors": "Farklı yazarlar",
  "timeline.vsMedian": "medyana göre",
  "timeline.flagged": "İşaretlendi",
  "timeline.notDerivable": "Hesaplanamıyor",
  "timeline.multiple": "{value} kat",
  "timeline.aboveThreshold": "Eşiğin üzerinde",

  "participation.heading": "Katılım",
  "participation.empty": "Analiz edilebilir hiçbir gözlem yazar anahtarı taşımadı.",
  "participation.caption":
    "Yazar hesabı başına mesajlar. Anahtarlar, gözlemlerle birlikte sağlanan opak değerlerdir; hiçbir hesabın kimliği belirlenmez ya da hesap nitelendirilmez.",
  "participation.authorKey": "Yazar anahtarı",
  "participation.messages": "Mesajlar",
  "participation.share": "Pay",
  "participation.repeatClusters": "Tekrar kümeleri",
  "participation.activeBetween": "Etkin olduğu aralık",
  "participation.noTimestamps": "Okunabilir zaman damgası yok",

  "sampling.heading": "Örnekleme sınırları",
  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.insufficient": "yetersiz",
  "coverageState.empty": "boş",
  "sampling.analysed": "Analiz edilen gözlemler",
  "sampling.analysedOf": "{total} gözlemden {analysed}",
  "sampling.distinctAuthors": "Farklı yazar hesapları",
  "sampling.excludedUndated": "Hariç tutulan / tarihsiz",
  "sampling.declaredExhaustive": "Örneklem eksiksiz olarak beyan edildi",
  "sampling.yes": "Evet",
  "sampling.no": "Hayır",
} satisfies Translation<typeof en>;
