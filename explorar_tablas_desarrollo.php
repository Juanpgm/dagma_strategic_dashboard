<?php
declare(strict_types=1);

$config = [
    'ambiente' => 'DESARROLLO',
  'base_url' => getenv('DATOSDAGMA_BASE_URL') ?: 'https://cmuadev.cali.gov.co/datosDagma/api',
  'api_key' => getenv('DATOSDAGMA_API_KEY') ?: '',
  'verify_ssl' => filter_var(getenv('DATOSDAGMA_VERIFY_SSL') ?: 'false', FILTER_VALIDATE_BOOL),
  'timeout' => (int) (getenv('DATOSDAGMA_TIMEOUT') ?: 20),
    'tables_limit' => 1000,
    'preview_limit_default' => 20,
    'preview_limit_max' => 200,
];

function readParam(string $key, string $default = ''): string
{
    $value = $_GET[$key] ?? $default;
    return is_string($value) ? trim($value) : $default;
}

function callApi(string $url, bool $withAuth, array $config): array
{
    $ch = curl_init($url);
    $headers = ['Accept: application/json'];

    if ($withAuth) {
        $headers[] = 'X-API-Key: ' . $config['api_key'];
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => $config['timeout'],
        CURLOPT_FOLLOWLOCATION => false,
    ]);

    if (str_starts_with($url, 'https://') && $config['verify_ssl'] === false) {
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, false);
    }

    $body = curl_exec($ch);
    $error = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [
        'url' => $url,
        'status' => $status,
        'error' => $error,
        'body' => is_string($body) ? $body : '',
    ];
}

function decodeJson(string $raw): array
{
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function clampInt(string $raw, int $default, int $min, int $max): int
{
    if ($raw === '' || !preg_match('/^\d+$/', $raw)) {
        return $default;
    }

    $value = (int) $raw;
    if ($value < $min) {
        return $min;
    }
    if ($value > $max) {
        return $max;
    }
    return $value;
}

function buildTableDatasetRows(string $databaseKey, array $result): array
{
    $payload = decodeJson($result['body']);
    $rows = isset($payload['rows']) && is_array($payload['rows']) ? $payload['rows'] : [];
    $normalized = [];

    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }

        $schema = isset($row['schemaname']) ? (string) $row['schemaname'] : '';
        $table = isset($row['tablename']) ? (string) $row['tablename'] : '';
        if ($schema === '' || $table === '') {
            continue;
        }

        $normalized[] = [
            'database' => $databaseKey,
            'schema' => $schema,
            'table' => $table,
            'source_dataset' => $databaseKey === 'rcd' ? 'rcd_tables' : 'tables',
        ];
    }

    return $normalized;
}

function uniqueSchemas(array $rows, string $database): array
{
    $schemas = [];
    foreach ($rows as $row) {
        if (($row['database'] ?? '') !== $database) {
            continue;
        }
        $schema = (string) ($row['schema'] ?? '');
        if ($schema !== '') {
            $schemas[$schema] = true;
        }
    }
    $result = array_keys($schemas);
    sort($result);
    return $result;
}

$selectedDb = readParam('db', 'cmua');
$selectedSchema = readParam('schema');
$search = readParam('buscar');
$selectedTable = readParam('tabla');
$previewLimit = clampInt(
    readParam('limit', (string) $config['preview_limit_default']),
    $config['preview_limit_default'],
    1,
    $config['preview_limit_max']
);

if (!in_array($selectedDb, ['cmua', 'rcd', 'todas'], true)) {
    $selectedDb = 'cmua';
}

$health = callApi($config['base_url'] . '/v1/health', false, $config);
$datasets = callApi($config['base_url'] . '/v1/datasets', true, $config);
$cmuaTablesResult = callApi(
    $config['base_url'] . '/v1/data/tables?limit=' . $config['tables_limit'] . '&offset=0',
    true,
    $config
);
$rcdTablesResult = callApi(
    $config['base_url'] . '/v1/data/rcd_tables?limit=' . $config['tables_limit'] . '&offset=0',
    true,
    $config
);

