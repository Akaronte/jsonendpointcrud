# JSONpoints

JSONpoints es una plataforma ágil *"self-hosted"* para crear, gestionar y alojar endpoints dinámicos de datos JSON. Está pensada para facilitar el desarrollo, el *mocking* de aplicaciones, o simplemente como un almacén ligero de datos clave-valor.

El sistema se compone de:
* **Backend:** Node.js + Express + SQLite (Persistente vía volumen de Docker).
* **Frontend:** React + Vite estilizado con Glassmorphism moderno.
* **Orquestación:** Docker Compose + Nginx proxy inverso.

---

## 🚀 Despliegue Rápido (Docker)

La manera oficial y recomendada de levantar el proyecto es usando Docker y Docker Compose, lo cual unifica todo bajo el puerto `8282`.

```bash
# 1. Sitúate en la raíz del proyecto
cd endpointjson

# 2. Levanta los contenedores y constrúyelos en segundo plano
docker compose up -d --build
```
Una vez iniciado, entra en **http://localhost:8282** mediante tu navegador.
> **Credenciales por defecto:**
> Usuario: `admin` | Contraseña: `admin`

---

## 📡 Referencia cURL de la API (Flujo de Pruebas Completo)

Puedes gestionar la plataforma tanto desde la interfaz web (React) como a través de la API directamente usando comandos como `curl`. A continuación, un flujo completo usando el usuario administrador predeterminado.

### 1. Autenticación (Obtener Token)
Para crear, modificar o eliminar endpoints (o leer endpoints privados), necesitas un token JWT. Usaremos las credenciales predeterminadas `admin:admin`.
```bash
curl -X POST http://localhost:8282/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "admin"}'
```
*Guarda el texto largo de `token` que aparece en la respuesta y mételo en los siguientes comandos reemplazando `<TU_TOKEN>`.*

### 2. Crear un nuevo Endpoint (CREATE)
Usando tu token, indicaremos a la API central que deseamos configurar un endpoint público con la clave `demo-test` y un pequeño JSON dentro.
```bash
curl -X POST http://localhost:8282/api/endpoints \
  -H "Authorization: Bearer <TU_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
        "path": "demo-test",
        "data": "{\"mensaje\": \"Hola, todo funciona\", \"codigo\": 200}",
        "is_public": true
      }'
```

### 3. Consumir el Endpoint SIN API Key (READ)
Si entras desde un navegador o simplemente tiras la petición GET sin tokens ni contraseñas, podrás obtener el JSON devuelto porque arriba lo creamos con el parámetro `is_public: true`.
```bash
curl http://localhost:8282/e/demo-test
```
*Respuesta esperada:*
```json
{"mensaje": "Hola, todo funciona", "codigo": 200}
```
*(Si lo hubieras creado como Privado, esta ejecución te rebotaría un error "Unauthorized" sin la cabecera `Authorization`).*

### 4. Actualizar dinámicamente el Payload (UPDATE)
Puedes actualizar o expandir los datos de un endpoint apuntando directamente a él con un método POST en lugar de usar comandos complejos, enviándole el nuevo cuerpo JSON literal:
```bash
curl -X POST http://localhost:8282/e/demo-test \
  -H "Authorization: Bearer <TU_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
        "estado": "modificado",
        "nuevas_keys": true,
        "usuarios_afectados": [1, 5, 20]
      }'
```
*Tras ejecutarlo, cualquier persona que haga el GET al endpoint recibirá el nuevo JSON.*

### 5. Eliminar un Endpoint (DELETE)
Para destruir un recurso de la cadena de datos, necesitas su identificador único ID (el cual es retornado cuando lo listaste o lo creaste en el paso 2). Supongamos que creó el endpoint con el ID `1`:
```bash
curl -X DELETE http://localhost:8282/api/endpoints/1 \
  -H "Authorization: Bearer <TU_TOKEN>"
```
