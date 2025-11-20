const EventEmitter = require('events');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

class SerialManager extends EventEmitter {
  constructor() {
    super();
    this.isConnected = false;
    this.port = null;
    this.parser = null;
    this.currentPortPath = null;
  }

  emitLog(message, level = 'info') {
    this.emit('log', { message, level, timestamp: Date.now() });
  }

  emitStatus(payload) {
    this.emit('status', payload);
  }

  async listPorts() {
    try {
      console.log('SerialManager: Listing ports...');
      const ports = await SerialPort.list();
      console.log('SerialManager: Found ports:', ports);
      this.emitLog(`Found ${ports.length} serial port(s)`, 'info');
      if (ports.length > 0) {
        ports.forEach((port) => {
          this.emitLog(
            `Port: ${port.path} (${port.manufacturer || 'Unknown manufacturer'})`,
            'info'
          );
        });
      }
      return ports;
    } catch (error) {
      console.error('SerialManager: Error listing ports:', error);
      this.emitLog(`Error listing ports: ${error.message}`, 'error');
      return [];
    }
  }

  async connect(portPath = null) {
    if (this.isConnected && this.port) {
      this.emitLog('Already connected', 'warn');
      return;
    }

    this.emitStatus({ isConnecting: true, connected: false });

    try {
      if (!portPath) {
        const ports = await this.listPorts();
        this.emitLog(`Found ${ports.length} serial port(s)`, 'info');
        
        if (ports.length > 0) {
          ports.forEach((port) => {
            this.emitLog(
              `Available port: ${port.path} (Manufacturer: ${port.manufacturer || 'Unknown'}, Vendor ID: ${port.vendorId || 'N/A'})`,
              'info'
            );
          });
        }

        const esp32Port = ports.find(
          (port) =>
            port.manufacturer?.toLowerCase().includes('silicon') ||
            port.manufacturer?.toLowerCase().includes('ch340') ||
            port.manufacturer?.toLowerCase().includes('cp210') ||
            port.path.toLowerCase().includes('usb') ||
            port.path.toLowerCase().includes('com')
        );

        if (esp32Port) {
          portPath = esp32Port.path;
          this.emitLog(`Auto-detected ESP32 on ${portPath}`, 'info');
        } else if (ports.length > 0) {
          portPath = ports[0].path;
          this.emitLog(`Using first available port: ${portPath}`, 'info');
        } else {
          throw new Error('No serial ports found. Make sure your ESP32 is connected via USB.');
        }
      }

      this.currentPortPath = portPath;
      this.emitLog(`Connecting to serial port: ${portPath}`, 'info');

      this.port = new SerialPort({
        path: portPath,
        baudRate: 115200,
        autoOpen: false,
      });

      this.parser = this.port.pipe(new ReadlineParser({ delimiter: '\n' }));

      this.parser.on('data', (data) => {
        this.handleSerialData(data.toString().trim());
      });

      this.port.on('open', () => {
        this.isConnected = true;
        this.emitLog(`✓ Connected to ${portPath}`, 'info');
        this.emitStatus({
          connected: true,
          isConnecting: false,
          deviceName: 'ESP32 Heartbeat Monitor',
          portPath: portPath,
        });
      });

      this.port.on('error', (error) => {
        this.emitLog(`Serial port error: ${error.message}`, 'error');
        this.handleDisconnect();
      });

      this.port.on('close', () => {
        this.emitLog('Serial port closed', 'warn');
        this.handleDisconnect();
      });

      this.port.open((error) => {
        if (error) {
          this.emitLog(`Failed to open port: ${error.message}`, 'error');
          this.handleDisconnect();
        }
      });
    } catch (error) {
      this.emitLog(`Connection error: ${error.message}`, 'error');
      this.handleDisconnect();
    }
  }

  handleSerialData(data) {
    if (!data || data.length === 0) {
      return;
    }

    if (!data.startsWith('{')) {
      if (data.includes('HeartBeat') || data.includes('Sensor contact')) {
        this.emitLog(data, 'info');
      }
      return;
    }

    try {
      const json = JSON.parse(data);

      if (typeof json.bpm === 'number' && typeof json.ibi === 'number') {
        this.emit('measurement', {
          bpm: json.bpm || 0,
          ibi: json.ibi || null,
          sensorContact: json.sensorContact || false,
          timestamp: json.timestamp || Date.now(),
        });
      } else {
        this.emitLog(`Invalid JSON structure: ${data}`, 'warn');
      }
    } catch (error) {
      this.emitLog(`Failed to parse JSON: ${data}`, 'warn');
    }
  }

  handleDisconnect() {
    if (this.isConnected) {
      this.emitLog('Disconnected from serial port', 'warn');
    }
    this.isConnected = false;
    this.emitStatus({ connected: false, isConnecting: false });

    if (this.parser) {
      this.parser.destroy();
      this.parser = null;
    }
    if (this.port && this.port.isOpen) {
      this.port.close();
    }
    this.port = null;
    this.currentPortPath = null;
  }

  async disconnect(manual = false) {
    if (this.port && this.port.isOpen) {
      this.port.close((error) => {
        if (error) {
          this.emitLog(`Error closing port: ${error.message}`, 'error');
        }
      });
    }
    this.handleDisconnect();
    if (manual) {
      this.emitLog('Manually disconnected from serial port', 'info');
    }
  }
}

module.exports = SerialManager;

