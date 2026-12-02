from datetime import datetime
from decimal import Decimal
from pathlib import Path
import hmac

from flask import Flask, jsonify, request, send_from_directory
import pymysql
from pymysql.err import MySQLError

app = Flask(__name__)
carpetaActual = Path(__file__).resolve().parent
carpetaWeb = (
    carpetaActual / "frontend"
    if (carpetaActual / "frontend").is_dir()
    else carpetaActual.parent / "frontend"
)

claveBase = "123"
token = "123"

periodos = {
    "1h": ("1 HOUR", 60),
    "24h": ("24 HOUR", 900),
    "7d": ("7 DAY", 5400)
}


def conectar():
    return pymysql.connect(
        host="localhost",
        port=3306,
        user="frio_api",
        password=claveBase,
        database="frioseguro",
        connect_timeout=5,
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor
    )


def autorizado():
    return hmac.compare_digest(request.headers.get("X-API-Key", ""), token)


def convertir(datos):
    if isinstance(datos, list):
        return [convertir(x) for x in datos]
    if isinstance(datos, dict):
        return {k: convertir(v) for k, v in datos.items()}
    if isinstance(datos, datetime):
        return datos.isoformat(sep=" ")
    if isinstance(datos, Decimal):
        return float(datos)
    return datos


@app.errorhandler(MySQLError)
def errorDatos(error):
    app.logger.error("Error de base de datos: %s", error)
    return jsonify(error="No se pudo consultar el servicio de datos. Intenta de nuevo en unos momentos."), 503


@app.get("/")
def inicio():
    return send_from_directory(carpetaWeb, "index.html")


@app.get("/style.css")
def estilo():
    return send_from_directory(carpetaWeb, "style.css", mimetype="text/css")


@app.get("/script.js")
def javascript():
    return send_from_directory(carpetaWeb, "script.js", mimetype="application/javascript")


@app.get("/api/configuracion")
def leerConfiguracion():
    if not autorizado():
        return jsonify(error="No autorizado"), 401

    con = conectar()
    try:
        cur = con.cursor()
        try:
            cur.execute("SELECT temp_min, temp_max, puerta_max FROM configuracion WHERE id = 1")
            fila = cur.fetchone()
            if fila is None:
                return jsonify(error="Falta configuracion"), 404
            return jsonify(
                tempMin=float(fila["temp_min"]),
                tempMax=float(fila["temp_max"]),
                puertaMax=fila["puerta_max"]
            )
        finally:
            cur.close()
    finally:
        con.close()


@app.put("/api/configuracion")
def guardarConfiguracion():
    if not autorizado():
        return jsonify(error="No autorizado"), 401

    datos = request.get_json(silent=True)
    if not isinstance(datos, dict):
        return jsonify(error="Se esperaba JSON"), 400

    try:
        tempMin = float(datos["tempMin"])
        tempMax = float(datos["tempMax"])
        puerta = int(datos["puertaMax"])
        if not (-30 <= tempMin < tempMax <= 25 and 5 <= puerta <= 3600):
            raise ValueError()
    except (KeyError, TypeError, ValueError):
        return jsonify(error="Configuracion invalida"), 400

    con = conectar()
    try:
        cur = con.cursor()
        try:
            cur.execute(
                "UPDATE configuracion SET temp_min=%s, temp_max=%s, puerta_max=%s WHERE id=1",
                (tempMin, tempMax, puerta)
            )
            con.commit()
        finally:
            cur.close()
        return jsonify(ok=True, tempMin=tempMin, tempMax=tempMax, puertaMax=puerta)
    finally:
        con.close()


