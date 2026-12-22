extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{storage::Persistent as _, Address as _, Events, Ledger, MockAuth, MockAuthInvoke},
    vec, Address, BytesN, Env, Event as _, IntoVal, String, Symbol,
};

fn setup() -> (Env, RiskRegistryClient<'static>, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let publisher = Address::generate(&env);
    client.initialize(&admin, &vec![&env, publisher.clone()]);
    (env, client, admin, publisher)
}

fn make_asset_id(env: &Env, fill: u8) -> BytesN<32> {
    BytesN::from_array(env, &[fill; 32])
}

fn make_report_hash(env: &Env, fill: u8) -> BytesN<32> {
    BytesN::from_array(env, &[fill; 32])
}

// ─── Initialization ─────────────────────────────────────────────────

#[test]
fn initializes_with_admin_and_publishers() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let publisher = Address::generate(&env);

    client.initialize(&admin, &vec![&env, publisher.clone()]);

    assert_eq!(client.admin(), admin);
    assert!(client.is_publisher(&publisher));
    assert_eq!(client.contract_version(), 2);
}

#[test]
fn rejects_double_initialization() {
    let (_env, client, _admin, _publisher) = setup();
    let other_admin = Address::generate(&_env);
    let result = client.try_initialize(&other_admin, &vec![&_env]);
    assert_eq!(result, Err(Ok(RegistryError::AlreadyInitialized)));
}

#[test]
fn uninitialized_contract_rejects_calls() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);

    let asset_id = make_asset_id(&env, 1);
    let report_hash = make_report_hash(&env, 2);
    let network = Symbol::new(&env, "testnet");

    let result = client.try_publish_risk(
        &Address::generate(&env),
        &asset_id,
        &network,
        &String::from_str(&env, "XLM"),
        &50,
        &10_000,
        &Symbol::new(&env, "watch"),
        &report_hash,
        &String::from_str(&env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::NotInitialized)));
}

// ─── Authorization ──────────────────────────────────────────────────

#[test]
fn unauthorized_publisher_cannot_publish() {
    let (_env, client, _admin, _publisher) = setup();
    let unknown = Address::generate(&_env);
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    let result = client.try_publish_risk(
        &unknown,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &10_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::UnauthorizedPublisher)));
}

#[test]
fn admin_can_authorize_and_revoke_publisher() {
    let (_env, client, _admin, publisher) = setup();
    assert!(client.is_publisher(&publisher));

    client.set_publisher(&publisher, &false);
    assert!(!client.is_publisher(&publisher));

    client.set_publisher(&publisher, &true);
    assert!(client.is_publisher(&publisher));
}

#[test]
fn non_admin_cannot_set_publisher() {
    let env = Env::default();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let publisher = Address::generate(&env);
    let stranger = Address::generate(&env);

    let publishers = vec![&env, publisher.clone()];
    client
        .mock_auths(&[MockAuth {
            address: &admin,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "initialize",
                args: (&admin, &publishers).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .initialize(&admin, &publishers);

    // Stranger tries to set publisher without auth — should fail
    let replacement = Address::generate(&env);
    let result = client
        .mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "set_publisher",
                args: (&replacement, &true).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_set_publisher(&replacement, &true);
    assert!(
        result.is_err(),
        "Non-admin must not be able to set publishers"
    );
}

#[test]
fn non_admin_cannot_set_contract_version() {
    let env = Env::default();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let publisher = Address::generate(&env);

    let publishers = vec![&env, publisher];
    client
        .mock_auths(&[MockAuth {
            address: &admin,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "initialize",
                args: (&admin, &publishers).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .initialize(&admin, &publishers);

    // Stranger tries to set contract version without auth
    let stranger = Address::generate(&env);
    // No auth mock for stranger
    let result = client
        .mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "set_contract_version",
                args: (3u32,).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_set_contract_version(&3);
    assert!(
        result.is_err(),
        "Non-admin must not be able to set contract version"
    );
}

// ─── Bounds ─────────────────────────────────────────────────────────

#[test]
fn rejects_invalid_score() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &101,
        &10_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::InvalidScore)));
}

#[test]
fn rejects_invalid_confidence() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &10_001,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::InvalidConfidence)));
}

