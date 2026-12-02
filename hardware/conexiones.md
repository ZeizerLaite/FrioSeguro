# Guía de conexiones en protoboard

prototipo sobre una protoboard estándar (DESDE VISTA HORIZONTAL CON LETRAS A LA IZQUIERDA VA DE A HACIA J DESDE ABAJO)

## 1. Alimentación

* `ESP32 3V3` → **Riel rojo superior**

* `ESP32 GND` → **Riel azul superior**

* **Riel rojo superior** → **Riel rojo inferior**

* **Riel azul superior** → **Riel azul inferior**

## 2. Sonda de temperatura DS18B20

> La resistencia pull-up de **4.7 kΩ** entre `DATA` y `3.3 V` es indispensable para que el ESP32 detecte el sensor. **No alimentar con 5 V.**

**Columna 12 (3.3 V)**

* `a12` → Cable **rojo** del DS18B20 (VCC)

* `b12` → **Riel rojo inferior** (3.3 V)

* `c12` → Pata 1 de la **resistencia de 4.7 kΩ**

**Columna 13 (DATA)**

* `a13` → Cable **amarillo** (o blanco) del DS18B20 (DATA)

* `c13` → Pata 2 de la **resistencia de 4.7 kΩ**

* `e13` → `ESP32 GPIO 18`

**Columna 14 (GND)**

* `a14` → Cable **negro** del DS18B20 (GND)

* `b14` → **Riel azul inferior** (GND)

## 3. Sensor magnético de puerta MC-38

> El MC-38 no tiene polaridad y funciona como contacto normalmente cerrado (NC): puerta cerrada = `LOW` (0), puerta abierta = `HIGH` (1).

**Columna 18 (Señal)**

* `a18` → Cable 1 del MC-38

* `d18` (o `e18`) → `ESP32 GPIO 27`

**Columna 19 (GND)**

* `a19` → Cable 2 del MC-38

* `b19` → **Riel azul inferior** (GND)

## 4. LED rojo indicador de alarma

**Columna 21 (Entrada desde ESP32)**

* `j21` → `ESP32 GPIO 23`

* `f21` → Pata 1 de la **resistencia de 330 Ω**

**Columna 23 (Ánodo `+`)**

* `f23` → Pata 2 de la **resistencia de 330 Ω**

* `g23` → Pata larga (`+`) del **LED rojo**

**Columna 24 (Cátodo `-`)**

* `g24` → Pata corta (`-`) del **LED rojo**

* `j24` → **Riel azul superior** (GND)