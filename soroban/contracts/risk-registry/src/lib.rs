#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, BytesN, Env,
    String, Symbol, Vec,
};

// ─── TTL Configuration ──────────────────────────────────────────────
const INSTANCE_TTL_THRESHOLD: u32 = 30 * 24 * 60 * 60 / 5; // 30d
const INSTANCE_TTL_EXTEND_TO: u32 = 120 * 24 * 60 * 60 / 5; // 120d
const RECORD_TTL_THRESHOLD: u32 = 60 * 24 * 60 * 60 / 5; // 60d
const RECORD_TTL_EXTEND_TO: u32 = 365 * 24 * 60 * 60 / 5; // 365d
const PUBLISHER_TTL_THRESHOLD: u32 = 60 * 24 * 60 * 60 / 5; // 60d
const PUBLISHER_TTL_EXTEND_TO: u32 = 365 * 24 * 60 * 60 / 5; // 365d

// ─── Bounds ────────────────────────────────────────────────────────
const MAX_FUTURE_SECONDS: u64 = 300; // 5 min into future
const MAX_STALE_SECONDS: u64 = 30 * 24 * 60 * 60; // 30 days max age
const MAX_ASSET_LABEL_BYTES: u32 = 64;
const MAX_EVIDENCE_URI_BYTES: u32 = 512;
const MAX_SCORE: u32 = 100;
const MAX_CONFIDENCE_BPS: u32 = 10_000; // 100.00%

// Interface version. 2 adds evidence digests (`publish_risk_with_evidence`,
// `get_evidence`, `verify_evidence_digest`). Deployments upgraded in place keep
// their stored version until the admin calls `set_contract_version(2)`.
const CONTRACT_VERSION: u32 = 2;

// ─── Data Keys ─────────────────────────────────────────────────────
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Admin,
    Initialized,
    Version,
    Governance,
    Publisher(Address),
    Record(BytesN<32>, Symbol),
    /// Evidence link for the record under the same `(asset_id, network)`.
    /// Stored beside `Record` so entries written before evidence digests
    /// existed keep decoding as `RiskRecord` unchanged.
    Evidence(BytesN<32>, Symbol),
}

// ─── Risk Record ────────────────────────────────────────────────────
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RiskRecord {
    pub asset_id: BytesN<32>,
    pub network: Symbol,
    pub asset_label: String,
    pub score: u32,
    pub confidence_bps: u32,
    pub verdict: Symbol,
    pub report_hash: BytesN<32>,
    pub evidence_uri: String,
    pub publisher: Address,
    pub version: u32,
    pub updated_at: u64,
    pub ledger: u32,
}

// ─── Evidence Link ──────────────────────────────────────────────────
/// Binds a publication to the evidence bundle it was derived from.
///
/// `evidence_digest` is the SHA-256 of the canonical evidence bundle bytes
/// (see `docs/features/registry-evidence.md`). `version` is the `RiskRecord`
/// version the digest was published with; a link is only served while it
/// matches the current record version.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EvidenceLink {
    pub evidence_digest: BytesN<32>,
    pub report_hash: BytesN<32>,
    pub publisher: Address,
    pub version: u32,
    pub ledger: u32,
}

// ─── Events (stable, indexed) ──────────────────────────────────────
#[contractevent]
pub struct RegistryInitialized {
    #[topic]
    pub admin: Address,
    pub version: u32,
}

#[contractevent]
pub struct PublisherAuthorizationChanged {
    #[topic]
    pub publisher: Address,
    pub authorized: bool,
}

#[contractevent]
pub struct ContractVersionChanged {
    #[topic]
    pub old_version: u32,
    #[topic]
    pub new_version: u32,
}

#[contractevent]
pub struct GovernanceUpdated {
    #[topic]
    pub old_governance: Address,
    #[topic]
    pub new_governance: Address,
}

