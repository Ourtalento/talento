import { deflateSync } from "node:zlib";

// Fixed QR version 10 / error-correction Q. The ticket payload is capped well
// below this version's byte capacity, which keeps rendering deterministic.
const QR_VERSION = 10;
const QR_SIZE = QR_VERSION * 4 + 17;
const DATA_CODEWORDS = 154;
const ECC_CODEWORDS_PER_BLOCK = 24;
const ALIGNMENT_CENTERS = [6, 28, 50] as const;

type Matrix = boolean[][];
type Block = { data: number[]; ecc: number[] };

function buildGaloisTables() {
  const exp = new Array<number>(512).fill(0);
  const log = new Array<number>(256).fill(0);
  let value = 1;

  for (let i = 0; i < 255; i += 1) {
    exp[i] = value;
    log[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }

  for (let i = 255; i < exp.length; i += 1) exp[i] = exp[i - 255];
  return { exp, log };
}

const GF = buildGaloisTables();

function gfMultiply(a: number, b: number) {
  if (a === 0 || b === 0) return 0;
  return GF.exp[GF.log[a] + GF.log[b]];
}

function buildGeneratorPolynomial(degree: number) {
  let polynomial = [1];

  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(polynomial.length + 1).fill(0);
    for (let j = 0; j < polynomial.length; j += 1) {
      next[j] ^= polynomial[j];
      next[j + 1] ^= gfMultiply(polynomial[j], GF.exp[i]);
    }
    polynomial = next;
  }

  return polynomial;
}

const ECC_GENERATOR = buildGeneratorPolynomial(ECC_CODEWORDS_PER_BLOCK);

function createErrorCorrection(data: number[]) {
  const remainder = new Array<number>(ECC_CODEWORDS_PER_BLOCK).fill(0);

  for (const value of data) {
    const factor = value ^ remainder[0];
    remainder.shift();
    remainder.push(0);
    for (let i = 0; i < remainder.length; i += 1) {
      remainder[i] ^= gfMultiply(ECC_GENERATOR[i + 1], factor);
    }
  }

  return remainder;
}

class BitBuffer {
  readonly bits: boolean[] = [];

  put(value: number, length: number) {
    for (let i = length - 1; i >= 0; i -= 1) {
      this.bits.push(((value >>> i) & 1) !== 0);
    }
  }
}

function encodeDataCodewords(payload: string) {
  const bytes = Buffer.from(payload, "utf8");
  const bits = new BitBuffer();

  // Byte mode. Version 10 uses a 16-bit byte-count field.
  bits.put(0b0100, 4);
  bits.put(bytes.length, 16);
  for (const value of bytes) bits.put(value, 8);

  const capacity = DATA_CODEWORDS * 8;
  if (bits.bits.length > capacity) {
    throw new Error("Ticket QR payload is too large.");
  }

  for (let i = 0; i < Math.min(4, capacity - bits.bits.length); i += 1) {
    bits.bits.push(false);
  }
  while (bits.bits.length % 8 !== 0) bits.bits.push(false);

  const codewords: number[] = [];
  for (let offset = 0; offset < bits.bits.length; offset += 8) {
    let value = 0;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value << 1) | (bits.bits[offset + bit] ? 1 : 0);
    }
    codewords.push(value);
  }

  let useFirstPad = true;
  while (codewords.length < DATA_CODEWORDS) {
    codewords.push(useFirstPad ? 0xec : 0x11);
    useFirstPad = !useFirstPad;
  }

  return codewords;
}

function createInterleavedCodewords(payload: string) {
  const data = encodeDataCodewords(payload);
  const blocks: Block[] = [];
  let offset = 0;

  // QR version 10-Q: 6x (43 total / 19 data) and 2x (44 / 20).
  for (let blockIndex = 0; blockIndex < 8; blockIndex += 1) {
    const dataLength = blockIndex < 6 ? 19 : 20;
    const blockData = data.slice(offset, offset + dataLength);
    offset += dataLength;
    blocks.push({ data: blockData, ecc: createErrorCorrection(blockData) });
  }

  const result: number[] = [];
  for (let i = 0; i < 20; i += 1) {
    for (const block of blocks) {
      if (i < block.data.length) result.push(block.data[i]);
    }
  }
  for (let i = 0; i < ECC_CODEWORDS_PER_BLOCK; i += 1) {
    for (const block of blocks) result.push(block.ecc[i]);
  }

  return result;
}

function getBit(value: number, index: number) {
  return ((value >>> index) & 1) !== 0;
}

function formatBits(mask: number) {
  const data = (3 << 3) | mask; // Error-correction level Q = binary 11.
  let remainder = data;
  for (let i = 0; i < 10; i += 1) {
    remainder = (remainder << 1) ^ (((remainder >>> 9) & 1) * 0x537);
  }
  return ((data << 10) | remainder) ^ 0x5412;
}

function versionBits() {
  let remainder = QR_VERSION;
  for (let i = 0; i < 12; i += 1) {
    remainder = (remainder << 1) ^ (((remainder >>> 11) & 1) * 0x1f25);
  }
  return (QR_VERSION << 12) | remainder;
}

