export const PROTOCOL_VERSION = 1 as const;

export type ClientMessage =
  | { type: "ping"; sentAt: number }
  | { type: "move-intent"; direction: { x: number; y: number; z: number } };

export type ServerMessage =
  | { type: "welcome"; protocolVersion: typeof PROTOCOL_VERSION; sessionId: string }
  | { type: "pong"; sentAt: number; serverTime: number };

export function isProtocolCompatible(version: number): boolean {
  return version === PROTOCOL_VERSION;
}
