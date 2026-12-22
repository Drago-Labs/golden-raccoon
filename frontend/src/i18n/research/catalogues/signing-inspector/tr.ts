import type { Translation } from "../../core";
import type { en } from "./en";

export const tr = {
  "page.title": "İmzalama veri yükü inceleyicisi",
  "page.description": "Cüzdan istemini açmadan önce imzasız bir veri yükünün ne talep ettiğini görün.",
  "page.intro":
    "Cüzdan istemi, bir işlemi ilk kez okumak için kötü bir yerdir. İmzasız veri yükünü önce buraya yapıştırın: bu araç izin listesindeki ERC-20 çağrılarını, ERC-2612 permit'lerini ve Stellar zarflarını tümüyle çevrimdışı çözümler; her alıcıyı, harcayıcıyı, tutarı ve son tarihi geldiği ham alanla birlikte gösterir ve tahmin yürütmediği her şeyi eksiksiz listeler. Veri yükünü beklediğiniz hesap, zincir ve sözleşmeyle karşılaştırır ve bir veri yükünün hiçbir şeye bağlı olmadığı yerleri açıkça belirtir. Asla imzalamaz, asla yayınlamaz, asla bir zincire bağlanmaz ve asla bir veri yükünü saklamaz. Çözümleme onay değildir: okunabilir baytlar güvenli baytlar demek değildir.",

  "status.loading": "Veri yükü çevrimdışı çözümleniyor.",
  "status.failed": "Çözümleme başarısız oldu: {message}",
  "status.ready": "Çözümlendi. {permissions}, {unknownFields}, {mismatches}.",
  "count.permissions": "{count} izin",
  "count.unknownFields": "{count} tanınmayan alan",
  "count.mismatches": "{count} bağlam uyuşmazlığı",

  "state.idle":
    "Ne talep ettiğini görmek için imzasız bir veri yükü yapıştırın. Hiçbir şey imzalanmaz, gönderilmez ya da saklanmaz ve hiçbir zincire bağlanılmaz.",
  "state.loading": "Çözümleniyor…",
  "error.title": "Veri yükü çözümlenemedi.",
  "error.invalidJson": "Tipli veri geçerli bir JSON değil.",
  "error.network": "Çözümleme isteği tamamlanamadı.",
  "error.code": "Hata kodu: {code}",

  "summary.heading": "Bu veri yükü ne talep ediyor",
  "summary.coverage": "{state} kapsam",
  "coverageState.complete": "tam",
  "coverageState.partial": "kısmi",
  "coverageState.empty": "boş",
  "coverageState.unavailable": "kullanılamayan",
  "summary.notApproval":
    "Çözümleme onay değildir. Bu, baytların ne istediğini açıklar. Alıcının dürüst olduğuna, sözleşmenin adının çağrıştırdığı gibi davrandığına ya da imzalamanın iyi bir fikir olduğuna dair bir denetim değildir.",

  "binding.heading": "Bağlam bağlılığı",
  "binding.note":
    "Veri yükünün beklediğiniz hesaba, zincire ve sözleşmeye bağlı olup olmadığı ve hiçbir şeye bağlı olmadığı yerler.",
  "binding.caption": "Beklenen imzalama bağlamının veri yüküyle karşılaştırması",
  "binding.field": "Alan",
  "binding.expected": "Beklenen",
  "binding.inPayload": "Veri yükünde",
  "binding.reading": "Yorum",
  "bindingField.account": "Hesap",
  "bindingField.evm_chain_id": "Zincir",
  "bindingField.verifying_contract": "Sözleşme",
  "bindingField.stellar_network": "Stellar ağı",
  "bindingField.domain_name": "Alan adı",
  "bindingState.match": "Eşleşiyor",
  "bindingState.mismatch": "Uyuşmazlık",
  "bindingState.not_bound": "Bağlı değil",
  "bindingState.not_checked": "Denetlenmedi",

  "permissions.heading": "İzinler",
  "permissions.empty":
    "Veri yükü, bu inceleyicinin tanıdığı hiçbir izni talep etmiyor. Bu, hiçbir şey talep etmediği anlamına gelmez; aşağıdaki tanınmayan alanları kontrol edin.",
  "permissionKind.token_transfer": "Transfer",
  "permissionKind.token_approval": "Onay",
  "permissionKind.permit_approval": "Permit",
  "permissionKind.transfer_from": "Başkası adına transfer",
  "permissionKind.allowance_increase": "Harcama izni artışı",
  "permissionKind.allowance_decrease": "Harcama izni azaltımı",
  "permissionKind.stellar_payment": "Ödeme",
  "permissionKind.stellar_trustline": "Trustline",
  "permissionKind.stellar_account_change": "Hesap değişikliği",
  "permissionKind.unknown": "Bilinmiyor",
  "permissions.unlimited": "Sınırsız",
  "permissions.expired": "Süresi doldu",
  "permissions.spender": "Harcayıcı",
  "permissions.recipient": "Alıcı",
  "permissions.appliesTo": "Geçerli olduğu varlık",
  "permissions.amount": "Tutar (taban birimi)",
  "permissions.decimalsNote":
    "Ondalık basamaklar okunmaz: bunun için bu inceleyicinin yapmadığı bir zincir sorgusu gerekir.",
  "permissions.deadline": "Son tarih",
  "permissions.alreadyPassed": " · zaten geçti",
  "permissions.readFrom": "Okunduğu yer: {provenance}",

  "operations.heading": "Operasyonlar",
  "operations.signedFields": "İmzalanan alanlar",
  "operations.notInterpreted": "Yorumlanmadı",

  "unknown.heading": "Yorumlanmadı",
  "unknown.note":
    "Çözümleyicinin gördüğü ancak hakkında tahmin yürütmediği her şey; gizlenmek yerine ham olarak gösterilir.",
  "unknown.empty":
    "Bu veri yükündeki her alan çözümlendi. Baytların okunabilir olması, onları imzalamanın güvenli olduğu anlamına gelmez.",

  "input.formLabel": "İmzalama veri yükü",
  "input.kind": "Veri yükü türü",
  "payloadKind.evm_calldata": "EVM calldata",
  "payloadKind.evm_typed_data": "EIP-712 tipli veri",
  "payloadKind.stellar_envelope": "Stellar zarfı",
  "payloadHint.evm_calldata": "0x ile başlayan onaltılık calldata.",
  "payloadHint.evm_typed_data": "Cüzdanınızın size göstereceği JSON belgesi.",
  "payloadHint.stellar_envelope": "Base64 kodlu bir işlem zarfı (XDR).",
  "input.account": "Beklediğiniz hesap (isteğe bağlı)",
  "input.accountPlaceholder": "0x… veya G…",
  "input.context": "Beklediğiniz bağlam",
  "input.stellarNetwork": "Stellar ağı",
  "stellarNetwork.public": "Genel ağ",
  "stellarNetwork.testnet": "Testnet",
  "input.chainId": "Zincir kimliği",
  "input.contract": "Sözleşme",
  "input.contractPlaceholder": "0x…",
  "input.payload": "İmzasız veri yükü",
  "input.hint":
    "{hint} Asla özel anahtar ya da kurtarma ifadesi yapıştırmayın; bu aracın bunlara ihtiyacı yoktur ve bunları kullanamaz.",
  "input.missing": "İncelemek istediğiniz imzasız veri yükünü yapıştırın.",
  "input.decoding": "Çözümleniyor…",
  "input.decode": "Çözümle",
} satisfies Translation<typeof en>;
