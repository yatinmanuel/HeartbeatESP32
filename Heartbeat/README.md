# Heartbeat Monitor - ESP32 Firmware

ESP32 firmware for reading pulse sensor data and streaming via Serial.

## Hardware Setup

- Pulse sensor connected to GPIO 15 (D15)
- Built-in LED on GPIO 2

## Building and Uploading

Use PlatformIO to build and upload:

```bash
pio run -t upload
```

## Serial Output

Firmware outputs JSON data via Serial at 115200 baud:

```json
{"bpm":72,"ibi":833,"sensorContact":true,"timestamp":12345}
```

## Authors

- Yatin Manuel
- Jason Yi
- Domenico Ella
- Akhilan Ashok
- Samir Khatibi