#[contractevent]
pub struct RiskPublished {
    #[topic]
    pub asset_id: BytesN<32>,
    #[topic]
    pub network: Symbol,
    #[topic]
    pub publisher: Address,
    pub score: u32,
    pub confidence_bps: u32,
    pub verdict: Symbol,
    pub report_hash: BytesN<32>,
    pub version: u32,
    pub updated_at: u64,
}

/// Emitted after `RiskPublished` when a publication carries an evidence digest.
/// `RiskPublished` keeps its original shape so existing indexers are unaffected.
#[contractevent]
pub struct EvidenceLinked {
    #[topic]
    pub asset_id: BytesN<32>,
    #[topic]
    pub network: Symbol,
    #[topic]
    pub publisher: Address,
    pub evidence_digest: BytesN<32>,
    pub report_hash: BytesN<32>,
    pub version: u32,
}

// ─── Errors ─────────────────────────────────────────────────────────
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum RegistryError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    UnauthorizedPublisher = 3,
    InvalidScore = 4,
    FutureTimestamp = 5,
    StaleReport = 6,
    InvalidConfidence = 7,
    InvalidAssetLabel = 8,
    InvalidEvidenceUri = 9,
    StaleTimestamp = 10,
    InvalidVersion = 11,
    InvalidEvidenceDigest = 12,
}

// ─── Contract ───────────────────────────────────────────────────────
#[contract]
pub struct RiskRegistry;

// ─── TTL Helpers ────────────────────────────────────────────────────
fn bump_instance_ttl(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND_TO);
}

fn bump_publisher_ttl(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, PUBLISHER_TTL_THRESHOLD, PUBLISHER_TTL_EXTEND_TO);
}

fn bump_record_ttl(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, RECORD_TTL_THRESHOLD, RECORD_TTL_EXTEND_TO);
}

/// Keeps the evidence link alive for as long as the record it belongs to.
fn bump_evidence_ttl_if_present(env: &Env, key: &DataKey) {
    if env.storage().persistent().has(key) {
        bump_record_ttl(env, key);
    }
}

fn require_initialized(env: &Env) -> Result<(), RegistryError> {
    if env.storage().instance().has(&DataKey::Initialized) {
        bump_instance_ttl(env);
        Ok(())
    } else {
        Err(RegistryError::NotInitialized)
    }
}

// ─── Bounds Validation ──────────────────────────────────────────────
fn validate_bounds(
    score: u32,
    confidence_bps: u32,
    asset_label: &String,
    evidence_uri: &String,
    updated_at: u64,
    ledger_timestamp: u64,
) -> Result<(), RegistryError> {
    if score > MAX_SCORE {
        return Err(RegistryError::InvalidScore);
    }
    if confidence_bps > MAX_CONFIDENCE_BPS {
        return Err(RegistryError::InvalidConfidence);
    }
    if asset_label.len() > MAX_ASSET_LABEL_BYTES {
        return Err(RegistryError::InvalidAssetLabel);
    }
    if evidence_uri.len() > MAX_EVIDENCE_URI_BYTES {
        return Err(RegistryError::InvalidEvidenceUri);
    }
    if updated_at > ledger_timestamp.saturating_add(MAX_FUTURE_SECONDS) {
        return Err(RegistryError::FutureTimestamp);
    }
    if updated_at < ledger_timestamp.saturating_sub(MAX_STALE_SECONDS) {
        return Err(RegistryError::StaleTimestamp);
    }
    Ok(())
}

