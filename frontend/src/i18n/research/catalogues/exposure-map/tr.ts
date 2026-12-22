import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Ortak maruziyet haritası",
  "page.description": "Hangi pozisyonların aynı ihraççıya, protokole veya dayanak varlığa bağlı olduğunu görün.",
  "page.intro":
    "Bir dağılım, birkaç pozisyon aynı ihraççıya, protokole veya dayanak varlığa bağlıyken de çeşitlendirilmiş görünebilir. Bu harita, bu ortak bağımlılıkları ve aynı açıklıkla, çözümleyemediği kısmı gösterir. Bir ilişki, yalnızca kaynağı belirtilerek beyan edilmişse vardır; eşleşen bir sembol asla ortak sahipliğin kanıtı sayılmaz.",

  "status.loading": "Maruziyet haritası oluşturuluyor.",
  "status.failed": "Maruziyet haritası oluşturulamadı: {message}",
  "status.ready":
    "Maruziyet haritası hazır. {holdings} pozisyonda {groups} ortak bağımlılık var. Kapsam durumu: {state}.",

  "state.idle":
    "Seçili bir cüzdan yok. Hangi pozisyonların aynı ihraççıyı, protokolü veya dayanak varlığı paylaştığını görmek için bu haritayı cüzdan portföy kartından açın.",
  "state.loading": "Maruziyet haritası oluşturuluyor…",
  "error.title": "Maruziyet haritası oluşturulamadı.",
  "error.portfolio": "Bu cüzdanın portföyü yüklenemedi.",
  "error.network": "Analiz isteği tamamlanamadı.",

  "subject.heading": "{network} üzerinde {count} ortak bağımlılık",
  "subject.observedAt": "Gözlem zamanı: {time}",

  "kind.holding": "pozisyon",
  "kind.issuer": "ihraççı",
  "kind.protocol": "protokol",
  "kind.underlying": "dayanak varlık",

  "provenance.issuer_disclosure": "ihraççı açıklaması",
  "provenance.protocol_documentation": "protokol dokümantasyonu",
  "provenance.onchain_metadata": "zincir üstü meta veri",
  "provenance.operator_declared": "operatör beyanı",

  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.empty": "boş",

  "notDerivable": "Hesaplanamıyor",

  "groups.heading": "Gruplandırılmış maruziyet",
  "groups.empty":
    "Hiçbir pozisyon beyan edilen bir ihraççıya, protokole veya dayanak varlığa bağlanamadı; bu nedenle bildirilecek ortak bir maruziyet yok.",
  "groups.caption":
    "Gruplandırılmış maruziyet. Bir pozisyon bağlı olduğu her gruba dahildir; bu nedenle bu toplamlar örtüşür ve toplamları portföy değerini vermez.",
  "groups.group": "Grup",
  "groups.kind": "Tür",
  "groups.holdings": "Pozisyonlar",
  "groups.exposure": "Maruziyet",
  "groups.shareOfKnownValue": "Bilinen değerdeki pay",
  "groups.evidence": "Kanıt",
  "groups.networkUnknown": "ağ bilinmiyor",
  "groups.lookThrough": "dolaylı {amount}",
  "groups.noEvidence": "Kayıt yok",
  "groups.observedAt": "gözlem zamanı: {time}",
  "groups.observedRange": "gözlem zamanı: {earliest} – {latest}",
  "groups.noObservationTime": "gözlem zamanı kaydedilmedi",

  "dependencies.heading": "Bağımlılıklar",
  "dependencies.viewLabel": "Bağımlılık görünümü",
  "dependencies.viewTable": "Tablo",
  "dependencies.viewDiagram": "Diyagram",
  "dependencies.note":
    "Tablo esas görünümdür ve her zaman kullanılabilir. Diyagram dekoratiftir ve tabloda bulunmayan hiçbir bilgi taşımaz.",
  "dependencies.empty": "Bu portföy için hiçbir ilişki beyan edilmedi; bu nedenle listelenecek bir bağımlılık yok.",
  "dependencies.caption":
    "Atıf dışında bırakılanlar da dahil, beyan edilen her ilişki. Bu tablo, yukarıdaki diyagramla aynı bilgiyi taşır.",
  "dependencies.from": "Bağımlı olan",
  "dependencies.dependsOn": "Bağımlı olduğu",
  "dependencies.kind": "Tür",
  "dependencies.provenance": "Beyanın kaynağı",
  "dependencies.attribution": "Atıf",

  "edgeStatus.applied": "Sayıldı",
  "edgeStatus.dropped_cycle": "Döngü — sayılmadı",
  "edgeStatus.dropped_depth": "Derinlik sınırı — sayılmadı",
  "edgeStatus.dropped_duplicate": "Yinelenen — bir kez sayıldı",

  "graph.empty": "Çizilecek bir maruziyet grafiği yok.",

  "coverage.heading": "Kapsam",
  "coverage.knownValueBase": "Bilinen değer tabanı",
  "coverage.holdings": "Pozisyonlar",
  "coverage.pricedUnpriced": "{priced} fiyatlı · {unpriced} fiyatsız",
  "coverage.unmappedValue": "Eşlenmemiş değer",
  "coverage.unmappedAcross": "{count} pozisyonda {value}",
  "coverage.edgesExcluded": "Hariç tutulan bağlantılar",
  "coverage.droppedFromCycles": "{dropped} ({cycles} tanesi döngülerden)",
  "coverage.overlappingGroups": "Örtüşen gruplar",
  "coverage.notPriced": "Fiyatlanmadı",
  "coverage.unresolved": "Çözümlenemeyen pozisyonlar ({count})",
  "coverage.unmatchedDeclarations": "Uygulanmayan beyanlar ({count})",

  "unresolvedReason.no_declared_relationship": "Beyan edilen ilişki yok",
  "unresolvedReason.unpriced": "Kullanılabilir fiyat yok",
  "unresolvedReason.both": "Fiyatsız ve eşlenmemiş",
} satisfies Translation<typeof en>;
