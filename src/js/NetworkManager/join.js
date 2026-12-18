import {
    SessionConnector, SessionError, SESSION_ERRORS, JOIN_TIMEOUT_MS as TIMEOUT
} from "./SessionConnector.js";

export const JOIN_TIMEOUT_MS = TIMEOUT;
export const JOIN_ERRORS = SESSION_ERRORS;   // mêmes valeurs qu'avant, plus quelques codes
export const JoinError = SessionError;

let sharedNetwork = null;

export function setNetworkManager(manager) {
    sharedNetwork = manager;
}

export function joinSession(sessionId, network = sharedNetwork) {
    if (!network) {
        return Promise.reject(
            new Error("NetworkManager non défini : appelez setNetworkManager() d'abord."));
    }
    return new SessionConnector(network).join(sessionId);
}