import {
  Activity, ArrowLeftRight, ArrowRightLeft, Cable, Clock,
  FileUp, Globe, Inbox, KeyRound, LockKeyhole, Mail, Network, Route,
  Router, Send, Server, Shield, ShieldCheck, Terminal, Video,
  Waypoints, Zap, type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  http: Globe, dns: Network, websocket: ArrowLeftRight, quic: Zap, smtp: Mail, imap: Inbox,
  ftp: FileUp, webrtc: Video, tcp: ArrowRightLeft, udp: Send, ip: Waypoints, arp: Cable,
  dhcp: Router, icmp: Activity, bgp: Route, ntp: Clock, https: LockKeyhole, tls: ShieldCheck,
  ssh: Terminal, doh: Shield, wireguard: KeyRound,
};

export function ProtocolIcon({ id }: { id: string }) {
  const Icon = icons[id] ?? Server;
  return <Icon size={17} />;
}

export function BrandMark() {
  return (
    <svg viewBox="0 0 36 38" width="34" height="36" aria-hidden="true">
      <path fill="currentColor" d="M18 1 34 10 18 19 2 10Z" />
      <path fill="currentColor" opacity=".85" d="M2 13 16.6 21.3V37L2 28.6Z" />
      <path fill="currentColor" opacity=".55" d="M34 13 19.4 21.3V37L34 28.6Z" />
      <path fill="var(--panel)" d="M10 10 18 5.6 26 10 18 14.4Z" />
      <path fill="var(--panel)" d="M2 19.2 10.8 24.3V28L2 23ZM34 19.2 25.2 24.3V28L34 23Z" />
    </svg>
  );
}