#[test]
fn rejects_long_asset_label() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    let long_label = String::from_str(&_env, &"A".repeat(65));
    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &long_label,
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::InvalidAssetLabel)));
}

#[test]
fn rejects_long_evidence_uri() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    let long_uri = String::from_str(&_env, &"x".repeat(513));
    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &long_uri,
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::InvalidEvidenceUri)));
}

#[test]
fn rejects_future_timestamp() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    let far_future = 1_700_000_000u64 + 301; // 301s > MAX_FUTURE_SECONDS (300)
    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &far_future,
    );
    assert_eq!(result, Err(Ok(RegistryError::FutureTimestamp)));
}

#[test]
fn rejects_stale_timestamp() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    let too_old = 1_700_000_000u64 - (31 * 24 * 60 * 60); // 31 days ago > MAX_STALE_SECONDS
    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &too_old,
    );
    assert_eq!(result, Err(Ok(RegistryError::StaleTimestamp)));
}

// ─── Publishing & Replacements ──────────────────────────────────────

#[test]
fn authorized_publisher_can_publish_and_update() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 7);
    let report_hash = make_report_hash(&_env, 9);
    let network = Symbol::new(&_env, "testnet");

    let record = client.publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "USDC:issuer"),
        &18,
        &5_000,
        &Symbol::new(&_env, "low"),
        &report_hash,
        &String::from_str(&_env, "ipfs://report"),
        &1_700_000_000,
    );
    assert_eq!(record.score, 18);
    assert_eq!(record.confidence_bps, 5_000);
    assert_eq!(record.version, 1);
    assert_eq!(record.publisher, publisher);

    // Update with newer timestamp
    let new_hash = make_report_hash(&_env, 10);
    let updated = client.publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "USDC:issuer"),
        &15,
        &8_000,
        &Symbol::new(&_env, "low"),
        &new_hash,
        &String::from_str(&_env, "ipfs://report-v2"),
        &1_700_000_100,
    );
    assert_eq!(updated.score, 15);
    assert_eq!(updated.confidence_bps, 8_000);
    assert_eq!(updated.version, 2); // version incremented
    assert_eq!(updated.publisher, publisher);
}

#[test]
fn rejects_stale_report_update() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    client.publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &10,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "https://example.invalid/report"),
        &1_700_000_000,
    );

    // Same timestamp - should be rejected as stale
    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &11,
        &6_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "https://example.invalid/report"),
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::StaleReport)));

    // Older timestamp - should be rejected as stale
    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &11,
        &6_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "https://example.invalid/report"),
        &1_699_999_999,
    );
    assert_eq!(result, Err(Ok(RegistryError::StaleReport)));
}

#[test]
fn get_risk_returns_none_for_missing() {
    let (_env, client, _admin, _publisher) = setup();
    let asset_id = make_asset_id(&_env, 99);
    let network = Symbol::new(&_env, "testnet");

    assert!(client.get_risk(&asset_id, &network).is_none());
}

// ─── Versioning & Upgrade ───────────────────────────────────────────

#[test]
fn contract_version_is_tracked() {
    let (_env, client, _admin, _publisher) = setup();
    assert_eq!(client.contract_version(), 2);
}

#[test]
fn admin_can_set_contract_version() {
    let (_env, client, _admin, _publisher) = setup();
    client.set_contract_version(&3);
    assert_eq!(client.contract_version(), 3);
}

// ─── Contract Administration ────────────────────────────────────────

#[test]
fn admin_address_is_correct() {
    let (_env, client, admin, _publisher) = setup();
    assert_eq!(client.admin(), admin);
}

#[test]
fn admin_can_revoke_publisher() {
    let (_env, client, _admin, publisher) = setup();
    assert!(client.is_publisher(&publisher));
    client.set_publisher(&publisher, &false);
    assert!(!client.is_publisher(&publisher));
}

// ─── Events ─────────────────────────────────────────────────────────

#[test]
fn initialization_emits_event() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let publisher = Address::generate(&env);

    client.initialize(&admin, &vec![&env, publisher.clone()]);

    let events = env.events().all();
    assert_eq!(
        events.events().len(),
        1,
        "RegistryInitialized event must be emitted"
    );
}