function createBaseMatrix() {
  const modules: Matrix = Array.from({ length: QR_SIZE }, () =>
    new Array<boolean>(QR_SIZE).fill(false)
  );
  const isFunction: Matrix = Array.from({ length: QR_SIZE }, () =>
    new Array<boolean>(QR_SIZE).fill(false)
  );

  const setFunction = (row: number, col: number, dark: boolean) => {
    if (row < 0 || row >= QR_SIZE || col < 0 || col >= QR_SIZE) return;
    modules[row][col] = dark;
    isFunction[row][col] = true;
  };

  for (let i = 8; i < QR_SIZE - 8; i += 1) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }

  const drawFinder = (centerRow: number, centerCol: number) => {
    for (let rowOffset = -4; rowOffset <= 4; rowOffset += 1) {
      for (let colOffset = -4; colOffset <= 4; colOffset += 1) {
        const distance = Math.max(Math.abs(rowOffset), Math.abs(colOffset));
        setFunction(
          centerRow + rowOffset,
          centerCol + colOffset,
          distance !== 2 && distance !== 4
        );
      }
    }
  };

  drawFinder(3, 3);
  drawFinder(3, QR_SIZE - 4);
  drawFinder(QR_SIZE - 4, 3);

  for (let rowIndex = 0; rowIndex < ALIGNMENT_CENTERS.length; rowIndex += 1) {
    for (let colIndex = 0; colIndex < ALIGNMENT_CENTERS.length; colIndex += 1) {
      const overlapsFinder =
        (rowIndex === 0 && colIndex === 0) ||
        (rowIndex === 0 && colIndex === ALIGNMENT_CENTERS.length - 1) ||
        (rowIndex === ALIGNMENT_CENTERS.length - 1 && colIndex === 0);
      if (overlapsFinder) continue;

      const centerRow = ALIGNMENT_CENTERS[rowIndex];
      const centerCol = ALIGNMENT_CENTERS[colIndex];
      for (let rowOffset = -2; rowOffset <= 2; rowOffset += 1) {
        for (let colOffset = -2; colOffset <= 2; colOffset += 1) {
          setFunction(
            centerRow + rowOffset,
            centerCol + colOffset,
            Math.max(Math.abs(rowOffset), Math.abs(colOffset)) !== 1
          );
        }
      }
    }
  }

  // Reserve format-information modules before payload placement.
  for (let i = 0; i <= 5; i += 1) setFunction(i, 8, false);
  setFunction(7, 8, false);
  setFunction(8, 8, false);
  setFunction(8, 7, false);
  for (let i = 9; i < 15; i += 1) setFunction(8, 14 - i, false);
  for (let i = 0; i < 8; i += 1) setFunction(8, QR_SIZE - 1 - i, false);
  for (let i = 8; i < 15; i += 1) setFunction(QR_SIZE - 15 + i, 8, false);
  setFunction(QR_SIZE - 8, 8, true);

  const encodedVersion = versionBits();
  for (let i = 0; i < 18; i += 1) {
    const dark = getBit(encodedVersion, i);
    const a = QR_SIZE - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunction(b, a, dark);
    setFunction(a, b, dark);
  }

  return { modules, isFunction, setFunction };
}

function shouldMask(mask: number, row: number, col: number) {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return (row * col) % 2 + ((row * col) % 3) === 0;
    case 6:
      return ((row * col) % 2 + ((row * col) % 3)) % 2 === 0;
    case 7:
      return ((row * col) % 3 + ((row + col) % 2)) % 2 === 0;
    default:
      throw new Error("Invalid QR mask.");
  }
}

function drawFormatBits(
  setFunction: (row: number, col: number, dark: boolean) => void,
  mask: number
) {
  const encoded = formatBits(mask);
  for (let i = 0; i <= 5; i += 1) setFunction(i, 8, getBit(encoded, i));
  setFunction(7, 8, getBit(encoded, 6));
  setFunction(8, 8, getBit(encoded, 7));
  setFunction(8, 7, getBit(encoded, 8));
  for (let i = 9; i < 15; i += 1) setFunction(8, 14 - i, getBit(encoded, i));
  for (let i = 0; i < 8; i += 1) {
    setFunction(8, QR_SIZE - 1 - i, getBit(encoded, i));
  }
  for (let i = 8; i < 15; i += 1) {
    setFunction(QR_SIZE - 15 + i, 8, getBit(encoded, i));
  }
  setFunction(QR_SIZE - 8, 8, true);
}

function matrixForMask(payload: string, mask: number) {
  const { modules, isFunction, setFunction } = createBaseMatrix();
  const codewords = createInterleavedCodewords(payload);
  let bitIndex = 0;
  let upward = true;

  for (let right = QR_SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;

    for (let vertical = 0; vertical < QR_SIZE; vertical += 1) {
      const row = upward ? QR_SIZE - 1 - vertical : vertical;
      for (let offset = 0; offset < 2; offset += 1) {
        const col = right - offset;
        if (isFunction[row][col]) continue;

        let dark = false;
        if (bitIndex < codewords.length * 8) {
          dark =
            ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
        }
        bitIndex += 1;
        modules[row][col] = dark !== shouldMask(mask, row, col);
      }
    }

    upward = !upward;
  }

  drawFormatBits(setFunction, mask);
  return modules;
}

