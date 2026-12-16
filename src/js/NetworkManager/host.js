import NetworkManager from "./NetworkManager.js";
import { SessionConnector } from "./SessionConnector.js";

// Instance partagée (export historique)
export const network = new NetworkManager();

const connector = new SessionConnector(network);

export let isHost = false;

export async function hostSession(sessionId) {
    const id = await connector.host(sessionId);
    isHost = connector.isHost;
    return id;
}