export type Settings = {
  capture: "system" | "tun";
  routing: "rule" | "global";
  ignoreSystem: boolean;
  missingRule: boolean;
  dnsFailure: boolean;
  websocketFailure: boolean;
  directReachable: boolean;
};
export type RequestKind = "chat" | "remote";
export const initialSettings: Settings = {
  capture: "system", routing: "rule", ignoreSystem: true, missingRule: false,
  dnsFailure: false, websocketFailure: false, directReachable: false,
};

// A deterministic teaching model, never a measurement of the visitor's network.
// Both example endpoints need a proxy unless directReachable is explicitly enabled.
export function simulate(settings: Settings, kind: RequestKind) {
  const remote = kind === "remote";
  const captured = settings.capture === "tun" || !remote || !settings.ignoreSystem;
  const route = !captured || (settings.routing === "rule" && remote && settings.missingRule)
    ? "DIRECT" : "PROXY";
  const reason = !captured ? "未进入代理内核，直接连接"
    : settings.routing === "global" ? "已接管 → 全局选择 PROXY"
    : remote && settings.missingRule ? "远程域名规则遗漏 → 兜底 DIRECT"
    : "命中域名规则 → PROXY";
  const failure = settings.dnsFailure ? "dns"
    : route === "DIRECT" && !settings.directReachable ? "connect"
    : remote && settings.websocketFailure ? "websocket" : null;
  return { captured, route, reason, failure, remote } as const;
}
export type Simulation = ReturnType<typeof simulate>;
export const stages = ["准备", "接管", "选路", "DNS", "建连", "传输", "结果"];

export function statusAt(result: Simulation, step: number) {
  if (step === 0) return "等待发送";
  if (step === 1) return result.captured ? "进入代理内核" : "绕过系统代理";
  if (step === 2) return result.reason;
  if (step === 3) return result.failure === "dns" ? "DNS 无响应，等待超时" : "DNS 已返回示例 IP";
  if (result.failure === "dns") return "DNS 解析超时 · 尚未建连";
  if (result.failure === "connect") return step < 6 ? "连接无响应，等待超时" : "连接超时 · DIRECT 不可达";
  if (step === 4) return result.remote ? "TCP / TLS → WebSocket 握手" : "TCP / TLS → HTTPS 请求";
  if (result.failure === "websocket") return step < 6 ? "已握手，心跳响应丢失" : "心跳超时 · 长连接中断";
  if (step === 5) return result.remote ? "连接保持，心跳往返" : "回复持续返回";
  return result.remote ? "远程通道保持连接" : "聊天回复完成";
}