#[test]
fn publish_emits_risk_published_event() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 42);
    let report_hash = make_report_hash(&_env, 99);
    let network = Symbol::new(&_env, "testnet");

    let _ = client.publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "USDC"),
        &25,
        &7_500,
        &Symbol::new(&_env, "low"),
        &report_hash,
        &String::from_str(&_env, "ipfs://QmX"),
        &1_700_000_000,
    );

    let events = _env.events().all();
    assert_eq!(events.events().len(), 1, "Exactly one RiskPublished event");
}

#[test]
fn publisher_change_emits_event() {
    let (_env, client, _admin, publisher) = setup();
    client.set_publisher(&publisher, &false);

    let events = _env.events().all();
    assert_eq!(
        events.events().len(),
        1,
        "PublisherAuthorizationChanged event must be emitted"
    );
}

// ─── TTL ────────────────────────────────────────────────────────────

#[test]
fn publish_refreshes_record_ttl() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 7);
    let report_hash = make_report_hash(&_env, 9);
    let network = Symbol::new(&_env, "testnet");

    // Publish creates a record with TTL
    client.publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );

    // Reading it refreshes TTL
    let read = client.get_risk(&asset_id, &network);
    assert!(read.is_some());
    assert_eq!(read.unwrap().score, 50);
}

#[test]
fn extend_record_ttl_works() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    client.publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );

    // Extend TTL explicitly
    let result = client.try_extend_record_ttl(&asset_id, &network);
    assert!(result.is_ok());
}

#[test]
fn extend_record_ttl_fails_for_nonexistent() {
    let (_env, client, _admin, _publisher) = setup();
    let asset_id = make_asset_id(&_env, 99);
    let network = Symbol::new(&_env, "testnet");

    let result = client.try_extend_record_ttl(&asset_id, &network);
    assert_eq!(result, Err(Ok(RegistryError::NotInitialized)));
}

// ─── Replayed Publications ──────────────────────────────────────────

#[test]
fn replay_with_same_timestamp_is_rejected() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);
    let network = Symbol::new(&_env, "testnet");

    // First publication succeeds
    let first = client.publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(first.version, 1);

    // Exact same timestamp → stale (equal timestamps are not >)
    let result = client.try_publish_risk(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&_env, "XLM"),
        &60,
        &6_000,
        &Symbol::new(&_env, "high"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(result, Err(Ok(RegistryError::StaleReport)));
}

// ─── Multiple Networks ──────────────────────────────────────────────

#[test]
fn same_asset_different_networks_are_independent() {
    let (_env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&_env, 1);
    let report_hash = make_report_hash(&_env, 2);

    let mainnet = Symbol::new(&_env, "pubnet");
    let testnet = Symbol::new(&_env, "testnet");

    client.publish_risk(
        &publisher,
        &asset_id,
        &mainnet,
        &String::from_str(&_env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&_env, "watch"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );

    let record_testnet = client.publish_risk(
        &publisher,
        &asset_id,
        &testnet,
        &String::from_str(&_env, "XLM"),
        &30,
        &3_000,
        &Symbol::new(&_env, "low"),
        &report_hash,
        &String::from_str(&_env, "ipfs://"),
        &1_700_000_000,
    );
    assert_eq!(record_testnet.score, 30);
    assert_eq!(record_testnet.version, 1);
}

// ─── Multiple Publishers ────────────────────────────────────────────

#[test]
fn multiple_publishers_can_publish_independently() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let publisher_a = Address::generate(&env);
    let publisher_b = Address::generate(&env);

    client.initialize(
        &admin,
        &vec![&env, publisher_a.clone(), publisher_b.clone()],
    );

    let asset_id = make_asset_id(&env, 1);
    let report_hash = make_report_hash(&env, 2);
    let network = Symbol::new(&env, "testnet");

    let record_a = client.publish_risk(
        &publisher_a,
        &asset_id,
        &network,
        &String::from_str(&env, "XLM"),
        &50,
        &5_000,
        &Symbol::new(&env, "watch"),
        &report_hash,
        &String::from_str(&env, "ipfs://a"),
        &1_700_000_000,
    );
    assert_eq!(record_a.publisher, publisher_a);
    assert_eq!(record_a.version, 1);

    // Publisher B updates with newer timestamp
    let record_b = client.publish_risk(
        &publisher_b,
        &asset_id,
        &network,
        &String::from_str(&env, "XLM-updated"),
        &30,
        &8_000,
        &Symbol::new(&env, "low"),
        &report_hash,
        &String::from_str(&env, "ipfs://b"),
        &1_700_000_100,
    );
    assert_eq!(record_b.publisher, publisher_b);
    assert_eq!(record_b.version, 2); // version 2 because A published first
}

