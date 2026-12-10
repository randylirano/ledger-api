// JSON.rawJSON ships in Node 21+ but is not in the es2023 lib typings.
const json = JSON as unknown as { rawJSON(text: string): unknown };

/**
 * Express `json replacer`: writes bigint minor units as exact JSON numbers (e.g. 9007199254740993),
 * never through Number, so money keeps full precision on the wire.
 */
export function bigintReplacer(_key: string, value: unknown): unknown {
  return typeof value === 'bigint' ? json.rawJSON(value.toString()) : value;
}