$errorMessage = '';
if ($config['api_key'] === '') {
  $errorMessage = 'No se encontro DATOSDAGMA_API_KEY en el entorno del contenedor PHP.';
}
foreach ([$datasets, $cmuaTablesResult, $rcdTablesResult] as $result) {
    if ($result['error'] !== '') {
        $errorMessage = $result['error'];
        break;
    }
    if ($result['status'] >= 400) {
        $payload = decodeJson($result['body']);
        $errorMessage = isset($payload['error']) ? (string) $payload['error'] : ('HTTP ' . $result['status']);
        break;
    }
}

$allTables = array_merge(
    buildTableDatasetRows('cmua', $cmuaTablesResult),
    buildTableDatasetRows('rcd', $rcdTablesResult)
);

usort(
    $allTables,
    static function (array $left, array $right): int {
        return [$left['database'], $left['schema'], $left['table']] <=> [$right['database'], $right['schema'], $right['table']];
    }
);

$filteredTables = [];
foreach ($allTables as $row) {
    $db = $row['database'];
    $schema = $row['schema'];
    $table = $row['table'];

    if ($selectedDb !== 'todas' && $db !== $selectedDb) {
        continue;
    }
    if ($selectedSchema !== '' && $schema !== $selectedSchema) {
        continue;
    }
    if ($search !== '' && stripos($table, $search) === false && stripos($schema, $search) === false) {
        continue;
    }

    $filteredTables[] = $row;
}

$selectedRow = null;
if ($selectedTable !== '' && $selectedSchema !== '' && $selectedDb !== 'todas') {
    foreach ($filteredTables as $row) {
        if (
            $row['database'] === $selectedDb &&
            $row['schema'] === $selectedSchema &&
            $row['table'] === $selectedTable
        ) {
            $selectedRow = $row;
            break;
        }
    }
}

$schemaOptions = [];
if ($selectedDb === 'todas') {
    $schemaOptions = uniqueSchemas($allTables, 'cmua');
    $schemaOptions = array_values(array_unique(array_merge($schemaOptions, uniqueSchemas($allTables, 'rcd'))));
    sort($schemaOptions);
} else {
    $schemaOptions = uniqueSchemas($allTables, $selectedDb);
}

$previewResult = null;
$previewPayload = [];
if ($selectedRow !== null) {
    $previewUrl = $config['base_url']
        . '/v1/table-preview?db=' . rawurlencode($selectedRow['database'])
        . '&schema=' . rawurlencode($selectedRow['schema'])
        . '&table=' . rawurlencode($selectedRow['table'])
        . '&limit=' . $previewLimit
        . '&offset=0';
    $previewResult = callApi($previewUrl, true, $config);
    $previewPayload = decodeJson($previewResult['body']);
}

