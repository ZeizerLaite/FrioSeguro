#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <OneWire.h>
#include <DallasTemperature.h>

const char* wifi = "NOMBREWIFI";
const char* clave = "CLAVEWIFI";
const char* servidor = "http://192.168.1.139:5000";
const char* token = "TOKENAPI";
const char* dispositivo = "frioseguro01";

const int pinDs = 18;
const int pinPuerta = 27;
const int pinLed = 23;
const bool puertaAbiertaEnHigh = true;

OneWire cable(pinDs);
DallasTemperature ds(&cable);

float tempMin = 2.0;
float tempMax = 8.0;
int puertaMax = 30;
bool puertaAnterior = false;
unsigned long inicioPuerta = 0;
unsigned long ultimaLectura = 0;
unsigned long ultimaConfig = 0;
unsigned long ultimoReintento = 0;

bool leerPuertaAbierta() {
  int estado = digitalRead(pinPuerta);
  return puertaAbiertaEnHigh ? (estado == HIGH) : (estado == LOW);
}

void inicializarDs() {
  pinMode(pinDs, INPUT_PULLUP);
  ds.begin();
  ds.setWaitForConversion(true);
  ds.setResolution(12);
}

void conectarWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(wifi, clave);

  unsigned long inicio = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - inicio < 12000) {
    delay(500);
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi conectado. IP del ESP32: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Sin Wi-Fi. La alarma local seguira funcionando.");
  }
}

void obtenerConfig() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClient cliente;
  HTTPClient http;
  String url = String(servidor) + "/api/configuracion";

  if (!http.begin(cliente, url)) return;
  http.setTimeout(4000);
  http.addHeader("X-API-Key", token);
  int codigo = http.GET();

  if (codigo == 200) {
    JsonDocument datos;
    if (deserializeJson(datos, http.getString()) == DeserializationError::Ok) {
      float nuevaMin = datos["tempMin"] | tempMin;
      float nuevaMax = datos["tempMax"] | tempMax;
      int nuevaPuerta = datos["puertaMax"] | puertaMax;

      if (nuevaMin >= -30 && nuevaMax <= 25 && nuevaMin < nuevaMax) {
        tempMin = nuevaMin;
        tempMax = nuevaMax;
      }
      if (nuevaPuerta >= 5 && nuevaPuerta <= 3600) {
        puertaMax = nuevaPuerta;
      }
    }
  } else {
    Serial.printf("No se pudo leer configuracion: HTTP %d\n", codigo);
  }

  http.end();
}

void registrar() {
  if (ds.getDeviceCount() == 0) {
    inicializarDs();
  }

  ds.requestTemperatures();
  float interior = ds.getTempCByIndex(0);
  int cantidadDs = ds.getDeviceCount();

  bool valido = cantidadDs > 0 &&
                !isnan(interior) &&
                interior != DEVICE_DISCONNECTED_C &&
                interior >= -55.0 &&
                interior <= 125.0 &&
                interior != 85.0;

  int lecturaPinPuerta = digitalRead(pinPuerta);
  bool abierta = puertaAbiertaEnHigh ? (lecturaPinPuerta == HIGH) : (lecturaPinPuerta == LOW);
  unsigned long segundos = abierta ? (millis() - inicioPuerta) / 1000 : 0;

  bool alta = valido && interior > tempMax;
  bool baja = valido && interior < tempMin;
  bool larga = abierta && segundos >= (unsigned long)puertaMax;
  bool alarma = !valido || alta || baja || larga;

  String motivo = "normal";
  if (!valido) motivo = "sensor_sin_lectura";
  else if (alta && larga) motivo = "temperatura_y_puerta";
  else if (baja && larga) motivo = "temperatura_baja_y_puerta";
  else if (alta) motivo = "temperatura_alta";
  else if (baja) motivo = "temperatura_baja";
  else if (larga) motivo = "puerta_abierta";

  digitalWrite(pinLed, alarma ? HIGH : LOW);

  Serial.print("Interior: ");
  if (valido) {
    Serial.printf("%.2f C", interior);
  } else {
    Serial.printf("sin lectura (raw=%.2f, sensores=%d)", interior, cantidadDs);
  }

  Serial.printf(" | Rango: %.1f a %.1f C | Puerta: %s (GPIO%d=%d) | Segundos: %lu | Alarma: %s | Motivo: %s\n",
                tempMin,
                tempMax,
                abierta ? "abierta" : "cerrada",
                pinPuerta,
                lecturaPinPuerta,
                segundos,
                alarma ? "SI" : "NO",
                motivo.c_str());

  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Sin conexion. No se envio esta lectura.");
    return;
  }

  JsonDocument datos;
  datos["dispositivo"] = dispositivo;

  if (valido) datos["tempInterior"] = interior;
  else datos["tempInterior"] = nullptr;

  datos["puertaAbierta"] = abierta;
  datos["segundosPuerta"] = segundos;
  datos["alarma"] = alarma;
  datos["motivo"] = motivo;
  datos["wifiRssi"] = WiFi.RSSI();

  String cuerpo;
  serializeJson(datos, cuerpo);

  WiFiClient cliente;
  HTTPClient http;
  String url = String(servidor) + "/api/lecturas";

  if (!http.begin(cliente, url)) return;

  http.setTimeout(4000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-API-Key", token);

  int codigo = http.POST(cuerpo);
  Serial.printf("Envio a servidor: HTTP %d\n", codigo);
  if (codigo != 201) Serial.println(http.getString());

  http.end();
}

void setup() {
  Serial.begin(115200);
  delay(400);

  pinMode(pinPuerta, INPUT_PULLUP);
  pinMode(pinLed, OUTPUT);
  digitalWrite(pinLed, LOW);

  inicializarDs();
  Serial.printf("DS18B20 detectados al iniciar: %d\n", ds.getDeviceCount());

  puertaAnterior = leerPuertaAbierta();
  if (puertaAnterior) inicioPuerta = millis();

  conectarWifi();
  obtenerConfig();

  delay(1500);
  ultimaLectura = millis() - 5000;
  ultimaConfig = millis();
}

void loop() {
  bool abierta = leerPuertaAbierta();

  if (abierta != puertaAnterior) {
    delay(40);
    abierta = leerPuertaAbierta();
    if (abierta != puertaAnterior) {
      puertaAnterior = abierta;
      inicioPuerta = abierta ? millis() : 0;
      Serial.printf(">>> Cambio en puerta: %s (GPIO%d=%d)\n",
                    abierta ? "ABIERTA" : "CERRADA",
                    pinPuerta,
                    digitalRead(pinPuerta));
    }
  }

  if (WiFi.status() != WL_CONNECTED &&
      millis() - ultimoReintento >= 10000) {
    ultimoReintento = millis();
    WiFi.reconnect();
  }

  if (millis() - ultimaConfig >= 30000) {
    ultimaConfig = millis();
    obtenerConfig();
  }

  if (millis() - ultimaLectura >= 5000) {
    ultimaLectura = millis();
    registrar();
  }

  delay(30);
}