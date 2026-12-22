import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "Risk açıklaması çalışma alanı",
  "page.description": "Bir risk raporunda kaydedilen faktörlerin, raporun gösterdiği sonuçla nasıl ilişkilendiğini izleyin.",
  "page.intro":
    "Elinizde zaten bulunan bir risk raporuna salt okunur bir bakış. Kaydedilen her faktörü raporun adını verdiği kaynağa bağlar, puanlanan katkıları betimleyici olanlardan ayırır ve puanlama modelinin kesin bir ayrıştırmaya nerede izin vermediğini açıkça belirtir. Hiçbir puanı, kararı veya öneriyi asla değiştirmez.",

  "status.loading": "Seçilen rapor analiz ediliyor.",
  "status.failed": "Analiz başarısız oldu: {message}",
  "status.ready": "Analiz hazır. {total} katkıdan {shown} tanesi gösteriliyor.",

  "state.idle":
    "Seçili bir rapor yok. Bir raporun faktörlerinin gösterilen sonuçla nasıl ilişkilendiğini incelemek için bu çalışma alanını bir risk puanı kartından açın. Raporlar yalnızca geçerli cüzdan oturumu boyunca bellekte tutulur.",
  "state.loading": "Seçilen rapor analiz ediliyor…",
  "error.title": "Rapor analiz edilemedi.",
  "error.network": "Analiz isteği tamamlanamadı.",

  "subject.heading": "{chain} üzerinde {symbol}",
  "subject.summary": "Rapor {reportId} · karar {verdict} · alım riski {buyRisk}/100 · güven %{confidence}",
  "subject.coverage": "Kapsam: {state}. {note}",

  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.empty": "boş",

  "blockers.heading": "Kritik engelleyiciler ({count})",
  "blockers.note": "Aşağıdaki filtre neyi gizlerse gizlesin bunlar listede kalır.",

  "filters.heading": "Katkıları filtreleyin",
  "filters.agent": "Ajan",
  "filters.allAgents": "Tüm ajanlar",
  "filters.category": "Kategori",
  "filters.allCategories": "Tüm kategoriler",
  "filters.kind": "Tür",
  "filters.allKinds": "Puanlanan ve betimleyici",
  "filters.scoredOnly": "Yalnızca puanlanan",
  "filters.descriptiveOnly": "Yalnızca betimleyici",
  "filters.evidence": "Kanıt",
  "filters.anyEvidence": "Herhangi bir kanıt durumu",
  "filters.ambiguous": "Belirsiz",

  "evidenceState.resolved": "Kaynak bağlandı",
  "evidenceState.ambiguous": "Belirsiz kaynak",
  "evidenceState.label_only": "Yalnızca etiket",
  "evidenceState.unlinked": "Kaynak belirtilmedi",

  "table.heading": "Katkılar ({shown} / {total})",
  "table.caption": "Raporun kaydettiği her faktör; ajanı, kaydedilen etkisi ve kanıt durumuyla birlikte",
  "table.empty":
    "Etkin filtreyle eşleşen katkı yok. Kritik engelleyiciler, filtrelemeden bağımsız olarak yukarıda listelenmeye devam eder.",
  "table.factor": "Faktör",
  "table.agent": "Ajan",
  "table.category": "Kategori",
  "table.kind": "Tür",
  "table.recordedImpact": "Kaydedilen etki",
  "table.evidence": "Kanıt",
  "table.critical": "Kritik",
  "table.notRecorded": "Kaydedilmedi",
  "table.directionNoWeight": "{direction} · ağırlık yok",
  "table.directionWeight": "{direction} · ağırlık {weight}",

  "kind.scored": "Puanlanan",
  "kind.descriptive": "Betimleyici",

  "direction.risk_increase": "risk artışı",
  "direction.risk_decrease": "risk azalışı",
  "direction.neutral": "nötr",

  "tree.heading": "Ayrıntılı inceleme",
  "tree.hint": "Ok tuşları gezinir ve genişletir, Enter bir faktörün kanıtını açar.",
  "tree.label": "Risk açıklaması ayrıntılı incelemesi",
  "tree.severity": "önem derecesi: {severity}",

  "severity.critical": "kritik",
  "severity.high": "yüksek",
  "severity.medium": "orta",
  "severity.low": "düşük",

  "drawer.label": "Kanıt ayrıntısı",
  "drawer.empty": "Adını verdiği kaynağı incelemek için bir faktör seçin.",
  "drawer.close": "Kapat",
  "drawer.reportedBy": "Bildiren",
  "drawer.contributionKey": "Katkı anahtarı",
  "drawer.recordedImpact": "Kaydedilen etki",
  "drawer.notRecorded": "Kaydedilmedi. Bu faktör betimleyicidir.",
  "drawer.impactWithDirection": "{impact} ({direction})",
  "drawer.detail": "Ayrıntı",
  "drawer.source": "Kaynak",
  "drawer.sourceLabel": "Etiket",
  "drawer.provider": "Sağlayıcı",
  "drawer.checkedAt": "Kontrol zamanı",
  "drawer.reference": "Referans",
  "drawer.alsoCitedBy": "Bu kaynağa atıf yapanlar",
  "drawer.notCited": "Bu kaynağa hiçbir faktör atıf yapmadı.",
  "drawer.citedByCount": "{count} faktör",

  "sourceStatus.connected": "bağlı",
  "sourceStatus.mock": "simülasyon",
  "sourceStatus.unavailable": "kullanılamıyor",

  "confidence.heading": "Puan mutabakatı ve beyan edilen eksikler",
  "confidence.reportedBuyRisk": "Bildirilen alım riski: <strong>{value}/100</strong>.",
  "confidence.attributed": "Atfedilen: <strong>{value}</strong>.",
  "confidence.noDecomposition": "Bu rapor için kesin bir ayrıştırma mevcut değil.",
  "confidence.caption": "Kaydedilen faktör etkilerinin, bildirilen ajan puanıyla ajan bazında mutabakatı",
  "confidence.agent": "Ajan",
  "confidence.model": "Model",
  "confidence.reported": "Bildirilen",
  "confidence.attributedColumn": "Atfedilen",
  "confidence.unexplained": "Açıklanamayan",
  "confidence.factorCounts": "{scored} puanlanan · {descriptive} betimleyici",
  "confidence.notDerivable": "Hesaplanamıyor",
  "confidence.wholeScore": "Puanın tamamı",
  "confidence.contradictions":
    "{count} faktör, kaydedilen etkisinin işaretiyle çelişen bir yön beyan ediyor. Bu faktörler bildirildiği gibi listelenir ve hiçbir yeniden hesaplamaya dahil edilmez.",

  "reconciliationModel.additive": "Toplamsal",
  "reconciliationModel.non_additive": "Toplamsal değil",
  "reconciliationModel.unavailable": "Puanlanan faktör yok",

  "gaps.heading": "Beyan edilen eksikler ({count})",
  "gaps.empty": "Rapor, eksik kanıt beyan etmedi.",
  "gaps.requiredFor": "Şunun için gerekli: {value}",
  "gaps.retryable": "Yeniden denenebilir.",
  "gaps.notRetryable": "Yeniden denenemez.",
  "gaps.fallbackUsed": "Yedek bir yöntem kullanıldı.",
  "gaps.noFallback": "Yedek bir yöntem kullanılmadı.",

  "gapImpact.high": "yüksek etki",
  "gapImpact.medium": "orta etki",
  "gapImpact.low": "düşük etki",
} satisfies Translation<typeof en>;
