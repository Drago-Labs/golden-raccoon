export {
  RESEARCH_STATES,
  RESEARCH_STATES_WITH_EMPTY,
  ResearchError,
  defineResearchError,
  isResearchError,
  available,
  unavailable,
  type ResearchState,
  type ResearchStateWithEmpty,
  type ProviderState,
} from "./errors";

export { clampList, batchKeys, maxItemsFromPages } from "./limits";

export {
  coverageMessage,
  buildCoverageNotice,
  buildCoverageNoticeWithEmpty,
  type CoverageState,
  type CoverageStateWithEmpty,
  type CoverageNotice,
  type CoverageNoticeWithEmpty,
  type CoverageMessages,
} from "./coverage";

export {
  nextCursor,
  resolvePageCursor,
  type CursorAdvance,
  type PageCursorResolution,
} from "./pagination";

export { isValidContractId } from "./contractId";

export {
  nextEventCursor,
  resolveEventCursor,
  type EventCursorAdvance,
  type EventPageCursorResolution,
} from "./events";

export {
  normalizeFunctionSpecs,
  type SpecParam,
  type ContractFunctionSpec,
} from "./spec";

export {
  toHexQuantity,
  encodeAddressArg,
  encodeUint256Arg,
  decodeAddress,
  decodeUint,
} from "./evmAbi";

export {
  EvmRpcError,
  defineEvmRpcError,
  createJsonRpcRequester,
  ethCallOrNull,
  ethBlockNumber,
  ethBlockHash,
  EvmFeatureError,
  defineEvmFeatureError,
  type EvmRpcErrorKind,
  type EvmRpcErrorConstructor,
  type JsonRpcRequester,
} from "./evmRpc";