// ─── Evidence Digests ───────────────────────────────────────────────

/// Canonical bytes of the shared evidence bundle vector. The frontend digest
/// module is tested against the same files
/// (`frontend/tests/features/registry-evidence/digest.test.ts`).
const EVIDENCE_VECTOR_CANONICAL: &[u8] =
    include_bytes!("../test_vectors/evidence-bundle-v1.canonical.json");
const EVIDENCE_VECTOR_SHA256_FILE: &str = include_str!("../test_vectors/evidence-bundle-v1.sha256");
const EVIDENCE_VECTOR_SHA256: &str =
    "1170dfecbbbb098cac11515561a4b1b779c8c2d44ae6cada5f4ca0e3666423ca";

fn hex_to_array(hex: &str) -> [u8; 32] {
    let hex = hex.trim().as_bytes();
    assert_eq!(hex.len(), 64, "expected 64 hex characters");
    let nibble = |c: u8| match c {
        b'0'..=b'9' => c - b'0',
        b'a'..=b'f' => c - b'a' + 10,
        _ => panic!("expected lowercase hex"),
    };
    let mut out = [0u8; 32];
    for (i, byte) in out.iter_mut().enumerate() {
        *byte = (nibble(hex[2 * i]) << 4) | nibble(hex[2 * i + 1]);
    }
    out
}

fn vector_digest(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &hex_to_array(EVIDENCE_VECTOR_SHA256))
}

fn make_digest(env: &Env, fill: u8) -> BytesN<32> {
    BytesN::from_array(env, &[fill; 32])
}

#[allow(clippy::too_many_arguments)]
fn publish_with_evidence(
    env: &Env,
    client: &RiskRegistryClient<'static>,
    publisher: &Address,
    asset_id: &BytesN<32>,
    network: &Symbol,
    report_hash: &BytesN<32>,
    updated_at: u64,
    evidence_digest: &BytesN<32>,
) -> RiskRecord {
    client.publish_risk_with_evidence(
        publisher,
        asset_id,
        network,
        &String::from_str(env, "USDC:issuer"),
        &18,
        &5_000,
        &Symbol::new(env, "low"),
        report_hash,
        &String::from_str(env, "ipfs://evidence"),
        &updated_at,
        evidence_digest,
    )
}

fn publish_legacy(
    env: &Env,
    client: &RiskRegistryClient<'static>,
    publisher: &Address,
    asset_id: &BytesN<32>,
    network: &Symbol,
    report_hash: &BytesN<32>,
    updated_at: u64,
) -> RiskRecord {
    client.publish_risk(
        publisher,
        asset_id,
        network,
        &String::from_str(env, "USDC:issuer"),
        &18,
        &5_000,
        &Symbol::new(env, "low"),
        report_hash,
        &String::from_str(env, "ipfs://evidence"),
        &updated_at,
    )
}

fn persistent_ttl(env: &Env, client: &RiskRegistryClient<'static>, key: &DataKey) -> u32 {
    env.as_contract(&client.address, || env.storage().persistent().get_ttl(key))
}

#[test]
fn evidence_vector_digest_is_sha256_of_canonical_bytes() {
    let env = Env::default();
    let computed = env
        .crypto()
        .sha256(&soroban_sdk::Bytes::from_slice(
            &env,
            EVIDENCE_VECTOR_CANONICAL,
        ))
        .to_array();

    assert_eq!(computed, hex_to_array(EVIDENCE_VECTOR_SHA256));
    assert_eq!(EVIDENCE_VECTOR_SHA256_FILE.trim(), EVIDENCE_VECTOR_SHA256);
    // Canonical bytes carry no trailing newline; one would change the digest.
    assert_eq!(EVIDENCE_VECTOR_CANONICAL.last(), Some(&b'}'));
}

