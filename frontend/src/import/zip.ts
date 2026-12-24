import { t } from "../i18n/editor";
// Just enough of the zip format to take files out of an archive: the central directory says where each
// entry is; entries are stored or deflated (the browser's DecompressionStream inflates).

/** A file in the archive, as the directory has it (nothing in it is checked yet). */
export interface ZipEntry {
  name: string;
  method: number;
  crc: number;
  /** Bytes in the archive, and unpacked. */
  packed: number;
  size: number;
  /** Where its local header is. */
  at: number;
}

/** Whether the bytes start like a zip archive. */
export const isZip = (b: Uint8Array): boolean => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;

const viewOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** The archive's files. */
export function zipEntries(bytes: Uint8Array): ZipEntry[] {
  const v = viewOf(bytes);
  // the end of central directory record: 22 bytes, then a comment of up to 64 KB
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error(t("editor.import.theFileIsNotAZip"));
  const count = v.getUint16(end + 10, true);
  const out: ZipEntry[] = [];
  let p = v.getUint32(end + 16, true);
  for (let n = 0; n < count && p + 46 <= bytes.length; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const nameLen = v.getUint16(p + 28, true);
    out.push({
      name: new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen)),
      method: v.getUint16(p + 10, true), crc: v.getUint32(p + 16, true),
      packed: v.getUint32(p + 20, true), size: v.getUint32(p + 24, true), at: v.getUint32(p + 42, true),
    });
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}

/** An entry unpacked; null when that takes more than `max` bytes, whatever size the directory says it has. */
export async function unpackEntry(bytes: Uint8Array, e: ZipEntry, max = Infinity): Promise<Uint8Array | null> {
  const v = viewOf(bytes);
  // the data follows the local header, whose name and extra field can differ from the directory's
  if (e.at + 30 > bytes.length || v.getUint32(e.at, true) !== 0x04034b50) throw new Error(t("editor.import.theZipArchiveIs"));
  const start = e.at + 30 + v.getUint16(e.at + 26, true) + v.getUint16(e.at + 28, true);
  const data = bytes.subarray(start, start + e.packed);
  if (e.method === 0) return data.length > max ? null : data;
  if (e.method !== 8) throw new Error(t("editor.import.theZipArchiveIsPacked"));
  // "deflate-raw" came with Chrome 103 and Safari 16.4: older browsers have no stream, or refuse the format
  let inflate: DecompressionStream;
  try {
    inflate = new DecompressionStream("deflate-raw");
  } catch {
    throw new Error(t("editor.import.thisBrowserCantUnpack"));
  }
  const reader = new Blob([data.slice()]).stream().pipeThrough(inflate).getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      // stop here: a small file can unpack to gigabytes
      reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** The entry called `name` in the archive, unpacked, or null when there is none. */
export async function unzipEntry(bytes: Uint8Array, name: string): Promise<Uint8Array | null> {
  const e = zipEntries(bytes).find((x) => x.name === name);
  return e ? unpackEntry(bytes, e) : null;
}