// ─── Publication ────────────────────────────────────────────────────
#[allow(clippy::too_many_arguments)]
fn publish_record(
    env: &Env,
    publisher: Address,
    asset_id: BytesN<32>,
    network: Symbol,
    asset_label: String,
    score: u32,
    confidence_bps: u32,
    verdict: Symbol,
    report_hash: BytesN<32>,
    evidence_uri: String,
    updated_at: u64,
    evidence_digest: Option<BytesN<32>>,
) -> Result<RiskRecord, RegistryError> {
    require_initialized(env)?;
    publisher.require_auth();

    // Auth check
    if !RiskRegistry::is_publisher(env.clone(), publisher.clone()) {
        return Err(RegistryError::UnauthorizedPublisher);
    }

    // Bounds validation
    validate_bounds(
        score,
        confidence_bps,
        &asset_label,
        &evidence_uri,
        updated_at,
        env.ledger().timestamp(),
    )?;

    // SHA-256 never yields the all-zero digest; it is only ever a placeholder.
    if let Some(digest) = &evidence_digest {
        if digest.to_array() == [0u8; 32] {
            return Err(RegistryError::InvalidEvidenceDigest);
        }
    }

    // Compute version and check staleness
    let key = DataKey::Record(asset_id.clone(), network.clone());
    let version =
        if let Some(existing) = env.storage().persistent().get::<DataKey, RiskRecord>(&key) {
            if updated_at <= existing.updated_at {
                return Err(RegistryError::StaleReport);
            }
            existing.version.saturating_add(1)
        } else {
            1
        };

    let record = RiskRecord {
        asset_id: asset_id.clone(),
        network: network.clone(),
        asset_label,
        score,
        confidence_bps,
        verdict: verdict.clone(),
        report_hash: report_hash.clone(),
        evidence_uri,
        publisher: publisher.clone(),
        version,
        updated_at,
        ledger: env.ledger().sequence(),
    };

    env.storage().persistent().set(&key, &record);
    bump_record_ttl(env, &key);

    RiskPublished {
        asset_id: asset_id.clone(),
        network: network.clone(),
        publisher: publisher.clone(),
        score,
        confidence_bps,
        verdict,
        report_hash: report_hash.clone(),
        version,
        updated_at,
    }
    .publish(env);

    let evidence_key = DataKey::Evidence(asset_id.clone(), network.clone());
    match evidence_digest {
        Some(evidence_digest) => {
            let link = EvidenceLink {
                evidence_digest: evidence_digest.clone(),
                report_hash: report_hash.clone(),
                publisher: publisher.clone(),
                version,
                ledger: env.ledger().sequence(),
            };
            env.storage().persistent().set(&evidence_key, &link);
            bump_record_ttl(env, &evidence_key);

            EvidenceLinked {
                asset_id,
                network,
                publisher,
                evidence_digest,
                report_hash,
                version,
            }
            .publish(env);
        }
        None => {
            // A digest from an earlier version must not vouch for this one.
            env.storage().persistent().remove(&evidence_key);
        }
    }

    Ok(record)
}

/// Returns the evidence link only when it belongs to the current record
/// version, extending the TTL of both entries on a hit.
fn current_evidence_link(
    env: &Env,
    asset_id: &BytesN<32>,
    network: &Symbol,
) -> Option<EvidenceLink> {
    let record_key = DataKey::Record(asset_id.clone(), network.clone());
    let evidence_key = DataKey::Evidence(asset_id.clone(), network.clone());
    let record: RiskRecord = env.storage().persistent().get(&record_key)?;
    let link: EvidenceLink = env.storage().persistent().get(&evidence_key)?;
    if link.version != record.version {
        return None;
    }
    bump_record_ttl(env, &record_key);
    bump_record_ttl(env, &evidence_key);
    Some(link)
}

// ─── Contract Implementation ────────────────────────────────────────
#[contractimpl]
impl RiskRegistry {
    /// Initialize the contract with an admin and initial set of publishers.
    /// Publish RegistryInitialized event with contract version.
    pub fn initialize(
        env: Env,
        admin: Address,
        publishers: Vec<Address>,
    ) -> Result<(), RegistryError> {
        if env.storage().instance().has(&DataKey::Initialized) {
            return Err(RegistryError::AlreadyInitialized);
        }

        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Initialized, &true);
        env.storage()
            .instance()
            .set(&DataKey::Version, &CONTRACT_VERSION);