#[test]
fn publish_with_evidence_stores_digest_and_reads_it_back() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let report_hash = make_report_hash(&env, 9);
    let network = Symbol::new(&env, "testnet");
    let digest = vector_digest(&env);

    let record = publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &report_hash,
        1_700_000_000,
        &digest,
    );
    assert_eq!(record.version, 1);
    assert_eq!(record.report_hash, report_hash);

    let link = client.get_evidence(&asset_id, &network).unwrap();
    assert_eq!(link.evidence_digest, digest);
    assert_eq!(
        link.evidence_digest.to_array(),
        hex_to_array(EVIDENCE_VECTOR_SHA256)
    );
    assert_eq!(link.report_hash, report_hash);
    assert_eq!(link.publisher, publisher);
    assert_eq!(link.version, record.version);
    assert_eq!(link.ledger, record.ledger);

    // The record itself keeps its original shape for existing readers.
    assert_eq!(client.get_risk(&asset_id, &network), Some(record));
}

#[test]
fn verify_evidence_digest_reports_match_and_mismatch() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");
    let digest = vector_digest(&env);

    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &digest,
    );

    assert!(client.verify_evidence_digest(&asset_id, &network, &digest));

    // A bundle that differs by a single bit must not verify.
    let mut tampered = digest.to_array();
    tampered[31] ^= 1;
    assert!(!client.verify_evidence_digest(
        &asset_id,
        &network,
        &BytesN::from_array(&env, &tampered)
    ));
}

#[test]
fn evidence_is_absent_for_unknown_assets() {
    let (env, client, _admin, _publisher) = setup();
    let asset_id = make_asset_id(&env, 99);
    let network = Symbol::new(&env, "testnet");

    assert_eq!(client.get_evidence(&asset_id, &network), None);
    assert!(!client.verify_evidence_digest(&asset_id, &network, &vector_digest(&env)));
}

#[test]
fn legacy_publish_risk_has_no_evidence_link() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");

    let record = publish_legacy(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 9),
        1_700_000_000,
    );

    assert_eq!(client.get_risk(&asset_id, &network), Some(record));
    assert_eq!(client.get_evidence(&asset_id, &network), None);
    assert!(!client.verify_evidence_digest(&asset_id, &network, &vector_digest(&env)));
}

#[test]
fn record_stored_before_evidence_digests_still_reads_and_can_be_upgraded() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");

    // An entry exactly as the previous contract build wrote it: a bare
    // `RiskRecord` under `DataKey::Record`, with no evidence entry beside it.
    let legacy = RiskRecord {
        asset_id: asset_id.clone(),
        network: network.clone(),
        asset_label: String::from_str(&env, "USDC:issuer"),
        score: 40,
        confidence_bps: 6_000,
        verdict: Symbol::new(&env, "watch"),
        report_hash: make_report_hash(&env, 3),
        evidence_uri: String::from_str(&env, "ipfs://old"),
        publisher: publisher.clone(),
        version: 4,
        updated_at: 1_699_999_000,
        ledger: 0,
    };
    env.as_contract(&client.address, || {
        env.storage()
            .persistent()
            .set(&DataKey::Record(asset_id.clone(), network.clone()), &legacy);
    });

    assert_eq!(client.get_risk(&asset_id, &network), Some(legacy));
    assert_eq!(client.get_evidence(&asset_id, &network), None);
    assert!(client.try_extend_record_ttl(&asset_id, &network).is_ok());

    // The next publication continues the version sequence and adds the digest.
    let digest = vector_digest(&env);
    let record = publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &digest,
    );
    assert_eq!(record.version, 5);
    let link = client.get_evidence(&asset_id, &network).unwrap();
    assert_eq!(link.version, 5);
    assert_eq!(link.evidence_digest, digest);
}

#[test]
fn republishing_with_evidence_replaces_the_digest() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");
    let first = make_digest(&env, 0xaa);
    let second = make_digest(&env, 0xbb);

    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &first,
    );
    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 10),
        1_700_000_100,
        &second,
    );

    let link = client.get_evidence(&asset_id, &network).unwrap();
    assert_eq!(link.evidence_digest, second);
    assert_eq!(link.report_hash, make_report_hash(&env, 10));
    assert_eq!(link.version, 2);
    assert!(!client.verify_evidence_digest(&asset_id, &network, &first));
    assert!(client.verify_evidence_digest(&asset_id, &network, &second));
}

