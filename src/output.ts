let _pretty = false;

export function setPretty(val: boolean) {
  _pretty = val;
}
export function isPretty(): boolean {
  return _pretty;
}

export function success(data: any): void {
  console.log(JSON.stringify({ ok: true, data }, null, _pretty ? 2 : 0));
}

export function error(msg: string, code?: string): never {
  console.log(
    JSON.stringify(
      { ok: false, error: msg, ...(code ? { code } : {}) },
      null,
      _pretty ? 2 : 0
    )
  );
  process.exit(1);
}
