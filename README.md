# Protocol Explorer

An interactive way to learn how the internet works. Pick one of twenty-one
protocols, drag the 3D network to change the viewing angle, and play a simulated
exchange one packet at a time. Select a step under **How it works** to read its
explanation, or select a packet to inspect its contents and route.

Drag horizontally to orbit through 360° or vertically to tilt the camera.
Hold **Shift** while dragging to pan. The rotation buttons move in 45° steps.
Select any device or its name to pause playback, zoom in and see its role
in this protocol. You can rotate the close-up and use the arrows to compare
devices. Press **Esc** to return to the network or **Reset camera** to
restore the original framing.

**Follow packet** rides along with the exchange: the camera tracks the packet
hop by hop and a caption names what each device does with it as it arrives.
Leave it off — or turn it off mid-flight — to watch the whole topology at once.
It starts off for anyone whose system asks for reduced motion.

Three views share one playback position: the 3D **Network**, a **Sequence**
diagram of the conversation, and a **Stack** view that draws the headers each
endpoint wraps around the payload. The expand button hides the surrounding
panels while keeping playback controls available.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run build && npm start    # production
npm run typecheck             # tsc --noEmit
```

Deploys to Vercel with no configuration — it is a stock Next.js App Router
project with no server-side dependencies, no database and no environment
variables.

## What is in it

| Category | Protocols |
| --- | --- |
| Application | HTTP, DNS, WebSocket, QUIC/HTTP3, SMTP, IMAP, FTP, WebRTC |
| Core | TCP, UDP, IP, ARP, DHCP, ICMP, BGP, NTP |
| Security | HTTPS, TLS 1.3, SSH, DNS over HTTPS, WireGuard |

Each one carries a topology, four or five conceptual steps, and a hand-written
packet trace in the style of a protocol analyser. The rail filters by category
and the header filters by OSI layer; `Ctrl` `K` searches the whole catalogue.

## How it is put together

```
src/
  data/
    types.ts            Protocol, Packet, TopologyNode and friends
    topology.ts         Shared device presets and the nodes()/links() helpers
    deviceRoles.ts      Each device's role in the selected protocol
    protocols/          The catalogue, split by category
    index.ts            Merged list, category counts, OSI layer helpers
  lib/
    usePlayback.ts      The animation clock
    packetKinds.ts      Packet colour families and time formatting
    routing.ts          Shortest paths and hop-by-hop packet motion
    packetTour.ts       Per-hop stops and captions for Follow packet
    iso.ts              Projection of the floor and fallback graphics
    networkLayout.ts    Responsive placement of devices and labels
    useNetworkCamera.ts Orbit, pan, zoom and focus transitions
    deviceModels.ts     Three.js hardware models
    networkScene.ts     WebGL rendering and pointer picking
  components/
    Header, ProtocolRail, NetworkDiagram, DeviceInspector, PacketGuide,
    SequenceDiagram, StackDiagram, CapturePanel, Player, DetailPanel,
    CommandPalette, IsoGlyph, Icons
  app/
    globals.css         The whole design system, as CSS custom properties
```

The diagrams and playback controls share five design choices.

**Playback is one number.** `usePlayback` tracks a single float in `[0, n]`. The
integer part counts the packets that have landed. The fraction tracks the
packet in flight. The capture table, diagrams and lesson checkmarks all read
from that value.

**Packet colour means one thing everywhere.** A packet's `kind` picks a CSS
custom property, used identically by the legend, the cube crossing the network
map, the sequence arrow and the row badge in the table.

**Packets follow the wires.** The network map runs a breadth-first search over
the drawn links. For instance, a packet from the browser to the DNS resolver
travels through the router.

**A hop is a stop, not a frame.** `buildTours` turns each packet's route into
an ordered list of devices with a caption apiece — sending, forwarding,
receiving or lost. Following a packet lengthens that packet's slice of the
clock to fit its stops, so the same position still indexes the same packet in
every view.

**Devices share a camera.** Three.js renders solid devices and moving packets
in WebGL 2. The SVG floor, links and upright HTML labels use the same
orthographic projection. The camera stays above the floor and can circle
the network continuously. Browsers without WebGL 2 use SVG device icons
with the same controls and role descriptions.

## Adding a protocol

Append an object to the right file in `src/data/protocols/`. The sidebar,
category counts, OSI layer filter and search palette derive from the catalogue.
Add explanations keyed by protocol and node ID in `src/data/deviceRoles.ts`.
Until a description is supplied, the inspector uses the device's first exchange
when available.

```ts
{
  id: "mqtt",
  name: "MQTT",
  fullName: "Message Queuing Telemetry Transport",
  tagline: "Publish and subscribe for small devices",
  intro: "Devices send messages to a broker that forwards them to subscribers.",
  category: "application",
  layer: 7,
  layerName: "Application (Layer 7)",
  port: "1883, 8883 with TLS",
  transport: "TCP",
  format: "Two byte fixed header plus payload",
  rfc: "OASIS MQTT 5.0",
  description: "…",
  nodes: nodes("client", ["app", { label: "Broker" }]),
  links: links("client-app"),
  steps: [{ title: "Connect", summary: "…", detail: "…" }],
  packets: [
    { t: 0, from: "client", to: "app", protocol: "MQTT",
      info: "Connect Command", size: "54 B",
      kind: "request", step: 0, label: "CONNECT" },
  ],
}
```

`nodes()` pulls shared presets from `topology.ts`. The second tuple element
overrides any field. The network map fits common layouts to the viewport and
uses the preset coordinates for other arrangements.
`links("a-b", "b-c~")` builds the link list, where a trailing `~` means dashed.
`step` indexes into `steps`, and packets must be ordered by `t`.
A packet's optional `actions` pair overrides the captions shown at the start
and end of its guided route; intermediate hops are described from the device
and the protocol.

## Keyboard

| Key | Action |
| --- | --- |
| `Ctrl` `K` | Search protocols |
| `Space` | Play or pause |
| `→` / `←` | Step forward or back one packet |
| `R` | Reset the capture |
| `V` | Cycle through 3D Network, Sequence and Stack |
| `Shift` + drag | Pan the network |
| `?` | Show the shortcut list |
| `Esc` | Close the open panel, leave a device close-up, stop following a packet or exit focus mode |

## A note on the data

The captures are written to teach rather than to be replayed. Timings are
realistic but illustrative, routine acknowledgements are trimmed, and addresses
use the documentation ranges reserved by RFC 5737 (`192.0.2.0/24`,
`198.51.100.0/24`, `203.0.113.0/24`). Header fields, port numbers, status codes
and message sequences follow the actual specifications.