        for publisher in publishers.iter() {
            let key = DataKey::Publisher(publisher.clone());
            env.storage().persistent().set(&key, &true);
            bump_publisher_ttl(&env, &key);
        }

        bump_instance_ttl(&env);
        RegistryInitialized {
            admin,
            version: CONTRACT_VERSION,
        }
        .publish(&env);
        Ok(())
    }

    /// Authorize or revoke a publisher. Only callable by admin.
    pub fn set_publisher(
        env: Env,
        publisher: Address,
        authorized: bool,
    ) -> Result<(), RegistryError> {
        require_initialized(&env)?;
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();
        let key = DataKey::Publisher(publisher.clone());

        if authorized {
            env.storage().persistent().set(&key, &true);
            bump_publisher_ttl(&env, &key);
        } else {
            env.storage().persistent().remove(&key);
        }

        PublisherAuthorizationChanged {
            publisher,
            authorized,
        }
        .publish(&env);
        Ok(())
    }

    /// Publish or update a risk record for an asset on a specific network.
    /// Enforces all bounds, validates publisher, checks staleness.
    /// Returns the newly-created RiskRecord.
    ///
    /// This entrypoint carries no evidence digest. It is kept so existing
    /// callers continue to work; any evidence link left by an earlier version
    /// of the record is removed, because it does not describe the new version.
    /// Use `publish_risk_with_evidence` to bind the evidence bundle.
    #[allow(clippy::too_many_arguments)]
    pub fn publish_risk(
        env: Env,
        publisher: Address,
        asset_id: BytesN<32>,
        network: Symbol,
        asset_label: String,
        score: u32,
        confidence_bps: u32,
        verdict: Symbol,
        report_hash: BytesN<32>,
        evidence_uri: String,
        updated_at: u64,
    ) -> Result<RiskRecord, RegistryError> {
        publish_record(
            &env,
            publisher,
            asset_id,
            network,
            asset_label,
            score,
            confidence_bps,
            verdict,
            report_hash,
            evidence_uri,
            updated_at,
            None,
        )
    }

    /// Publish or update a risk record together with the SHA-256 digest of the
    /// evidence bundle the result was derived from.
    ///
    /// Applies exactly the same authorization, bounds and staleness rules as
    /// `publish_risk`, and additionally rejects the all-zero digest. The digest
    /// is stored as an `EvidenceLink` and emitted in `EvidenceLinked`.
    #[allow(clippy::too_many_arguments)]
    pub fn publish_risk_with_evidence(
        env: Env,
        publisher: Address,
        asset_id: BytesN<32>,
        network: Symbol,
        asset_label: String,
        score: u32,
        confidence_bps: u32,
        verdict: Symbol,
        report_hash: BytesN<32>,
        evidence_uri: String,
        updated_at: u64,
        evidence_digest: BytesN<32>,
    ) -> Result<RiskRecord, RegistryError> {
        publish_record(
            &env,
            publisher,
            asset_id,
            network,
            asset_label,
            score,
            confidence_bps,
            verdict,
            report_hash,
            evidence_uri,
            updated_at,
            Some(evidence_digest),
        )
    }

    /// Read the evidence link for the current version of a record.
    ///
    /// Returns `None` when there is no record, when the record was published
    /// before evidence digests existed, or when its current version was
    /// published through `publish_risk` (no digest).
    pub fn get_evidence(env: Env, asset_id: BytesN<32>, network: Symbol) -> Option<EvidenceLink> {
        let link = current_evidence_link(&env, &asset_id, &network);
        bump_instance_ttl(&env);
        link
    }

    /// Check a locally recomputed evidence digest against the on-chain one.
    ///
    /// Returns `false` both when the digests differ and when the current
    /// record version has no evidence link; use `get_evidence` to tell the
    /// two apart.
    pub fn verify_evidence_digest(
        env: Env,
        asset_id: BytesN<32>,
        network: Symbol,
        evidence_digest: BytesN<32>,
    ) -> bool {
        let matches = match current_evidence_link(&env, &asset_id, &network) {
            Some(link) => link.evidence_digest == evidence_digest,
            None => false,
        };
        bump_instance_ttl(&env);
        matches
    }

    /// Read a risk record by asset_id and network.
    /// Extends TTL on hit to keep active records alive.
    pub fn get_risk(env: Env, asset_id: BytesN<32>, network: Symbol) -> Option<RiskRecord> {
        let key = DataKey::Record(asset_id.clone(), network.clone());
        let value = env.storage().persistent().get(&key);
        if value.is_some() {
            bump_record_ttl(&env, &key);
            bump_evidence_ttl_if_present(&env, &DataKey::Evidence(asset_id, network));
        }
        bump_instance_ttl(&env);
        value
    }

    /// Check whether an address is an authorized publisher.
    pub fn is_publisher(env: Env, publisher: Address) -> bool {
        let key = DataKey::Publisher(publisher);
        let auth = env.storage().persistent().get(&key).unwrap_or(false);
        if auth {
            bump_publisher_ttl(&env, &key);
        }
        bump_instance_ttl(&env);
        auth
    }

    /// Return the admin address.
    pub fn admin(env: Env) -> Result<Address, RegistryError> {
        require_initialized(&env)?;
        Ok(env.storage().instance().get(&DataKey::Admin).unwrap())
    }

    /// Return the contract version.
    pub fn contract_version(env: Env) -> Result<u32, RegistryError> {
        require_initialized(&env)?;
        Ok(env.storage().instance().get(&DataKey::Version).unwrap())
    }

    /// Upgrade: set a new contract version. Only callable by admin.
    /// Requires new_version to be greater than current version.
    /// Emits ContractVersionChanged event for on-chain tracking.
    pub fn set_contract_version(env: Env, new_version: u32) -> Result<(), RegistryError> {
        require_initialized(&env)?;
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();
        let old_version: u32 = env.storage().instance().get(&DataKey::Version).unwrap();
        if new_version <= old_version {
            return Err(RegistryError::InvalidVersion);
        }
        env.storage()
            .instance()
            .set(&DataKey::Version, &new_version);
        ContractVersionChanged {
            old_version,
            new_version,
        }
        .publish(&env);
        Ok(())
    }

    /// Extend TTL for a specific risk record and its evidence link, if any.
    /// Useful for off-chain keepers to maintain active records.
    pub fn extend_record_ttl(
        env: Env,
        asset_id: BytesN<32>,
        network: Symbol,
    ) -> Result<(), RegistryError> {
        require_initialized(&env)?;
        let key = DataKey::Record(asset_id.clone(), network.clone());
        if env.storage().persistent().has(&key) {
            bump_record_ttl(&env, &key);
            bump_evidence_ttl_if_present(&env, &DataKey::Evidence(asset_id, network));
            Ok(())
        } else {
            Err(RegistryError::NotInitialized)
        }
    }

    /// Set governance contract for timelocked privileged changes.
    pub fn set_governance(env: Env, governance: Address) -> Result<(), RegistryError> {
        require_initialized(&env)?;
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();
        let old: Option<Address> = env.storage().instance().get(&DataKey::Governance);
        env.storage()
            .instance()
            .set(&DataKey::Governance, &governance);
        let old_governance = old.unwrap_or(governance.clone());
        GovernanceUpdated {
            old_governance,
            new_governance: governance,
        }
        .publish(&env);
        bump_instance_ttl(&env);
        Ok(())
    }

    pub fn governance(env: Env) -> Option<Address> {
        env.storage().instance().get(&DataKey::Governance)
    }
}

#[cfg(test)]
mod test;