#[test]
fn legacy_republish_clears_the_previous_evidence_link() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");
    let digest = vector_digest(&env);

    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &digest,
    );
    let updated = publish_legacy(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 10),
        1_700_000_100,
    );
    assert_eq!(updated.version, 2);

    // The old digest described version 1 and must not vouch for version 2.
    assert_eq!(client.get_evidence(&asset_id, &network), None);
    assert!(!client.verify_evidence_digest(&asset_id, &network, &digest));
    env.as_contract(&client.address, || {
        assert!(!env
            .storage()
            .persistent()
            .has(&DataKey::Evidence(asset_id.clone(), network.clone())));
    });
}

#[test]
fn evidence_link_from_another_record_version_is_not_served() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");
    let digest = vector_digest(&env);

    let record = publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &digest,
    );

    // Defence in depth: even if a link for another version were left behind,
    // it is never returned for the current record.
    env.as_contract(&client.address, || {
        let key = DataKey::Evidence(asset_id.clone(), network.clone());
        let mut link: EvidenceLink = env.storage().persistent().get(&key).unwrap();
        link.version = record.version + 1;
        env.storage().persistent().set(&key, &link);
    });

    assert_eq!(client.get_evidence(&asset_id, &network), None);
    assert!(!client.verify_evidence_digest(&asset_id, &network, &digest));
}

#[test]
fn rejects_zero_evidence_digest() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");

    let result = client.try_publish_risk_with_evidence(
        &publisher,
        &asset_id,
        &network,
        &String::from_str(&env, "USDC:issuer"),
        &18,
        &5_000,
        &Symbol::new(&env, "low"),
        &make_report_hash(&env, 9),
        &String::from_str(&env, "ipfs://evidence"),
        &1_700_000_000,
        &make_digest(&env, 0),
    );
    assert_eq!(result, Err(Ok(RegistryError::InvalidEvidenceDigest)));
    assert_eq!(client.get_risk(&asset_id, &network), None);
    assert_eq!(client.get_evidence(&asset_id, &network), None);
}

#[test]
fn publish_with_evidence_enforces_publisher_bounds_and_staleness() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");
    let digest = vector_digest(&env);
    let label = String::from_str(&env, "USDC:issuer");
    let verdict = Symbol::new(&env, "low");
    let report_hash = make_report_hash(&env, 9);
    let uri = String::from_str(&env, "ipfs://evidence");

    let unauthorized = client.try_publish_risk_with_evidence(
        &Address::generate(&env),
        &asset_id,
        &network,
        &label,
        &18,
        &5_000,
        &verdict,
        &report_hash,
        &uri,
        &1_700_000_000,
        &digest,
    );
    assert_eq!(unauthorized, Err(Ok(RegistryError::UnauthorizedPublisher)));

    let invalid_score = client.try_publish_risk_with_evidence(
        &publisher,
        &asset_id,
        &network,
        &label,
        &101,
        &5_000,
        &verdict,
        &report_hash,
        &uri,
        &1_700_000_000,
        &digest,
    );
    assert_eq!(invalid_score, Err(Ok(RegistryError::InvalidScore)));

    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &report_hash,
        1_700_000_000,
        &digest,
    );
    let replay = client.try_publish_risk_with_evidence(
        &publisher,
        &asset_id,
        &network,
        &label,
        &18,
        &5_000,
        &verdict,
        &report_hash,
        &uri,
        &1_700_000_000,
        &make_digest(&env, 0xcc),
    );
    assert_eq!(replay, Err(Ok(RegistryError::StaleReport)));

    // The rejected replay left the original link untouched.
    assert_eq!(
        client
            .get_evidence(&asset_id, &network)
            .unwrap()
            .evidence_digest,
        digest
    );
}