function penaltyScore(modules: Matrix) {
  let score = 0;

  for (let row = 0; row < QR_SIZE; row += 1) {
    let color = modules[row][0];
    let runLength = 1;
    for (let col = 1; col < QR_SIZE; col += 1) {
      if (modules[row][col] === color) runLength += 1;
      else {
        if (runLength >= 5) score += 3 + runLength - 5;
        color = modules[row][col];
        runLength = 1;
      }
    }
    if (runLength >= 5) score += 3 + runLength - 5;
  }

  for (let col = 0; col < QR_SIZE; col += 1) {
    let color = modules[0][col];
    let runLength = 1;
    for (let row = 1; row < QR_SIZE; row += 1) {
      if (modules[row][col] === color) runLength += 1;
      else {
        if (runLength >= 5) score += 3 + runLength - 5;
        color = modules[row][col];
        runLength = 1;
      }
    }
    if (runLength >= 5) score += 3 + runLength - 5;
  }

  for (let row = 0; row < QR_SIZE - 1; row += 1) {
    for (let col = 0; col < QR_SIZE - 1; col += 1) {
      const color = modules[row][col];
      if (
        modules[row][col + 1] === color &&
        modules[row + 1][col] === color &&
        modules[row + 1][col + 1] === color
      ) {
        score += 3;
      }
    }
  }

  const finderPattern = [true, false, true, true, true, false, true];
  const hasFourLight = (line: boolean[], start: number, before: boolean) => {
    if (before) {
      if (start < 4) return false;
      for (let i = 1; i <= 4; i += 1) if (line[start - i]) return false;
      return true;
    }
    if (start + 11 > line.length) return false;
    for (let i = 7; i <= 10; i += 1) if (line[start + i]) return false;
    return true;
  };

  const scoreFinderLikePatterns = (line: boolean[]) => {
    let subtotal = 0;
    for (let start = 0; start <= line.length - 7; start += 1) {
      let matches = true;
      for (let i = 0; i < finderPattern.length; i += 1) {
        if (line[start + i] !== finderPattern[i]) {
          matches = false;
          break;
        }
      }
      if (
        matches &&
        (hasFourLight(line, start, true) || hasFourLight(line, start, false))
      ) {
        subtotal += 40;
      }
    }
    return subtotal;
  };

  for (let row = 0; row < QR_SIZE; row += 1) {
    score += scoreFinderLikePatterns(modules[row]);
  }
  for (let col = 0; col < QR_SIZE; col += 1) {
    score += scoreFinderLikePatterns(
      Array.from({ length: QR_SIZE }, (_, row) => modules[row][col])
    );
  }

  let darkCount = 0;
  for (const row of modules) for (const dark of row) if (dark) darkCount += 1;
  score +=
    Math.floor(
      Math.abs(darkCount * 20 - QR_SIZE * QR_SIZE * 10) /
        (QR_SIZE * QR_SIZE)
    ) * 10;

  return score;
}

export function createQrMatrix(payload: string) {
  let best: Matrix | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = matrixForMask(payload, mask);
    const score = penaltyScore(candidate);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  if (!best) throw new Error("Could not create QR matrix.");
  return best;
}

let crcTable: number[] | null = null;
function crc32(buffer: Buffer) {
  if (!crcTable) {
    crcTable = Array.from({ length: 256 }, (_, index) => {
      let value = index;
      for (let bitIndex = 0; bitIndex < 8; bitIndex += 1) {
        value =
          value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
      }
      return value >>> 0;
    });
  }

  let crc = 0xffffffff;
  for (const value of buffer) crc = crcTable[(crc ^ value) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const chunkType = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([chunkType, data])));
  return Buffer.concat([length, chunkType, data, checksum]);
}

export function renderQrPng(payload: string, scale = 6, quietZone = 4) {
  if (!Number.isInteger(scale) || scale < 1 || scale > 20) {
    throw new Error("Invalid QR scale.");
  }
  if (!Number.isInteger(quietZone) || quietZone < 4 || quietZone > 12) {
    throw new Error("Invalid QR quiet zone.");
  }

  const modules = createQrMatrix(payload);
  const moduleWidth = QR_SIZE + quietZone * 2;
  const width = moduleWidth * scale;
  const height = width;
  const scanlines = Buffer.alloc((width + 1) * height);
  let offset = 0;

  for (let y = 0; y < height; y += 1) {
    scanlines[offset++] = 0; // PNG filter: None.
    const moduleRow = Math.floor(y / scale) - quietZone;

    for (let x = 0; x < width; x += 1) {
      const moduleCol = Math.floor(x / scale) - quietZone;
      const dark =
        moduleRow >= 0 &&
        moduleRow < QR_SIZE &&
        moduleCol >= 0 &&
        moduleCol < QR_SIZE &&
        modules[moduleRow][moduleCol];
      scanlines[offset++] = dark ? 0 : 255;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // Bit depth.
  header[9] = 0; // Grayscale.
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}
