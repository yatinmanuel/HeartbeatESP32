const { contextBridge, ipcRenderer } = require('electron');

console.log('Preload script loaded');

// Verify IPC is available
if (!ipcRenderer) {
  console.error('ipcRenderer is not available in preload');
}

try {
  contextBridge.exposeInMainWorld('electronAPI', {
    version: process.versions.electron,
    ping: () => {
      console.log('Preload: ping called');
      return ipcRenderer.invoke('heartbeat:ping');
    },
    listPorts: () => {
      console.log('Preload: listPorts called');
      return ipcRenderer.invoke('serial:listPorts');
    },
    connect: (portPath = null) => {
      console.log('Preload: connect called with portPath:', portPath);
      return ipcRenderer.invoke('serial:connect', portPath);
    },
    disconnect: (options = { manual: true }) => {
      console.log('Preload: disconnect called');
      return ipcRenderer.invoke('serial:disconnect', options);
    },
    onSerialEvent: (callback) => {
      if (typeof callback !== 'function') {
        console.warn('Preload: onSerialEvent called with non-function');
        return () => {};
      }
      console.log('Preload: onSerialEvent callback registered');
      const handler = (_event, payload) => {
        console.log('Preload: Received serial event:', payload);
        callback(payload);
      };
      ipcRenderer.on('serial:event', handler);
      return () => {
        console.log('Preload: Removing serial event listener');
        ipcRenderer.removeListener('serial:event', handler);
      };
    },
  });
  console.log('Preload: electronAPI exposed successfully');
} catch (error) {
  console.error('Preload: Error exposing electronAPI:', error);
}
