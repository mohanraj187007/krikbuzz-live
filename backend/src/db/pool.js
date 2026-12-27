import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

function readSecurityFile(filePath, envName) {
  const resolved = path.resolve(filePath);
  try {
    return fs.readFileSync(resolved);
  } catch (err) {
    throw new Error(
      `Failed to read ${envName} at "${resolved}": ${err.code || err.message}. ` +
        "Verify the file path and local read permissions."
    );
  }
}

export function buildMysqlConnectionOptions(dbConfig, { includeDatabase = true } = {}) {
  const options = {
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    timezone: "Z",
  };

  if (includeDatabase) {
    options.database = dbConfig.database;
  }

  // Verified TLS: never disables certificate verification (rejectUnauthorized stays true).
  if (dbConfig.sslCaPath) {
    options.ssl = {
      ca: readSecurityFile(dbConfig.sslCaPath, "DB_SSL_CA"),
      rejectUnauthorized: true,
    };
  }

  // Trusted local MySQL RSA public key for caching_sha2_password (supported by mysql2).
  if (dbConfig.serverPublicKeyPath) {
    options.serverPublicKey = readSecurityFile(
      dbConfig.serverPublicKeyPath,
      "DB_SERVER_PUBLIC_KEY_PATH"
    ).toString("utf8");
  }

  return options;
}

export function createPool(dbConfig) {
  return mysql.createPool({
    ...buildMysqlConnectionOptions(dbConfig, { includeDatabase: true }),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
}

export function createServerConnection(dbConfig) {
  return mysql.createConnection({
    ...buildMysqlConnectionOptions(dbConfig, { includeDatabase: false }),
    multipleStatements: false,
  });
}

export function assertSafeDatabaseName(name) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(
      `Invalid DB_NAME "${name}". Only letters, numbers, and underscores are allowed.`
    );
  }
  return name;
}
