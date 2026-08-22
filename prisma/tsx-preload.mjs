// tsx asks Node for an effective user ID before loading TypeScript. Windows
// does not provide geteuid(), and some restricted Windows environments cannot
// resolve os.userInfo(). Give tsx a stable, process-local identifier instead.
if (typeof process.geteuid !== "function") {
  Object.defineProperty(process, "geteuid", {
    configurable: true,
    value: () => process.pid,
  });
}
