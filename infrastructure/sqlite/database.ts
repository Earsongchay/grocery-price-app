import { Capacitor } from "@capacitor/core";
import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from "@capacitor-community/sqlite";
import { LOCAL_DATABASE_NAME, LOCAL_DATABASE_VERSION, LOCAL_SCHEMA_V1 } from "./schema";

let database: SQLiteDBConnection | undefined;

export async function openLocalDatabase() {
  if (!Capacitor.isNativePlatform()) return undefined;
  if (database) return database;
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const consistent = await sqlite.checkConnectionsConsistency();
  const existing = await sqlite.isConnection(LOCAL_DATABASE_NAME, false);
  database = consistent.result && existing.result
    ? await sqlite.retrieveConnection(LOCAL_DATABASE_NAME, false)
    : await sqlite.createConnection(LOCAL_DATABASE_NAME, false, "no-encryption", LOCAL_DATABASE_VERSION, false);
  await database.open();
  await database.execute(LOCAL_SCHEMA_V1);
  return database;
}
