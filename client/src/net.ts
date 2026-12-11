import { io, type Socket } from "socket.io-client";

let s: Socket | null = null;
export const socket = (): Socket => (s ??= io());