header('Content-Type: text/html; charset=UTF-8');
?>
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Explorador de Tablas por API - Desarrollo</title>
  <style>
    :root {
      --bg: #f4f7f9;
      --card: #ffffff;
      --ink: #1a2530;
      --muted: #617286;
      --line: #d7e0e8;
      --accent: #0b7285;
      --accent-soft: #dff4f8;
      --ok: #0f766e;
      --ok-soft: #e0f6f0;
      --bad: #b42318;
      --bad-soft: #feeceb;
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Arial, sans-serif;
      color: var(--ink);
      background:
        radial-gradient(circle at top left, rgba(11, 114, 133, 0.10), transparent 25%),
        linear-gradient(180deg, #fbfdfe 0%, var(--bg) 100%);
    }
    .wrap {
      width: min(1500px, calc(100% - 28px));
      margin: 20px auto 40px;
    }
    .hero, .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 18px;
      box-shadow: 0 10px 24px rgba(26, 37, 48, 0.06);
    }
    .hero {
      padding: 24px 26px;
      margin-bottom: 18px;
    }
    .hero h1 {
      margin: 0 0 8px;
      font-size: 34px;
    }
    .hero p {
      margin: 6px 0;
      color: var(--muted);
      line-height: 1.5;
    }
    .grid {
      display: grid;
      grid-template-columns: 340px 1fr;
      gap: 18px;
    }
    .card {
      padding: 18px;
    }
    .card h2 {
      margin: 0 0 12px;
      font-size: 22px;
    }
    .meta {
      color: var(--muted);
      font-size: 13px;
      line-height: 1.5;
    }
    .status {
      display: inline-block;
      margin-right: 8px;
      margin-bottom: 8px;
      padding: 6px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
    }
    .status.ok {
      background: var(--ok-soft);
      color: var(--ok);
    }
    .status.bad {
      background: var(--bad-soft);
      color: var(--bad);
    }
    .alert {
      margin-bottom: 18px;
      border-radius: 14px;
      padding: 14px;
      background: var(--bad-soft);
      border: 1px solid #f4c7c3;
      color: var(--bad);
    }
    label {
      display: block;
      font-size: 13px;
      font-weight: 700;
      margin: 0 0 6px;
    }
    input, select {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid #c9d4dd;
      border-radius: 10px;
      background: #fff;
      margin-bottom: 12px;
      font-size: 14px;
    }
    button, .button-link {
      display: inline-block;
      border: 0;
      border-radius: 999px;
      padding: 11px 16px;
      background: var(--accent);
      color: #fff;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
    }
    .button-link.secondary {
      background: #e7eef4;
      color: var(--ink);
    }
    .button-row {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    .summary .box {
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 12px;
      background: #fbfdfe;
    }
    .summary .box strong {
      display: block;
      font-size: 24px;
      color: var(--accent);
      margin-top: 6px;
    }
    .table-shell {
      overflow: auto;
      max-height: 72vh;
      border: 1px solid var(--line);
      border-radius: 14px;
      background: #fff;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      border: 1px solid var(--line);
      padding: 9px 10px;
      text-align: left;
      vertical-align: top;
      font-size: 14px;
    }
    th {
      background: #f1f6f8;
      position: sticky;
      top: 0;
      z-index: 1;
    }
    .tag {
      display: inline-block;
      padding: 5px 10px;
      margin-right: 8px;
      margin-bottom: 8px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 12px;
      font-weight: 700;
    }
    code {
      background: #edf3f7;
      border-radius: 6px;
      padding: 2px 6px;
    }
    .note {
      margin-top: 12px;
      padding: 12px;
      border-radius: 12px;
      background: #fff8dd;
      border: 1px solid #f0e0a3;
      color: #7a5d00;
      line-height: 1.5;
    }
    @media (max-width: 1100px) {
      .grid {
        grid-template-columns: 1fr;
      }
      .summary {
        grid-template-columns: repeat(2, 1fr);
      }
    }
    @media (max-width: 700px) {
      .summary {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <section class="hero">
      <h1>Explorador de tablas por API</h1>
      <p>Este visor consulta unicamente la API publicada en el dominio <code>cmuadev.cali.gov.co</code>. No intenta conectarse directo a PostgreSQL.</p>
      <p class="meta">Base URL API: <code><?= htmlspecialchars($config['base_url'], ENT_QUOTES, 'UTF-8') ?></code></p>
    </section>

    <?php if ($errorMessage !== ''): ?>
      <div class="alert">La API respondio con error: <?= htmlspecialchars($errorMessage, ENT_QUOTES, 'UTF-8') ?></div>
    <?php endif; ?>

    <div class="grid">
      <aside class="card">
        <h2>Filtros</h2>
        <form method="get">
          <label for="db">Base publicada por API</label>
          <select id="db" name="db">
            <option value="cmua" <?= $selectedDb === 'cmua' ? 'selected' : '' ?>>CMUA</option>
            <option value="rcd" <?= $selectedDb === 'rcd' ? 'selected' : '' ?>>RCD</option>
            <option value="todas" <?= $selectedDb === 'todas' ? 'selected' : '' ?>>Todas</option>
          </select>

          <label for="schema">Esquema</label>
          <select id="schema" name="schema">
            <option value="">Todos</option>
            <?php foreach ($schemaOptions as $schemaName): ?>
              <option value="<?= htmlspecialchars($schemaName, ENT_QUOTES, 'UTF-8') ?>" <?= $selectedSchema === $schemaName ? 'selected' : '' ?>>
                <?= htmlspecialchars($schemaName, ENT_QUOTES, 'UTF-8') ?>
              </option>
            <?php endforeach; ?>
          </select>

          <label for="buscar">Buscar por esquema o tabla</label>
          <input id="buscar" name="buscar" type="text" value="<?= htmlspecialchars($search, ENT_QUOTES, 'UTF-8') ?>" placeholder="Ejemplo: geographic, comuna, actividad" />

          <label for="tabla">Tabla exacta para resaltar</label>
          <input id="tabla" name="tabla" type="text" value="<?= htmlspecialchars($selectedTable, ENT_QUOTES, 'UTF-8') ?>" placeholder="Ejemplo: actividad_economica" />

          <label for="limit">Filas de muestra por detalle</label>
          <input id="limit" name="limit" type="number" min="1" max="<?= $config['preview_limit_max'] ?>" value="<?= $previewLimit ?>" />

          <div class="button-row">
            <button type="submit">Consultar</button>
            <a class="button-link secondary" href="explorar_tablas_desarrollo.php">Limpiar</a>
          </div>
        </form>

        <div class="note">
          Este visor usa la API para dos cosas: listar tablas con <code>tables</code> y <code>rcd_tables</code>, y pedir
          detalle de una tabla con <code>/v1/table-preview</code> cuando el servicio ya tenga ese endpoint desplegado.
        </div>
      </aside>

      <main>
        <section class="card">
          <div>
            <span class="status <?= $health['status'] >= 200 && $health['status'] < 300 ? 'ok' : 'bad' ?>">health <?= $health['status'] ?></span>
            <span class="status <?= $datasets['status'] >= 200 && $datasets['status'] < 300 ? 'ok' : 'bad' ?>">datasets <?= $datasets['status'] ?></span>
            <span class="status <?= $cmuaTablesResult['status'] >= 200 && $cmuaTablesResult['status'] < 300 ? 'ok' : 'bad' ?>">tables <?= $cmuaTablesResult['status'] ?></span>
            <span class="status <?= $rcdTablesResult['status'] >= 200 && $rcdTablesResult['status'] < 300 ? 'ok' : 'bad' ?>">rcd_tables <?= $rcdTablesResult['status'] ?></span>
          </div>

          <div class="summary">
            <div class="box">
              <span>Total catalogadas</span>
              <strong><?= count($allTables) ?></strong>
            </div>
            <div class="box">
              <span>Filtradas</span>
              <strong><?= count($filteredTables) ?></strong>
            </div>
            <div class="box">
              <span>Base seleccionada</span>
              <strong><?= htmlspecialchars(strtoupper($selectedDb), ENT_QUOTES, 'UTF-8') ?></strong>
            </div>
            <div class="box">
              <span>Esquema</span>
              <strong><?= htmlspecialchars($selectedSchema !== '' ? $selectedSchema : 'Todos', ENT_QUOTES, 'UTF-8') ?></strong>
            </div>
          </div>

          <h2>Catalogo de tablas</h2>
          <div class="table-shell">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Base</th>
                  <th>Esquema</th>
                  <th>Tabla</th>
                  <th>Dataset origen</th>
                  <th>Accion</th>
                </tr>
              </thead>
              <tbody>
                <?php if (empty($filteredTables)): ?>
                  <tr>
                    <td colspan="6">No hay tablas para el filtro actual.</td>
                  </tr>
                <?php else: ?>
                  <?php foreach ($filteredTables as $index => $row): ?>
                    <?php
                      $detailUrl = '?db=' . rawurlencode($row['database'])
                        . '&schema=' . rawurlencode($row['schema'])
                        . '&buscar=' . rawurlencode($search)
                        . '&tabla=' . rawurlencode($row['table'])
                        . '&limit=' . $previewLimit
                        . '#detalle';
                      $isSelected = $selectedRow !== null
                        && $selectedRow['database'] === $row['database']
                        && $selectedRow['schema'] === $row['schema']
                        && $selectedRow['table'] === $row['table'];
                    ?>
                    <tr<?= $isSelected ? ' style="background:#e8f7fb;"' : '' ?>>
                      <td><?= $index + 1 ?></td>
                      <td><?= htmlspecialchars($row['database'], ENT_QUOTES, 'UTF-8') ?></td>
                      <td><?= htmlspecialchars($row['schema'], ENT_QUOTES, 'UTF-8') ?></td>
                      <td><?= htmlspecialchars($row['table'], ENT_QUOTES, 'UTF-8') ?></td>
                      <td><code><?= htmlspecialchars($row['source_dataset'], ENT_QUOTES, 'UTF-8') ?></code></td>
                      <td><a href="<?= htmlspecialchars($detailUrl, ENT_QUOTES, 'UTF-8') ?>">Ver detalle</a></td>
                    </tr>
                  <?php endforeach; ?>
                <?php endif; ?>
              </tbody>
            </table>
          </div>
        </section>

        <section id="detalle" class="card" style="margin-top: 18px;">
          <h2>Detalle de tabla seleccionada</h2>
          <?php if ($selectedRow === null): ?>
            <p>Selecciona una fila del catalogo o escribe una tabla exacta para verla resaltada aqui.</p>
          <?php else: ?>
            <p>
              <span class="tag">Base: <?= htmlspecialchars($selectedRow['database'], ENT_QUOTES, 'UTF-8') ?></span>
              <span class="tag">Esquema: <?= htmlspecialchars($selectedRow['schema'], ENT_QUOTES, 'UTF-8') ?></span>
              <span class="tag">Tabla: <?= htmlspecialchars($selectedRow['table'], ENT_QUOTES, 'UTF-8') ?></span>
              <span class="tag">Dataset catalogo: <?= htmlspecialchars($selectedRow['source_dataset'], ENT_QUOTES, 'UTF-8') ?></span>
            </p>

            <table>
              <tbody>
                <tr>
                  <th>Base de datos publicada</th>
                  <td><?= htmlspecialchars($selectedRow['database'], ENT_QUOTES, 'UTF-8') ?></td>
                </tr>
                <tr>
                  <th>Esquema</th>
                  <td><?= htmlspecialchars($selectedRow['schema'], ENT_QUOTES, 'UTF-8') ?></td>
                </tr>
                <tr>
                  <th>Tabla</th>
                  <td><?= htmlspecialchars($selectedRow['table'], ENT_QUOTES, 'UTF-8') ?></td>
                </tr>
                <tr>
                  <th>Dataset API que la lista</th>
                  <td><code><?= htmlspecialchars($selectedRow['source_dataset'], ENT_QUOTES, 'UTF-8') ?></code></td>
                </tr>
                <tr>
                  <th>Consulta catalogo</th>
                  <td><code><?= htmlspecialchars($config['base_url'] . '/v1/data/' . $selectedRow['source_dataset'] . '?limit=' . $config['tables_limit'] . '&offset=0', ENT_QUOTES, 'UTF-8') ?></code></td>
                </tr>
                <tr>
                  <th>Consulta detalle</th>
                  <td><code><?= htmlspecialchars($config['base_url'] . '/v1/table-preview?db=' . $selectedRow['database'] . '&schema=' . $selectedRow['schema'] . '&table=' . $selectedRow['table'] . '&limit=' . $previewLimit . '&offset=0', ENT_QUOTES, 'UTF-8') ?></code></td>
                </tr>
              </tbody>
            </table>

            <?php if ($previewResult === null): ?>
              <div class="note">No se ejecuto consulta de detalle.</div>
            <?php elseif ($previewResult['error'] !== ''): ?>
              <div class="alert">Error consumiendo el detalle por API: <?= htmlspecialchars($previewResult['error'], ENT_QUOTES, 'UTF-8') ?></div>
            <?php elseif ($previewResult['status'] >= 400): ?>
              <div class="alert">
                La API respondio <?= $previewResult['status'] ?> para el detalle.
                <?php if (isset($previewPayload['error'])): ?>
                  Mensaje: <?= htmlspecialchars((string) $previewPayload['error'], ENT_QUOTES, 'UTF-8') ?>
                <?php endif; ?>
              </div>
            <?php else: ?>
              <h3>Columnas devueltas por API</h3>
              <div class="table-shell" style="max-height: 280px; margin-bottom: 18px;">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Columna</th>
                    </tr>
                  </thead>
                  <tbody>
                    <?php
                      $previewColumns = isset($previewPayload['columns']) && is_array($previewPayload['columns']) ? $previewPayload['columns'] : [];
                    ?>
                    <?php if (empty($previewColumns)): ?>
                      <tr><td colspan="2">La API no devolvio columnas.</td></tr>
                    <?php else: ?>
                      <?php foreach ($previewColumns as $index => $columnName): ?>
                        <tr>
                          <td><?= $index + 1 ?></td>
                          <td><?= htmlspecialchars((string) $columnName, ENT_QUOTES, 'UTF-8') ?></td>
                        </tr>
                      <?php endforeach; ?>
                    <?php endif; ?>
                  </tbody>
                </table>
              </div>

              <h3>Muestra de filas por API</h3>
              <div class="table-shell">
                <table>
                  <thead>
                    <tr>
                      <?php if (!empty($previewColumns)): ?>
                        <?php foreach ($previewColumns as $columnName): ?>
                          <th><?= htmlspecialchars((string) $columnName, ENT_QUOTES, 'UTF-8') ?></th>
                        <?php endforeach; ?>
                      <?php else: ?>
                        <th>Resultado</th>
                      <?php endif; ?>
                    </tr>
                  </thead>
                  <tbody>
                    <?php
                      $previewRows = isset($previewPayload['rows']) && is_array($previewPayload['rows']) ? $previewPayload['rows'] : [];
                    ?>
                    <?php if (empty($previewRows)): ?>
                      <tr>
                        <td colspan="<?= max(1, count($previewColumns)) ?>">La API no devolvio filas para esta muestra.</td>
                      </tr>
                    <?php else: ?>
                      <?php foreach ($previewRows as $previewRow): ?>
                        <tr>
                          <?php foreach ($previewColumns as $columnName): ?>
                            <?php
                              $value = is_array($previewRow) && array_key_exists((string) $columnName, $previewRow)
                                ? $previewRow[(string) $columnName]
                                : null;
                              if (is_array($value)) {
                                  $value = json_encode($value, JSON_UNESCAPED_UNICODE);
                              } elseif (is_bool($value)) {
                                  $value = $value ? 'true' : 'false';
                              } elseif ($value === null) {
                                  $value = 'NULL';
                              } else {
                                  $value = (string) $value;
                              }
                            ?>
                            <td><?= htmlspecialchars($value, ENT_QUOTES, 'UTF-8') ?></td>
                          <?php endforeach; ?>
                        </tr>
                      <?php endforeach; ?>
                    <?php endif; ?>
                  </tbody>
                </table>
              </div>
            <?php endif; ?>
          <?php endif; ?>
        </section>
      </main>
    </div>
  </div>
</body>
</html>
