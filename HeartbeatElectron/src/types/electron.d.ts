export interface ElectronAPI {
  version: string;
  ping: () => Promise<string>;
  listPorts: () => Promise<SerialPort[]>;
  connect: (portPath?: string | null) => Promise<boolean>;
  disconnect: (options?: { manual?: boolean }) => Promise<boolean>;
  onSerialEvent: (callback: (event: { type: string; payload: any }) => void) => () => void;
}

export interface SerialPort {
  path: string;
  manufacturer?: string;
  vendorId?: string;
  productId?: string;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

