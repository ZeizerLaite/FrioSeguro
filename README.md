# FríoSeguro

**Monitoreo de refrigeración.**

Supervisa en tiempo real la temperatura interior y el estado de la puerta de refrigeradores o congeladores, activando una alarma física local y registrando lecturas y alertas en una aplicación web.

- **Hardware:** ESP32 DevKit V1, Sonda impermeable DS18B20, Sensor magnético MC-38, Buzzer
- **Software:** Arduino (C++), Python (Flask), MySQL, HTML5 / CSS3 / JavaScript

---

## Características principales

- **Doble límite térmico:** Configura temperatura mínima y máxima para evitar tanto pérdida de frío como congelamiento.
- **Detección de puerta abierta:** Cuenta los segundos de apertura y alerta si supera el tiempo configurado.
- **Alarma local autónoma:** Si el Wi-Fi se desconecta, el ESP32 sigue midiendo cada 5 segundos y enciende el LED rojo sin depender de internet.
- **Sincronización remota:** Los límites modificados desde la web se actualizan automáticamente en el ESP32 cada 30 segundos.

---

## Guía de instalación

### 1. Base de datos (MySQL)
Ejecuta el archivo `database/frioseguro.sql` en MySQL / DBeaver para crear la base `frioseguro` y el usuario de la API.

### 2. Servidor web y API (Flask)
Instala las dependencias y ejecuta el servidor en tu computadora:

```bash
pip install flask pymysql
python backend/servidor.py
```

El servidor quedará en el puerto `5000`.

### 3. Firmware del ESP32
- Abre `firmware/frioseguro.ino` en Arduino IDE.
- Instala las librerías: `ArduinoJson`, `OneWire` y `DallasTemperature`.
- Edita las credenciales al inicio del archivo (`wifi`, `clave`, la IP de tu PC en `servidor` y `token`).

---

## Documentación y evidencias

- **Booklet del proyecto:** `docs/Booklet.md`
- **Presentación final:** `docs/Presentacion.pptx`
- **Conexiones en protoboard:** `hardware/conexiones.md`
- **Video de presentación:**