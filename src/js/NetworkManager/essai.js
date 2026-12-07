import { Peer } from "peerjs";

// Create a peer
const peer = new Peer();

peer.on("open", (id) => {
  console.log("My peer ID:", id);
});

// Connect to a remote peer
const conn = peer.connect("remote-peer-id");

conn.on("open", () => {
  conn.send("Hello, peer! 👋");
});

// Receive data
peer.on("connection", (conn) => {
  conn.on("data", (data) => {
    console.log("Received:", data);
  });
});