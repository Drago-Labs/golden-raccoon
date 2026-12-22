import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Kanal sürekliliği inceleyicisi",
  "page.description":
    "Proje web sitelerinin ve sosyal bağlantılarının geçmiş gözlemlerini inceleyin; yönlendirmeler, alan adı değişiklikleri ve kimlik belirsizliği kanıt olarak korunur.",
  "page.intro":
    "Güncel sosyal bağlantılar, resmî bir kanalın ne zaman yönlendirildiğini, alan adını ne zaman değiştirdiğini ya da ne zaman başka bir yeri göstermeye başladığını söyleyemez. Bu inceleyici, kanonik token ve ihraççı referanslarından alınan sınırlı sayıdaki geçmiş gözlemi karşılaştırır; yönlendirmeleri, kullanıcı adı değişikliklerini, bozuk bağlantıları ve çapraz bağlantıları zaman damgalarıyla kaydeder; belirsiz ya da kullanıcı tarafından sağlanan iddiaları da etiketli tutar. Bir değişiklik kanıttır, ele geçirilmenin ispatı değildir.",
  "page.relatedSocial": "Sosyal örüntü çalışma alanı",

  "status.loading": "Kanal sürekliliği inceleniyor.",
  "status.failed": "İnceleme başarısız oldu: {message}",
  "status.ready":
    "Süreklilik hazır. Analiz edilebilir {analysable} gözlemden {count} olay çıkarıldı. Kapsam durumu: {state}.",

  "state.idle":
    "Yüklü kanal gözlemi yok. Sürekliliği zaman içinde karşılaştırmak için bu inceleyiciyi bir sosyal ajan sonucundan açın ya da projenin beyan ettiği web sitelerine ve sosyal kullanıcı adlarına ait sınırlı sayıda gözlemi POST ile gönderin.",
  "state.loading": "Kanal sürekliliği inceleniyor…",
  "error.title": "Kanal gözlemleri incelenemedi.",
  "error.network": "Süreklilik isteği tamamlanamadı.",

  "notice.evidence":
    "Aşağıdaki her şey, sağlanan kanal anlık görüntülerinden gözlemlenen kanıttır. Bir bağlantı ya da kullanıcı adı değişikliği, ele geçirilmenin veya dolandırıcılığın ispatı değildir. Kanallar, yalnızca bir projenin kısa kodunu ya da görsel kimliğini kullandıkları için asla resmî olarak adlandırılmaz. Belirsiz ve kullanıcı tarafından sağlanan iddialar etiketli kalır. Sosyal puan değişmez.",

  "findings.heading": "Bulgular ({count})",
  "findings.empty":
    "Hiçbir süreklilik olayı çıkarılmadı. Bu, kanalların bu örneklem dışında istikrarlı olduğunun kanıtı değildir.",
  "findings.observed": "Gözlemlenen kanıt",
  "findings.insufficient": "Yetersiz kanıt",
  "limitation.label": "Bunu ortaya koymaz:",

  "kind.redirect": "yönlendirme",
  "kind.handle_change": "kullanıcı adı değişikliği",
  "kind.display_name_change": "görünen ad değişikliği",
  "kind.domain_change": "alan adı değişikliği",
  "kind.broken_link": "bozuk bağlantı",
  "kind.cross_link_change": "çapraz bağlantı değişikliği",
  "kind.source_failure": "kaynak hatası",
  "kind.missing_archive": "eksik arşiv",
  "kind.blocked_unsafe": "güvensiz olduğu için engellendi",
  "kind.identity_uncertainty": "kimlik belirsizliği",
  "kind.insufficient_evidence": "yetersiz kanıt",

  "timeline.heading": "Süreklilik zaman çizelgesi",
  "timeline.empty": "Sağlanan gözlemlerden hiçbir süreklilik olayı çıkarılmadı.",
  "timeline.undated": "Tarihsiz",
  "timeline.focusLabel": "Bir olaya odaklanın (klavyeyle erişilebilir)",
  "timeline.noFocus": "Odaklanılan olay yok",
  "timeline.undatedOption": "tarihsiz",
  "timeline.focused": "Odaklanılan: {detail}",

  "crossLinks.heading": "Çapraz bağlantı grafiği",
  "crossLinks.empty": "Sağlanan gözlemlerde çapraz bağlantı kaydedilmedi.",
  "crossLinks.caption":
    "Kanallar arasında gözlemlenen çapraz bağlantılar. Hedefler yalnızca metindir ve bu sayfadan asla getirilmez.",
  "crossLinks.from": "Kaynak",
  "crossLinks.to": "Hedef",
  "crossLinks.hostname": "Ana makine adı",
  "crossLinks.firstSeen": "İlk görülme",
  "crossLinks.count": "Sayı",
  "crossLinks.safety": "Güvenlik",
  "crossLinks.noUrl": "(URL yok)",
  "crossLinks.blocked": "Engellendi",
  "crossLinks.recorded": "Kaydedildi",

  "subjects.heading": "Ayrı tutulan özneler",
  "subjects.caption":
    "Aynı sembole sahip token'lar ayrı kimlik anahtarlarında kalır. Benzer görünen alan adları özneleri asla birleştirmez.",
  "subjects.subject": "Özne",
  "subjects.identityKey": "Kimlik anahtarı",
  "subjects.chain": "Zincir",
  "subjects.symbol": "Sembol",

  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.insufficient": "yetersiz",
  "coverageState.empty": "boş",
  "coverage.summary": "{analysable}/{total} analiz edilebilir · {events} olay",
  "coverage.empty": "Hiçbir kaynak gözlem sağlamadı.",
  "coverage.caption":
    "Hatalar ve iddia türleri dahil kaynak kapsamı. Kanonik referanslar belirsiz iddialardan ayrı tutulur.",
  "coverage.source": "Kaynak",
  "coverage.observations": "Gözlem",
  "coverage.subjects": "Özneler",
  "coverage.failed": "Başarısız",
  "coverage.missingArchive": "Eksik arşiv",
  "coverage.blocked": "Engellendi",
  "coverage.claimKinds": "Kanonik / kullanıcı / belirsiz",
} satisfies Translation<typeof en>;
