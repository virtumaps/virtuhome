// Floor plan pictures that leave or enter in a home file (editor/home-file.ts). A picture is taken by what it is,
// JPEG or PNG, never by its name, and only its image goes along: a photo of a plan can carry the place it was
// taken, the camera and the date, and a file from someone else can carry anything after the image. Which way up a
// photo is meant stays. The image itself is copied as it is, so one that has nothing else in it comes back the same.

export interface Picture {
  data: Uint8Array;
  type: "image/jpeg" | "image/png";
  /** In pixels, as stored (before it is turned the right way up). */
  width: number;
  height: number;
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** PNG chunks besides the critical ones that change how it looks. */
const PNG_LOOKS = new Set(["tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "cICP", "sBIT", "bKGD", "pHYs"]);

const u16 = (b: Uint8Array, at: number) => (b[at] << 8) | b[at + 1];
const u32 = (b: Uint8Array, at: number) => (u16(b, at) * 0x10000 + u16(b, at + 2)) >>> 0;
const text = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));

let table: Uint32Array | null = null;
/** The checksum zip archives and PNG pictures use (CRC-32). */
export function crc32(b: Uint8Array): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Which way up a photo is, 1 to 8, from its Exif data (a TIFF); 1, as it is stored, when it doesn't say. */
function orientation(b: Uint8Array): number {
  const little = text(b, 0, 2) === "II";
  if (b.length < 14 || (!little && text(b, 0, 2) !== "MM")) return 1;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const dir = v.getUint32(4, little);
  if (dir + 2 > b.length) return 1;
  const n = v.getUint16(dir, little);
  for (let i = 0; i < n && dir + 14 + i * 12 <= b.length; i++) {
    const at = dir + 2 + i * 12;
    if (v.getUint16(at, little) !== 0x0112) continue;
    const turn = v.getUint16(at + 8, little);
    return turn >= 1 && turn <= 8 ? turn : 1;
  }
  return 1;
}

/** Exif data that says which way up a photo is, and nothing else. */
const exif = (turn: number) => new Uint8Array([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, turn, 0, 0, 0, 0, 0, 0, 0]);

/** The parts of a JPEG that make its image: not Exif, comments, thumbnails or what makers add. */
function jpeg(b: Uint8Array): Picture | null {
  const keep = [b.subarray(0, 2)];
  let at = 2, width = 0, height = 0, turn = 1, scans = 0;
  while (at < b.length) {
    if (b[at] !== 0xff) return null;
    while (b[at] === 0xff) at++;
    const mark = b[at++];
    const from = at - 2;
    // the end: what follows (a second picture, in some phones' photos) isn't this one
    if (mark === 0xd9) {
      keep.push(b.subarray(from, at));
      break;
    }
    const end = at + u16(b, at);
    if (!(end >= at + 2 && end <= b.length)) return null;
    const app = mark >= 0xe0 && mark <= 0xef;
    if (mark === 0xe1 && text(b, at + 2, 4) === "Exif") turn = orientation(b.subarray(at + 8, end));
    if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) {
      height = u16(b, at + 3);
      width = u16(b, at + 5);
    }
    // of the makers' parts: the pixels' shape, the colour profile, and how the colours are stored
    const looks = app && ((mark === 0xe0 && text(b, at + 2, 4) === "JFIF") || (mark === 0xe2 && text(b, at + 2, 11) === "ICC_PROFILE") || (mark === 0xee && text(b, at + 2, 5) === "Adobe"));
    if (looks || (!app && mark !== 0xfe)) keep.push(b.subarray(from, end));
    at = end;
    if (mark !== 0xda) continue;
    // the image's data: up to a marker that isn't a stuffed 0xff or a restart
    scans++;
    while (at < b.length && !(b[at] === 0xff && b[at + 1] !== 0 && !(b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7))) at++;
    keep.push(b.subarray(end, at));
  }
  if (!scans || !width || !height) return null;
  if (turn > 1) {
    const e = exif(turn);
    // after the JFIF part, which comes first
    keep.splice(keep[1][1] === 0xe0 ? 2 : 1, 0, new Uint8Array([0xff, 0xe1, 0, e.length + 8, 0x45, 0x78, 0x69, 0x66, 0, 0, ...e]));
  }
  return { data: join(keep), type: "image/jpeg", width, height };
}

/** The chunks of a PNG that make its image: not its texts, dates or Exif. */
function png(b: Uint8Array): Picture | null {
  const keep = [b.subarray(0, 8)];
  let width = 0, height = 0, image = false, turn = 1;
  for (let at = 8; at + 12 <= b.length; ) {
    const end = at + 12 + u32(b, at);
    if (end > b.length) return null;
    const name = text(b, at + 4, 4);
    if (at === 8) {
      if (name !== "IHDR" || end !== 33) return null;
      width = u32(b, 16);
      height = u32(b, 20);
    }
    if (name === "IDAT" && !image) {
      image = true;
      if (turn > 1) keep.push(chunk("eXIf", exif(turn)));
    }
    if (name === "eXIf") turn = orientation(b.subarray(at + 8, end - 4));
    // a critical chunk's name starts with a capital
    else if (b[at + 4] < 0x60 || PNG_LOOKS.has(name)) keep.push(b.subarray(at, end));
    at = end;
    if (name === "IEND") return image && width && height ? { data: join(keep), type: "image/png", width, height } : null;
  }
  return null;
}

function chunk(name: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(body.length + 12);
  const v = new DataView(out.buffer);
  v.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(body, 8);
  v.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
  return out;
}

/** A JPEG or PNG with nothing in it but its image; null when it is neither, or damaged. */
export function onlyPicture(b: Uint8Array): Picture | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return jpeg(b);
  return PNG.every((x, i) => b[i] === x) ? png(b) : null;
}
