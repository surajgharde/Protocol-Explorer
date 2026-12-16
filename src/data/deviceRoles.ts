import type { Protocol, TopologyNode } from "./types";

/** The same preset often has a different job in another trace. Keys are
 * protocol IDs and node IDs, not the displayed label or hardware type. */
const roles: Record<string, Record<string, string>> = {
  http: {
    client: "Your browser looks up the site, opens a TCP connection and sends GET /. It then requests the stylesheet and script needed to display the page.",
    router: "The browser sends traffic for destinations outside its local network here. The router forwards the DNS lookup to the resolver and the HTTP exchange to the web server.",
    resolver: "The browser asks for the address of www.example.com. This resolver returns 203.0.113.10 so the browser knows where to open its TCP connection.",
    web: "This server listens on TCP port 80. It answers GET / with a 200 OK response containing HTML, then serves the CSS and JavaScript in separate responses.",
    internet: "This cloud represents the networks between the local router and the remote services. The map condenses those intermediate hops into the links to the resolver and web server.",
  },
  dns: {
    client: "After a cache miss, the client sends one recursive question for www.example.com. It waits for the resolver to find the final address.",
    router: "This gateway carries the client's question to 8.8.8.8 and forwards the DNS answer back to the client on the local network.",
    resolver: "The resolver follows referrals from the root and .com servers, asks the authoritative server for the address, then caches the result and replies to the client.",
    root: "The resolver starts here. The root server points it to the name servers responsible for .com, the last part of www.example.com.",
    tld: "This server manages delegations under .com. It tells the resolver which authoritative name servers to ask about example.com.",
    authoritative: "This server holds the DNS records for example.com. It supplies the A record for www.example.com, giving the resolver the final IPv4 address.",
  },
  websocket: {
    client: "The browser requests an HTTP upgrade. Once the server accepts, the browser can send text frames, answer pings and receive messages at any time.",
    router: "The router forwards both directions of the long-lived TCP connection, including the initial HTTP upgrade and the later WebSocket frames.",
    web: "A 101 Switching Protocols reply accepts the upgrade. The server can now push messages, send pings and close the connection with a close frame.",
  },
  quic: {
    client: "The client starts a secure QUIC connection, requests the page on stream 0 and checks whether a new network path works using PATH_CHALLENGE.",
    router: "This router forwards UDP datagrams carrying the QUIC handshake and HTTP/3 streams. The endpoints keep track of the streams and validate path changes.",
    web: "The HTTP/3 server completes the secure handshake and serves HTML, a script and a stylesheet on independent streams over one QUIC connection.",
  },
  smtp: {
    client: "The sending mail client introduces itself with EHLO, requests encryption, supplies the sender and recipient, then submits the message with DATA.",
    router: "The router carries the SMTP conversation over TCP. It continues forwarding the same connection after the mail client and server switch to TLS.",
    mail: "This server advertises its capabilities, accepts the envelope and message, then replies 250 to confirm it has queued the mail for delivery.",
  },
  imap: {
    client: "The mail app selects the inbox, fetches message headers and a body, then enters IDLE so it can hear about new messages.",
    router: "This router forwards the mailbox connection in both directions. The server can use that same open connection to notify the client about incoming mail.",
    mail: "This server keeps the mailbox and its state. It answers SELECT and FETCH commands and sends an update when a new message arrives during IDLE.",
  },
  ftp: {
    client: "The client signs in over the control connection, requests passive mode and connects to the advertised data port to retrieve the file.",
    router: "The router carries two TCP connections. One carries FTP commands and replies, and the other carries the file on the server's chosen data port.",
    file: "This server accepts FTP commands and offers port 50000 for the passive transfer. It sends the requested file and confirms completion with a 226 reply.",
  },
  webrtc: {
    client: "This browser offers a media session, discovers possible network paths and checks which one works. It then establishes encryption and sends audio to its peer.",
    router: "The local gateway connects the browser to the signalling service and the other peer. Its address translation is why the browser checks its public address using STUN.",
    app: "The signalling service passes session descriptions and connection candidates between the browsers. The media in this trace travels directly between the peers.",
    gateway: "STUN reports the address and port seen from outside the local network. TURN can relay media if a direct path fails. The peers find a direct path in this example.",
    peer: "The other browser answers the connectivity check, completes the secure handshake and exchanges media and reception reports with the first browser.",
  },
  tcp: {
    client: "The client opens the connection with SYN, sends numbered bytes and acknowledges incoming data. It reports gaps and starts the close with FIN.",
    web: "The server acknowledges the connection and incoming bytes. It sends its own numbered segments and retransmits missing data to keep the byte stream in order.",
  },
  udp: {
    client: "The game sends each input as its own datagram. When input 3 is lost, the client can send input 4 without waiting for a retransmission.",
    app: "This game server processes the input datagrams it receives and sends state updates back. The sequence numbers let the game spot gaps in arriving inputs.",
  },
  ip: {
    client: "The client addresses an IP packet to the web server and hands it to its gateway. It reassembles the fragments of the returning response.",
    router: "The first hop translates the client's private address for the outbound connection, reduces the time to live and forwards the packet to the next network.",
    transit: "This intermediate router reads the destination IP address, chooses a next hop toward the hosting network and reduces the packet's time to live.",
    hosting: "The hosting router forwards the packet onto the server's network. It also carries the returning response fragments toward the transit network.",
    web: "The destination server receives the request after several hops. The response in this example returns in fragments that the client must put back together.",
  },
  arp: {
    client: "The client knows its gateway's IP address but needs a hardware address to send a local frame. It broadcasts an ARP question and caches the reply.",
    switch: "The switch floods the broadcast question to other ports. Once it knows where the client is connected, it forwards the gateway's reply directly to it.",
    router: "This gateway owns 192.168.1.1. It answers the ARP request with its MAC address so the client can address Ethernet frames to it.",
    file: "The storage device receives the broadcast like every other device on this local network. The requested IP belongs to the gateway, so the storage device stays silent.",
  },
  dhcp: {
    client: "The client broadcasts DISCOVER before it has an address. It requests the offered address, checks for conflicts and later renews its lease.",
    switch: "The switch distributes the client's discovery broadcast on the local network and carries the offer, request and acknowledgment between client and server.",
    router: "The gateway also runs the DHCP service. It offers 192.168.1.10, confirms the lease and supplies network settings so the client can communicate.",
  },
  icmp: {
    client: "This host measures round-trip time with an echo request. It then sends probes with increasing TTL values to discover the routers along the path.",
    router: "The first probe reaches this gateway with a TTL of one. The gateway drops the expired packet and returns ICMP Time Exceeded, identifying the first hop.",
    transit: "The second probe expires here. The transit router sends Time Exceeded to identify hop two and forwards probes that still have time to live.",
    web: "The target answers the ping with an echo reply. When a UDP probe reaches a closed port, its Port Unreachable response tells the client the probe reached the destination.",
  },
  bgp: {
    client: "This client relies on the routes chosen by its internet provider. The provider's routers exchange BGP messages on its behalf.",
    isp: "The provider's router opens a BGP session with the transit network and learns a route to the server's prefix. When that route is withdrawn, it selects another path.",
    transit: "This peer advertises a route to 203.0.113.0/24 through the hosting network. When the path disappears, it sends a withdrawal to the provider.",
    hosting: "This router connects the server's network, AS 64511, to other networks. Its network is the origin of the prefix in the advertised path.",
    web: "This server lives in the advertised 203.0.113.0/24 network. The route updates determine how other networks reach it while the server keeps the same address.",
  },
  ntp: {
    client: "The client compares timestamps from several exchanges to estimate delay and clock offset. It keeps polling to stay synchronized.",
    router: "This gateway forwards the time requests and replies. Time spent moving through the network contributes to the delay the client measures.",
    resolver: "This stratum 2 server timestamps the arrival and departure of each time request. The client combines these values with its own send and receive times.",
    root: "The GPS-backed stratum 1 source supplies time to the stratum 2 server. The client in this example queries the downstream server.",
  },
  https: {
    client: "The browser resolves the name, opens TCP and verifies the server's certificate during TLS setup. It then sends its HTTP request inside the encrypted connection.",
    router: "This gateway forwards the DNS lookup and the connection to port 443. After TLS setup, it can route the packets while the HTTP request and response stay encrypted.",
    resolver: "The resolver supplies the IP address for www.example.com before the browser can contact the HTTPS server. The browser still uses the hostname to verify the certificate.",
    web: "The server presents its certificate during the TLS handshake and answers the browser's HTTP request over the encrypted connection.",
    internet: "The cloud represents the intermediate networks that carry traffic beyond the gateway. TLS protects the HTTP exchange as it crosses these networks.",
  },
  tls: {
    client: "The client proposes parameters in ClientHello, verifies the server certificate and confirms the handshake before exchanging protected application data.",
    router: "The router forwards the handshake and encrypted TLS records between the two endpoints. Only the endpoints use the negotiated session keys.",
    web: "The server chooses handshake parameters, proves its identity and sends a session ticket that the client can use to resume a later connection.",
  },
  ssh: {
    client: "The SSH client checks the host key, authenticates the user and opens a shell channel. Keystrokes travel over the encrypted connection.",
    router: "This gateway forwards the TCP connection carrying SSH. After the key exchange, the commands and terminal output travel in encrypted packets.",
    app: "The SSH server identifies itself with its host key, checks the user's authentication and supplies a remote shell over a channel in the connection.",
  },
  doh: {
    client: "The browser opens an HTTPS connection to the resolver and posts a DNS query. It uses the returned address to connect to the website separately.",
    router: "The router forwards both HTTPS connections. Encryption hides the DNS query from it, though the site's address is visible when the browser connects to the site.",
    resolver: "The resolver accepts the DNS message at /dns-query and returns the answer in an HTTPS response. The encrypted lookup ends here.",
    web: "This is the destination found by the lookup. The browser starts a separate connection to this server after receiving its address from the DoH resolver.",
  },
  wireguard: {
    client: "The client starts a WireGuard handshake and sends packets for the internal server inside encrypted UDP messages addressed to the VPN gateway.",
    router: "This router forwards the outer UDP packets toward the VPN gateway. The internal destination and payload are inside the encrypted tunnel.",
    gateway: "The VPN gateway authenticates the client, decrypts the tunnel traffic and forwards the inner packets to the internal server. It encrypts replies for the return trip.",
    app: "The internal server receives the request from the gateway after tunnel processing. Its reply returns to the gateway for encryption and delivery to the client.",
  },
};

export function deviceRole(protocol: Protocol, node: TopologyNode): string {
  const role = roles[protocol.id]?.[node.id];
  if (role) return role;
  const first = protocol.packets.find((p) => p.from === node.id || p.to === node.id);
  if (!first) return `This device is part of the network that carries the ${protocol.name} exchange.`;
  const peer = first.from === node.id ? first.to : first.from;
  const label = protocol.nodes.find((n) => n.id === peer)?.label ?? peer;
  return `In the ${protocol.name} exchange, this device ${first.from === node.id ? "sends" : "receives"} “${first.label}” ${first.from === node.id ? "to" : "from"} ${label}.`;
}