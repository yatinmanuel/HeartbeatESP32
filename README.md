# Heartbeat Monitor

Real-time heart rate monitoring system using ESP32 and Electron desktop application.

## Overview

This project consists of two main components:
- **ESP32 Firmware** (`Heartbeat/`) - Reads pulse sensor data and streams via Serial
- **Electron Desktop App** (`HeartbeatElectron/`) - Receives and displays heart rate data

## Hardware Requirements

- ESP32 development board
- SEN-11574 Pulse Sensor
- USB cable for ESP32 connection

## Software Requirements

- PlatformIO (for ESP32 firmware)
- Node.js 18+ (for Electron app)
- npm or bun

## Installation

### ESP32 Firmware

```bash
cd Heartbeat
# Open in PlatformIO and build/upload
```

### Electron Application

```bash
cd HeartbeatElectron
npm install
```

## Usage

1. Flash the ESP32 firmware using PlatformIO
2. Connect ESP32 to computer via USB
3. Run the Electron app:
   ```bash
   cd HeartbeatElectron
   npm run dev
   ```
4. Click "Connect to ESP32" in the application
5. Place finger on pulse sensor

## Project Structure

```
HB/
├── Heartbeat/              # ESP32 firmware
│   ├── src/
│   │   └── main.cpp       # Main firmware code
│   └── platformio.ini     # PlatformIO configuration
│
└── HeartbeatElectron/      # Desktop application
    ├── electron/           # Electron main process
    ├── src/               # React application
    └── package.json        # Dependencies
```

## Features

- Real-time BPM display
- Inter-Beat Interval (IBI) monitoring
- Sensor contact detection
- Serial port auto-detection
- Visual heartbeat pulse animation
- Collapsible event log

## Authors

- Yatin Manuel
- Jason Yi
- Domenico Ella
- Akhilan Ashok
- Samir Khatibi

## License

MIT

