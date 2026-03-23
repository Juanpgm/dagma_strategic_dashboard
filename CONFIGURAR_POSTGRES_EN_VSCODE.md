Configuracion recomendada para explorar PostgreSQL (tablas y entidad-relacion)

Extensiones detectadas en tu VS Code:

- ckolkman.vscode-postgres
- cweijan.dbclient-jdbc

1. Conexion rapida con PostgreSQL extension (ckolkman.vscode-postgres)

- Abre la paleta de comandos.
- Ejecuta: PostgreSQL: New Query.
- Cuando pida conexion, usa los datos de .env:
  - Host: 192.168.21.26
  - Port: 5432
  - Database: valor de PGDATABASE
  - User: valor de PGUSER
  - Password: valor de PGPASSWORD
- Guarda el perfil con nombre DAGMA DEV.
- En el panel de la extension podras ver schemas, tablas, columnas y ejecutar SELECT.

2. Conexion con Database Client JDBC (cweijan.dbclient-jdbc)

- Abre el panel de Database Client.
- Crea nueva conexion PostgreSQL.
- Copia los mismos datos de .env.
- Prueba conexion y guarda.
- En el arbol podras navegar por schemas/tablas y abrir data preview.

3. Exploracion por script Python del proyecto

- Archivo: postgres_schema_explorer.py
- Usa .env y genera:
  - postgres_tables.txt (listado de tablas)
  - postgres_er_diagram.mmd (diagrama entidad-relacion en Mermaid)

4. Ejecucion

- a:/programing_workspace/DAGMA_dev/.venv/Scripts/python.exe a:/programing_workspace/DAGMA_dev/postgres_schema_explorer.py

5. Ver diagrama Mermaid

- Instala una extension de Mermaid en VS Code o abre el .mmd en un visor compatible.

6. Nota de seguridad

- .env contiene datos sensibles. No compartir ni subir a repositorio.

7. Proxy local con Swagger para la API datosDagma

- Archivo: datosdagma_local_swagger.py
- Usa la API Key en backend y no la expone en Swagger.
- Permite explorar desde localhost:
  - GET /health
  - GET /datasets
  - GET /tables
  - GET /data/{dataset}

8. Arranque del proxy local

- Comando:
  - a:/programing_workspace/DAGMA_dev/.venv/Scripts/python.exe -m uvicorn datosdagma_local_swagger:app --host 127.0.0.1 --port 8000
- Swagger UI:
  - http://127.0.0.1:8000/docs
- OpenAPI JSON:
  - http://127.0.0.1:8000/openapi.json

9. Como usa la autenticacion

- Primero intenta DATOSDAGMA_API_KEY desde .env.
- Si no existe, la extrae del PDF de referencia en context/.
- La API Key nunca se publica en los endpoints locales.
