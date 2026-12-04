import mysql, {
  type Pool,
  type RowDataPacket,
  type ResultSetHeader,
} from "mysql2/promise";

const globalForMysql = globalThis as typeof globalThis & {
  __studentflowMysqlPool?: Pool;
};

export function getDbPool(): Pool {
  if (!globalForMysql.__studentflowMysqlPool) {
    const host = process.env.DB_HOST;
    const port = Number(process.env.DB_PORT || 3306);
    const user = process.env.DB_USER;
    const password = process.env.DB_PASSWORD;
    const database = process.env.DB_NAME;

    if (!host || !user || !password || !database) {
      throw new Error(
        "Database environment variables (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME) are not configured."
      );
    }

    globalForMysql.__studentflowMysqlPool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 10000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
    });
  }
  return globalForMysql.__studentflowMysqlPool;
}

export async function dbQuery<T extends RowDataPacket[] | ResultSetHeader>(
  sql: string,
  params: unknown[] = []
): Promise<T> {
  const db = getDbPool();
  const safeParams = params.map((value) => (value === undefined ? null : value));
  const [results] = await db.query(sql, safeParams);
  return results as T;
}
