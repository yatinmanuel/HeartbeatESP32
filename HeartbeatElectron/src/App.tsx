import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Scrollbar } from '@/components/ui/scrollbar';
import { Wifi, WifiOff, Heart, ChevronDown, ChevronUp } from 'lucide-react';

interface Measurement {
  bpm: number;
  ibi: number | null;
  sensorContact: boolean;
  timestamp: number;
}

interface LogEntry {
  message: string;
  level: string;
  timestamp: number;
}

// Types are now in types/electron.d.ts

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [deviceName, setDeviceName] = useState('No device connected');
  const [portPath, setPortPath] = useState<string | null>(null);
  const [availablePorts, setAvailablePorts] = useState<SerialPort[]>([]);
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLogCollapsed, setIsLogCollapsed] = useState(true);

  useEffect(() => {
    if (!window.electronAPI) {
      console.error('window.electronAPI is not available');
      setLogs((prev) => [{ message: 'Electron API not available', level: 'error', timestamp: Date.now() }, ...prev].slice(0, 50));
      return;
    }

    console.log('Setting up serial event listener...');

    const unsubscribe = window.electronAPI.onSerialEvent((event) => {
      const { type, payload } = event;

      switch (type) {
        case 'log':
          setLogs((prev) => [{ ...payload }, ...prev].slice(0, 50));
          break;
        case 'status':
          setIsConnected(payload.connected || false);
          setIsConnecting(payload.isConnecting || false);
          if (payload.deviceName) {
            setDeviceName(payload.deviceName);
          }
          if (payload.portPath) {
            setPortPath(payload.portPath);
          }
          break;
        case 'measurement':
          setMeasurement(payload);
          break;
      }
    });

    const loadPortsOnMount = async () => {
      await new Promise(resolve => setTimeout(resolve, 500));
      console.log('Loading ports on mount...');
      await loadAvailablePorts();
    };
    loadPortsOnMount();

    return unsubscribe;
  }, []);

  const loadAvailablePorts = async () => {
    if (!window.electronAPI) {
      console.error('electronAPI not available');
      return;
    }
    try {
      console.log('Loading available ports...');
      const ports = await window.electronAPI.listPorts();
      console.log('Ports received:', ports);
      setAvailablePorts(ports || []);
      if (ports && ports.length > 0) {
        console.log(`Found ${ports.length} port(s):`, ports.map(p => p.path).join(', '));
      } else {
        console.log('No ports found');
      }
    } catch (error) {
      console.error('Failed to load ports:', error);
      setLogs((prev) => [{ message: `Error loading ports: ${error}`, level: 'error', timestamp: Date.now() }, ...prev].slice(0, 50));
    }
  };

  const handleConnect = async () => {
    try {
      setIsConnecting(true);
      // Refresh ports before connecting
      await loadAvailablePorts();
      await window.electronAPI.connect(portPath);
    } catch (error: any) {
      console.error('Connection failed:', error);
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await window.electronAPI.disconnect({ manual: true });
    } catch (error: any) {
      console.error('Disconnect failed:', error);
    }
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-foreground font-mono uppercase tracking-wider">Heartbeat Monitor</h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={isConnected ? 'success' : 'destructive'} className="font-mono uppercase tracking-wider">
              {isConnected ? (
                <>
                  <Wifi className="w-3 h-3 mr-1" />
                  Connected
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 mr-1" />
                  Disconnected
                </>
              )}
            </Badge>
            {portPath && (
              <Badge variant="outline" className="text-xs font-mono uppercase tracking-wider">
                {portPath}
              </Badge>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* BPM Card */}
          <Card 
            className={`lg:col-span-2 ${measurement && measurement.bpm > 0 && measurement.sensorContact ? 'heartbeat-pulse' : ''}`}
            style={measurement && measurement.bpm > 0 && measurement.ibi 
              ? { 
                  '--heartbeat-duration': `${(measurement.ibi / 1000)}s` 
                } as React.CSSProperties
              : undefined
            }
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-mono uppercase tracking-wider">
                <Heart className={`w-5 h-5 ${measurement && measurement.bpm > 0 && measurement.sensorContact ? 'text-primary animate-pulse' : 'text-primary'}`} />
                Heart Rate
              </CardTitle>
              <CardDescription className="font-mono uppercase tracking-wider text-xs">Real-time heartbeat monitoring</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center space-y-4">
                <div className="text-8xl font-bold text-primary font-mono uppercase tracking-wider">
                  {measurement?.bpm || '--'}
                </div>
                <div className="text-2xl text-muted-foreground font-mono uppercase tracking-wider">BPM</div>
                <div className="grid grid-cols-2 gap-4 mt-8">
                  <div>
                    <div className="text-sm text-muted-foreground font-mono uppercase tracking-wider">IBI</div>
                    <div className="text-lg font-semibold font-mono">
                      {measurement?.ibi ? `${measurement.ibi} ms` : '--'}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground font-mono uppercase tracking-wider">Contact</div>
                    <div className="text-lg font-semibold font-mono uppercase">
                      {measurement?.sensorContact ? 'Yes' : 'No'}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Controls Card */}
          <Card>
            <CardHeader>
              <CardTitle className="font-mono uppercase tracking-wider">Device Controls</CardTitle>
              <CardDescription className="font-mono uppercase tracking-wider text-xs">{deviceName}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium font-mono uppercase tracking-wider">Available Ports:</label>
                  <Button
                    onClick={loadAvailablePorts}
                    variant="ghost"
                    size="sm"
                    disabled={isConnecting}
                    className="font-mono uppercase tracking-wider"
                  >
                    Refresh
                  </Button>
                </div>
                {availablePorts.length > 0 ? (
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {availablePorts.map((port) => (
                      <div
                        key={port.path}
                        className={`text-xs p-2 rounded border cursor-pointer transition-colors ${
                          portPath === port.path
                            ? 'bg-primary/20 border-primary'
                            : 'bg-muted/50 border-border hover:bg-muted'
                        }`}
                        onClick={() => {
                          setPortPath(port.path);
                          console.log('Selected port:', port.path);
                        }}
                      >
                        <div className="font-mono font-semibold uppercase tracking-wider">{port.path}</div>
                        {port.manufacturer && (
                          <div className="text-muted-foreground text-xs">
                            {port.manufacturer}
                          </div>
                        )}
                        {port.vendorId && (
                          <div className="text-muted-foreground text-xs">
                            VID: {port.vendorId}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground p-4 border border-dashed rounded text-center font-mono uppercase tracking-wider">
                    No serial ports found
                    <br />
                    <span className="text-xs">Make sure your ESP32 is connected via USB</span>
                  </div>
                )}
              </div>
              <Button
                onClick={handleConnect}
                disabled={isConnected || isConnecting}
                className="w-full font-mono uppercase tracking-wider"
              >
                {isConnecting ? 'Connecting...' : 'Connect'}
              </Button>
              <Button
                onClick={handleDisconnect}
                disabled={!isConnected}
                variant="destructive"
                className="w-full font-mono uppercase tracking-wider"
              >
                Disconnect
              </Button>
              {measurement && (
                <div className="text-sm text-muted-foreground pt-4 border-t font-mono uppercase tracking-wider">
                  Last update: {new Date(measurement.timestamp).toLocaleTimeString()}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Logs Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="font-mono uppercase tracking-wider">Event Log</CardTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsLogCollapsed(!isLogCollapsed)}
                className="h-8 w-8"
              >
                {isLogCollapsed ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronUp className="h-4 w-4" />
                )}
              </Button>
            </div>
            <CardDescription className="font-mono uppercase tracking-wider text-xs">Connection and data events</CardDescription>
          </CardHeader>
          {!isLogCollapsed && (
            <CardContent>
              <Scrollbar className="max-h-64">
                <div className="space-y-2 pr-2">
                  {logs.length === 0 ? (
                    <p className="text-sm text-muted-foreground font-mono uppercase tracking-wider">No logs yet</p>
                  ) : (
                    logs.map((log, index) => (
                      <div
                        key={index}
                        className="text-sm p-2 rounded bg-muted/50 font-mono"
                      >
                        <span className={`text-xs font-mono uppercase tracking-wider ${
                          log.level === 'error' ? 'text-destructive' :
                          log.level === 'warn' ? 'text-yellow-500' :
                          'text-muted-foreground'
                        }`}>
                          [{log.level.toUpperCase()}]
                        </span>{' '}
                        {log.message}
                      </div>
                    ))
                  )}
                </div>
              </Scrollbar>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}

export default App;

