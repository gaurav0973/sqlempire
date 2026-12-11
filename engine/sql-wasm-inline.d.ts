/** sql.js with the WASM inlined, for the server's check worker (no .wasm file to locate at runtime). */
declare module "sql.js/dist/sql-wasm-inline.js" {
  import initSqlJs from "sql.js";
  export default initSqlJs;
}