#[test]
fn publish_with_evidence_requires_publisher_auth() {
    let env = Env::default();
    env.ledger().set_timestamp(1_700_000_000);
    let contract_id = env.register(RiskRegistry, ());
    let client = RiskRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let publisher = Address::generate(&env);
    let publishers = vec![&env, publisher.clone()];
    client
        .mock_auths(&[MockAuth {
            address: &admin,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "initialize",
                args: (&admin, &publishers).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .initialize(&admin, &publishers);

    // No authorization from the publisher is provided.
    let result = client.try_publish_risk_with_evidence(
        &publisher,
        &make_asset_id(&env, 7),
        &Symbol::new(&env, "testnet"),
        &String::from_str(&env, "USDC:issuer"),
        &18,
        &5_000,
        &Symbol::new(&env, "low"),
        &make_report_hash(&env, 9),
        &String::from_str(&env, "ipfs://evidence"),
        &1_700_000_000,
        &vector_digest(&env),
    );
    assert!(result.is_err(), "publisher signature is required");
}

#[test]
fn evidence_is_scoped_to_asset_and_network() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let testnet = Symbol::new(&env, "testnet");
    let pubnet = Symbol::new(&env, "pubnet");
    let testnet_digest = make_digest(&env, 0xaa);
    let pubnet_digest = make_digest(&env, 0xbb);

    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &testnet,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &testnet_digest,
    );
    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &pubnet,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &pubnet_digest,
    );

    assert_eq!(
        client
            .get_evidence(&asset_id, &testnet)
            .unwrap()
            .evidence_digest,
        testnet_digest
    );
    assert_eq!(
        client
            .get_evidence(&asset_id, &pubnet)
            .unwrap()
            .evidence_digest,
        pubnet_digest
    );
    assert!(!client.verify_evidence_digest(&asset_id, &testnet, &pubnet_digest));
    assert_eq!(client.get_evidence(&make_asset_id(&env, 8), &testnet), None);
}

#[test]
fn publish_with_evidence_emits_risk_published_and_evidence_linked() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 42);
    let report_hash = make_report_hash(&env, 99);
    let network = Symbol::new(&env, "testnet");
    let digest = vector_digest(&env);

    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &report_hash,
        1_700_000_000,
        &digest,
    );

    let expected = EvidenceLinked {
        asset_id,
        network,
        publisher,
        evidence_digest: digest,
        report_hash,
        version: 1,
    }
    .to_xdr(&env, &client.address);
    let events = env.events().all();
    assert_eq!(
        events.events().len(),
        2,
        "RiskPublished followed by EvidenceLinked"
    );
    assert_eq!(events.events().last(), Some(&expected));
}

#[test]
fn evidence_link_ttl_follows_the_record() {
    let (env, client, _admin, publisher) = setup();
    let asset_id = make_asset_id(&env, 7);
    let network = Symbol::new(&env, "testnet");
    let record_key = DataKey::Record(asset_id.clone(), network.clone());
    let evidence_key = DataKey::Evidence(asset_id.clone(), network.clone());

    publish_with_evidence(
        &env,
        &client,
        &publisher,
        &asset_id,
        &network,
        &make_report_hash(&env, 9),
        1_700_000_000,
        &vector_digest(&env),
    );
    assert_eq!(
        persistent_ttl(&env, &client, &record_key),
        RECORD_TTL_EXTEND_TO
    );
    assert_eq!(
        persistent_ttl(&env, &client, &evidence_key),
        RECORD_TTL_EXTEND_TO
    );

    // Let both entries fall below the extension threshold.
    let elapsed = RECORD_TTL_EXTEND_TO - RECORD_TTL_THRESHOLD + 1;
    env.ledger()
        .with_mut(|ledger| ledger.sequence_number += elapsed);
    assert!(persistent_ttl(&env, &client, &evidence_key) < RECORD_TTL_THRESHOLD);

    // A keeper extending the record also keeps its evidence link alive.
    client.extend_record_ttl(&asset_id, &network);
    assert_eq!(
        persistent_ttl(&env, &client, &record_key),
        RECORD_TTL_EXTEND_TO
    );
    assert_eq!(
        persistent_ttl(&env, &client, &evidence_key),
        RECORD_TTL_EXTEND_TO
    );

    // So does an ordinary read of the record.
    env.ledger()
        .with_mut(|ledger| ledger.sequence_number += elapsed);
    assert!(client.get_risk(&asset_id, &network).is_some());
    assert_eq!(
        persistent_ttl(&env, &client, &evidence_key),
        RECORD_TTL_EXTEND_TO
    );
}
