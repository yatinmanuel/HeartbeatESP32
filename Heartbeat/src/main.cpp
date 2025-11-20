#include <Arduino.h>

// Pulse Sensor Configuration
const int PULSE_INPUT = 15;          // GPIO 15 (D15) - Analog input pin for SEN-11574
const int PULSE_BLINK = 2;           // GPIO 2 - Built-in LED (blinks with heartbeat)
const int ADC_MAX = 4095;            // ESP32 ADC maximum value (12-bit)

// Signal processing constants
const int THRESHOLD = 2200;
const int MIN_SIGNAL_AMPLITUDE = 50; // Minimum signal variation for valid heartbeat
const int QSAMPLE_RATE = 2;
#define SENSOR_CONTACT_TIMEOUT 2500    // Timeout for sensor contact loss detection (ms)
#define SERIAL_UPDATE_INTERVAL 100    // Send JSON data every 100ms via Serial

// Variables for signal processing
int Signal;                          // Current sensor reading
int N;                               // Sample counter
int Threshold = THRESHOLD;           // Dynamic threshold

// Variables for BPM calculation
unsigned long lastBeatTime = 0;      // Time of last detected beat
unsigned long IBI = 600;             // Interbeat Interval (time between beats in ms)
bool Pulse = false;                  // True when pulse wave is high
bool QS = false;                     // Becomes true when arduino finds a beat

// Variables for peak detection
int peak = 0;                        // Peak value
int trough = 0;                      // Trough value
int thresh = 0;                      // Calculated threshold
int amp = 0;                         // Signal amplitude
bool firstBeat = true;               // First beat flag
bool secondBeat = false;             // Second beat flag

// BPM calculation buffer
const int RATE_SIZE = 4;
int Rate[RATE_SIZE];                 // Array to hold last four IBI values
unsigned long sampleCounter = 0;     // Used to determine pulse timing
unsigned long lastBeatCounter = 0;   // Used to find IBI
int P = 512;                         // Peak
int T = 512;                         // Trough
bool first = true;                   // First sample flag
unsigned long lastTime = 0;          // Last sample time

// Global Variables for Serial Output
int currentBPM = 0;
unsigned long currentIBI = 0;
bool sensorContactDetected = false;
unsigned long lastValidHeartbeat = 0;
unsigned long lastSerialUpdate = 0;

void setup() {
  Serial.begin(115200);
  while (!Serial) {
    ; // Wait for serial port to connect
  }
  
  Serial.println("ESP32 Heartbeat Monitor");
  Serial.println("Sensor: GPIO 15 (D15)");
  Serial.println("Data: JSON via Serial");
  Serial.println("");
  
  // Configure GPIO pins
  pinMode(PULSE_INPUT, INPUT);
  pinMode(PULSE_BLINK, OUTPUT);
  
  // Initialize arrays
  for (int i = 0; i < RATE_SIZE; i++) {
    Rate[i] = 0;
  }
  
  P = 2048;
  T = 2048;
  thresh = THRESHOLD;
  
  Serial.println("✓ Sensor initialized!");
  Serial.println("");
  Serial.println("Place your finger gently on the sensor...");
  Serial.println("(Apply gentle pressure - do not press firmly)");
  Serial.println("");
  Serial.println("Waiting for heartbeat detection...");
  Serial.println("JSON data will be streamed via Serial");
  Serial.println("");
  
  lastTime = millis();
}

void sendJSONData() {
  // Send JSON data via Serial
  Serial.print("{\"bpm\":");
  Serial.print(currentBPM);
  Serial.print(",\"ibi\":");
  Serial.print(currentIBI);
  Serial.print(",\"sensorContact\":");
  Serial.print(sensorContactDetected ? "true" : "false");
  Serial.print(",\"timestamp\":");
  Serial.print(millis());
  Serial.println("}");
}

