# FríoSeguro
### Monitoreo de Refrigeración

**Repositorio en GitHub:** https://github.com/ZeizerLaite/FrioSeguro

---

## 1. Introducción y propósito

En negocios de alimentos como cafeterías, carnicerías y restaurantes, las fallas de refrigeración suelen detectarse demasiado tarde, una puerta abierta, una falla en el refrigerador o un termostato descalibrado que congela productos pueden provocar pérdidas económicas.

**FríoSeguro** es un sistema IoT accesible, confiable y fácil de usar diseñado para vigilar de forma continua la temperatura interior y el cierre de la puerta de refrigeradores, combina una alarma física local con una aplicación web clara y personalizable.

---

## 2. Arquitectura del sistema

El sistema se divide en cuatro capas:

1. **Sensores:** Una sonda impermeable **DS18B20** mide la temperatura dentro del refrigerador y un sensor magnético **MC-38** detecta si la puerta está abierta o cerrada, un **LED rojo** sirve como aviso visual inmediato (se puede reemplazar con un buzzer).
2. **Microcontrolador ESP32:** Lee los sensores cada 5 segundos, descarta lecturas inválidas (`-127 °C` u `85 °C`), cuenta los segundos continuos de puerta abierta y evalúa las reglas de alarma de forma local, si se pierde el Wi-Fi, la alarma física sigue funcionando, cada 30 segundos consulta los límites actualizados en el servidor.
3. **Servidor y base de datos (Flask y MySQL):** La API REST en Python (`servidor.py`) autentica cada solicitud mediante el encabezado `X-API-Key`, valida rangos y almacena los datos en MySQL en tres tablas:
   - `configuracion`: límites `temp_min`, `temp_max` y `puerta_max`.
   - `lecturas`: historial continuo de temperatura, estado de puerta, alarma y señal Wi-Fi.
   - `alertas`: registro limpio de incidencias (solo guarda cuando inicia una alarma o cambia su motivo).
4. **Aplicación web (HTML/CSS/JS):** Interfaz para computadora y celular con cuatro vistas (*Inicio*, *Historial*, *Avisos* y *Ajustes*) y un panel de **Personalización** (nombre del negocio, nombre del equipo, 4 temas visuales, 6 colores de acento y tamaño de lectura grande).

---

## 3. Lista de materiales y costo estimado

| Componente | Especificación | Cantidad | Costo aprox. |
| :--- | :--- | :---: | :---: |
| Microcontrolador | ESP32 DevKit V1 (30 pines, Wi-Fi) | 1 | $146 |
| Sensor de temperatura | Sonda impermeable DS18B20 (1-Wire) | 1 | $30 |
| Sensor de puerta | Interruptor magnético MC-38 (NC) | 1 | $27 |
| Indicador visual | LED rojo de 5 mm | 1 | $1 |
| Resistencia pull-up | 4.7 kΩ (1/4 W) para bus 1-Wire | 1 | $0.5 |
| Resistencia limitadora | 330 Ω (1/4 W) para LED | 1 | $0.4 |
| Montaje y alimentación | Protoboard, cables Dupont/caimán y fuente MB102 | 1 kit | $135 |
| **Total estimado** | | | **$339 MXN** |

---

## 4. Resumen de conexiones eléctricas

*(El detalle fila por fila en protoboard se encuentra en `hardware/conexiones_protoboard.md`)*

| Componente | Pin en ESP32 | Detalle |
| :--- | :--- | :--- |
| **DS18B20 — VCC (Rojo)** | `3V3` | Alimentación a 3.3 V |
| **DS18B20 — DATA (Amarillo)** | `GPIO 18` | Con resistencia pull-up de 4.7 kΩ entre `DATA` y `3.3 V` |
| **DS18B20 — GND (Negro)** | `GND` | Tierra común |
| **MC-38 — Terminal 1** | `GPIO 27` | `INPUT_PULLUP` (puerta cerrada = `LOW`, abierta = `HIGH`) |
| **MC-38 — Terminal 2** | `GND` | Sin polaridad, directo a tierra común |
| **LED rojo — Ánodo (+)** | `GPIO 23` | En serie con resistencia de 330 Ω |
| **LED rojo — Cátodo (-)** | `GND` | Tierra común |

---

## 5. Viabilidad y escalabilidad

- **Costo vs. mercado:** El prototipo cuesta ~$339 MXN, comparado a equipos que superan los $4,500 MXN.
- **Propuesta comercial:** Un precio estimado de $699 MXN por unidad y se recupera para el cliente desde la primera pérdida evitada en producto perdido.
- **Evolución futura:** Notificaciones por WhatsApp, respaldo con batería Li-Ion por cortes de luz, despliegue en servidor en la nube y soporte para múltiples dispositivos desde una misma cuenta.

---

## 6. Referencias

- Espressif Systems — *ESP32 Series Datasheet*.
- Analog Devices / Maxim Integrated — *DS18B20 Programmable Resolution 1-Wire Digital Thermometer Datasheet*.
- Documentación oficial de Flask, PyMySQL y ArduinoJson.
- Repositorio completo del proyecto: https://github.com/ZeizerLaite/FrioSeguro