@app.post("/api/lecturas")
def recibir():
    if not autorizado():
        return jsonify(error="No autorizado"), 401

    datos = request.get_json(silent=True)
    if not isinstance(datos, dict):
        return jsonify(error="Se esperaba JSON"), 400

    campos = ("dispositivo", "puertaAbierta", "segundosPuerta", "alarma", "motivo")
    if any(c not in datos for c in campos):
        return jsonify(error="Faltan datos"), 400

    try:
        dispositivo = str(datos["dispositivo"])[:30]
        motivo = str(datos["motivo"])[:50]
        puerta = bool(datos["puertaAbierta"])
        segundos = int(datos["segundosPuerta"])
        alarma = bool(datos["alarma"])
        interior = datos.get("tempInterior")
        rssi = datos.get("wifiRssi")
        if segundos < 0 or not dispositivo or not motivo:
            raise ValueError()
        if interior is not None:
            interior = float(interior)
            if not (-100 <= interior <= 200):
                raise ValueError()
        if rssi is not None:
            rssi = int(rssi)
    except (TypeError, ValueError):
        return jsonify(error="Datos invalidos"), 400

    con = conectar()
    try:
        cur = con.cursor()
        try:
            cur.execute(
                "SELECT alarma, motivo FROM lecturas WHERE dispositivo=%s ORDER BY id DESC LIMIT 1",
                (dispositivo,)
            )
            anterior = cur.fetchone()
            cur.execute(
                """INSERT INTO lecturas
                (dispositivo, temp_interior, puerta_abierta,
                 segundos_puerta, alarma, motivo, wifi_rssi)
                VALUES (%s,%s,%s,%s,%s,%s,%s)""",
                (dispositivo, interior, puerta, segundos, alarma, motivo, rssi)
            )
            idNuevo = cur.lastrowid
            if alarma and (anterior is None or not anterior["alarma"] or anterior["motivo"] != motivo):
                cur.execute(
                    """INSERT INTO alertas (dispositivo, motivo, temp_interior, segundos_puerta)
                    VALUES (%s,%s,%s,%s)""",
                    (dispositivo, motivo, interior, segundos)
                )
            con.commit()
            return jsonify(ok=True, id=idNuevo), 201
        finally:
            cur.close()
    finally:
        con.close()


@app.get("/api/lecturas")
def listarLecturas():
    if not autorizado():
        return jsonify(error="No autorizado"), 401

    try:
        limite = max(1, min(int(request.args.get("limite", 50)), 500))
    except ValueError:
        return jsonify(error="Limite invalido"), 400

    periodo = request.args.get("periodo")
    if periodo and periodo not in periodos:
        return jsonify(error="Periodo invalido"), 400

    consulta = "SELECT * FROM lecturas"
    if periodo:
        consulta += f" WHERE fecha >= NOW() - INTERVAL {periodos[periodo][0]}"
    consulta += " ORDER BY id DESC LIMIT %s"

    con = conectar()
    try:
        cur = con.cursor()
        try:
            cur.execute(consulta, (limite,))
            return jsonify(convertir(cur.fetchall()))
        finally:
            cur.close()
    finally:
        con.close()


@app.get("/api/historial")
def historialAgrupado():
    if not autorizado():
        return jsonify(error="No autorizado"), 401

    periodo = request.args.get("periodo", "24h")
    if periodo not in periodos:
        return jsonify(error="Periodo invalido"), 400

    intervalo, segundos = periodos[periodo]
    consulta = f"""
        SELECT MIN(fecha) AS fecha,
               ROUND(AVG(temp_interior), 2) AS temp_interior,
               ROUND(AVG(puerta_abierta), 2) AS puerta_abierta,
               MAX(alarma) AS alarma,
               COUNT(*) AS muestras
        FROM lecturas
        WHERE fecha >= NOW() - INTERVAL {intervalo}
        GROUP BY FLOOR(UNIX_TIMESTAMP(fecha) / %s)
        ORDER BY MIN(fecha)
    """
    con = conectar()
    try:
        cur = con.cursor()
        try:
            cur.execute(consulta, (segundos,))
            return jsonify(convertir(cur.fetchall()))
        finally:
            cur.close()
    finally:
        con.close()


@app.get("/api/alertas")
def listarAlertas():
    if not autorizado():
        return jsonify(error="No autorizado"), 401

    con = conectar()
    try:
        cur = con.cursor()
        try:
            cur.execute("SELECT * FROM alertas ORDER BY id DESC LIMIT 100")
            return jsonify(convertir(cur.fetchall()))
        finally:
            cur.close()
    finally:
        con.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)