void loop() {
  Signal = analogRead(PULSE_INPUT);
  
  // Reject invalid signals
  if (Signal >= 4080 || Signal <= 20) {
    delay(QSAMPLE_RATE);
    return;
  }
  
  N = sampleCounter - lastBeatCounter;
  
  if (Signal < thresh && N > (IBI / 5) * 3) {
    if (Signal < T) {
      T = Signal;                    // T is the trough
    }
  }
  
  if (Signal > thresh && Signal > P) {
    P = Signal;                      // P is the peak
  }
  
  // Look for heartbeat (rising edge detection)
  if (N > 250) {                     // Avoid high frequency noise
    if ((Signal > thresh) && (Pulse == false) && (N > (IBI / 5) * 3)) {
      Pulse = true;                  // Set the pulse flag when we think there is a pulse
      digitalWrite(PULSE_BLINK, HIGH);
      IBI = sampleCounter - lastBeatCounter;
      lastBeatCounter = sampleCounter;
      
      // Second beat
      if (secondBeat) {
        secondBeat = false;
        for (int i = 0; i <= RATE_SIZE - 1; i++) {
          Rate[i] = IBI;
        }
      }
      
      // First beat
      if (firstBeat) {
        firstBeat = false;
        secondBeat = true;
        delay(QSAMPLE_RATE);
        return;
      }
      
      // Calculate running average of the last 4 IBI values
      word runningTotal = 0;
      for (int i = 0; i <= RATE_SIZE - 2; i++) {
        Rate[i] = Rate[i + 1];
        runningTotal += Rate[i];
      }
      Rate[RATE_SIZE - 1] = IBI;
      runningTotal += Rate[RATE_SIZE - 1];
      runningTotal /= RATE_SIZE;
      IBI = runningTotal;
      
      // Validate IBI and calculate BPM
      if ((IBI < 6000) && (IBI > 300)) {
        int BPM = 60000 / IBI;
        
        // Validate BPM range (72-129 BPM as specified)
        if ((BPM >= 72) && (BPM <= 129)) {
          QS = true;                 // Set Quantified Self flag
          
          // Update sensor contact state
          if (!sensorContactDetected) {
            sensorContactDetected = true;
            Serial.println("Sensor contact restored");
          }
          lastValidHeartbeat = millis();
          
          // Store values for Serial output
          currentBPM = BPM;
          currentIBI = IBI;
          
          // Output heartbeat detection
          Serial.print("♥ A HeartBeat Happened! ");
          Serial.print("BPM: ");
          Serial.print(BPM);
          Serial.print(" | IBI: ");
          Serial.print(IBI);
          Serial.print("ms | Signal: ");
          Serial.println(Signal);
        }
      }
    }
  }
  
  // Falling edge detection
  if (Signal < thresh && Pulse == true) {
    digitalWrite(PULSE_BLINK, LOW);
    Pulse = false;
    amp = P - T;
    thresh = amp / 2 + T;            // Set thresh at 50% of amplitude
    P = thresh;
    T = thresh;
  }
  
  // Handle case when no heartbeat detected for too long
  if (N > 2500) {
    thresh = THRESHOLD;              // Reset threshold
    P = 2048;
    T = 2048;
    lastBeatCounter = sampleCounter;
    firstBeat = true;
    secondBeat = false;
  }
  
  // Check for sensor contact loss
  if ((millis() - lastValidHeartbeat > SENSOR_CONTACT_TIMEOUT) && sensorContactDetected) {
    sensorContactDetected = false;
    currentBPM = 0;
    currentIBI = 0;
    Serial.println("Sensor contact lost");
  }
  
  // Send JSON data via Serial at regular intervals
  if (millis() - lastSerialUpdate >= SERIAL_UPDATE_INTERVAL) {
    lastSerialUpdate = millis();
    sendJSONData();
  }
  
  sampleCounter += QSAMPLE_RATE;
  delay(QSAMPLE_RATE);
}
