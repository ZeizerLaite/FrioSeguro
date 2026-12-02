CREATE DATABASE IF NOT EXISTS frioseguro
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE frioseguro;

CREATE TABLE IF NOT EXISTS configuracion (
    id INT PRIMARY KEY,
    temp_min DECIMAL(5,2) NOT NULL DEFAULT 2.00,
    temp_max DECIMAL(5,2) NOT NULL DEFAULT 8.00,
    puerta_max INT NOT NULL DEFAULT 30
);

INSERT IGNORE INTO configuracion (id, temp_min, temp_max, puerta_max)
VALUES (1, 2.00, 8.00, 30);

CREATE TABLE IF NOT EXISTS lecturas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dispositivo VARCHAR(30) NOT NULL,
    temp_interior DECIMAL(5,2) NULL,
    puerta_abierta BOOLEAN NOT NULL,
    segundos_puerta INT NOT NULL,
    alarma BOOLEAN NOT NULL,
    motivo VARCHAR(50) NOT NULL,
    wifi_rssi SMALLINT NULL,
    INDEX idx_lecturas_dispositivo (dispositivo, id),
    INDEX idx_lecturas_fecha (fecha)
);

CREATE TABLE IF NOT EXISTS alertas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dispositivo VARCHAR(30) NOT NULL,
    motivo VARCHAR(50) NOT NULL,
    temp_interior DECIMAL(5,2) NULL,
    segundos_puerta INT NOT NULL,
    INDEX idx_alertas_fecha (fecha)
);

CREATE USER IF NOT EXISTS 'frio_api'@'localhost'
IDENTIFIED BY '123';

ALTER USER 'frio_api'@'localhost'
IDENTIFIED BY '123';

GRANT SELECT, INSERT, UPDATE ON frioseguro.*
TO 'frio_api'@'localhost';

SELECT * FROM configuracion;
SELECT * FROM lecturas ORDER BY id DESC LIMIT 20;
SELECT * FROM alertas ORDER BY id DESC LIMIT 20;